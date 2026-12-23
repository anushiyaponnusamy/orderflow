import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Circle,
  LoaderCircle,
  Package,
  Truck,
  XCircle,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";

import type { ApiErrorResponse, OrderStatus } from "../../types/api";
import { ordersApi } from "./orders.api";

const ORDER_STEPS: OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
];

function formatPrice(priceInPaise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(priceInPaise / 100);
}

function formatDate(date: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(date));
}

function formatDeliveryDate(date: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    return error.response?.data?.message ?? "Something went wrong. Please try again.";
  }

  return "Something went wrong. Please try again.";
}

function getStatusLabel(status: OrderStatus): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

function getStatusStyles(status: OrderStatus): string {
  switch (status) {
    case "PENDING":
      return "bg-french-ochre/20 text-[#8A6727]";
    case "CONFIRMED":
      return "bg-french-blue/30 text-french-blue-dark";
    case "PROCESSING":
      return "bg-french-lavender/15 text-french-lavender";
    case "SHIPPED":
      return "bg-french-sage/20 text-[#607451]";
    case "DELIVERED":
      return "bg-french-sage/25 text-[#526A45]";
    case "CANCELLED":
      return "bg-french-terracotta/15 text-french-terracotta";
    default:
      return "bg-french-cream text-french-muted";
  }
}

export function OrderDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const {
    data: order,
    isPending: isOrderPending,
    isError: isOrderError,
    error: orderError,
    refetch: refetchOrder,
  } = useQuery({
    queryKey: ["order", id],
    queryFn: () => ordersApi.getOrder(id!),
    enabled: Boolean(id),
  });

  const {
    data: tracking,
    isPending: isTrackingPending,
    isError: isTrackingError,
    refetch: refetchTracking,
  } = useQuery({
    queryKey: ["order-tracking", id],
    queryFn: () => ordersApi.getOrderTracking(id!),
    enabled: Boolean(id),
  });

  const cancelMutation = useMutation({
    mutationFn: () => ordersApi.cancelOrder(id!),
    onSuccess: (updatedOrder) => {
      queryClient.setQueryData(["order", id], updatedOrder);

      void queryClient.invalidateQueries({
        queryKey: ["order-tracking", id],
      });

      void queryClient.invalidateQueries({
        queryKey: ["orders"],
      });
    },
    onError: () => {
      void queryClient.invalidateQueries({
        queryKey: ["order", id],
      });
    },
  });

  if (!id) {
    return (
      <main className="mx-auto max-w-6xl px-5 py-16">
        <p className="text-center text-french-muted">No order was selected.</p>
      </main>
    );
  }

  if (isOrderPending) {
    return (
      <main className="mx-auto flex min-h-[55vh] max-w-6xl items-center justify-center px-5">
        <div className="flex flex-col items-center gap-3 text-french-muted">
          <LoaderCircle className="h-8 w-8 animate-spin text-french-blue-dark" />
          <p className="text-sm">Loading order details...</p>
        </div>
      </main>
    );
  }

  if (isOrderError || !order) {
    return (
      <main className="mx-auto max-w-6xl px-5 py-16">
        <div className="mx-auto max-w-lg rounded-2xl border border-french-border bg-french-white p-8 text-center shadow-sm">
          <AlertCircle className="mx-auto h-10 w-10 text-french-terracotta" />
          <h1 className="mt-4 font-display text-2xl font-semibold text-french-ink">
            Unable to load this order
          </h1>
          <p className="mt-2 text-sm text-french-muted">{getErrorMessage(orderError)}</p>
          <button
            type="button"
            onClick={() => void refetchOrder()}
            className="mt-6 rounded-xl bg-french-ink px-6 py-3 text-sm font-semibold text-white transition hover:bg-french-blue-dark"
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  const currentStep = ORDER_STEPS.indexOf(order.status);
  const isCancelled = order.status === "CANCELLED";
  const isDelivered = order.status === "DELIVERED";

  const handleCancelOrder = () => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this order? This action cannot be undone.",
    );

    if (confirmed) {
      cancelMutation.mutate();
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 lg:py-14">
      <Link
        to="/orders"
        className="inline-flex items-center gap-2 text-sm font-medium text-french-muted transition hover:text-french-terracotta"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to my orders
      </Link>

      <div className="mt-7 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-french-terracotta">
            Order details
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-french-ink sm:text-4xl">
            {order.orderNumber}
          </h1>
          <p className="mt-2 text-sm text-french-muted">
            Placed on {formatDate(order.createdAt)}
          </p>
        </div>

        <span
          className={`w-fit rounded-full px-4 py-2 text-sm font-semibold ${getStatusStyles(order.status)}`}
        >
          {getStatusLabel(order.status)}
        </span>
      </div>

      {cancelMutation.isError && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-3 rounded-xl border border-french-terracotta/30 bg-french-terracotta/10 p-4 text-sm text-french-ink"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-french-terracotta" />
          <p>{getErrorMessage(cancelMutation.error)}</p>
        </div>
      )}

      {cancelMutation.isSuccess && order.status === "CANCELLED" && (
        <div
          role="status"
          className="mt-6 flex items-start gap-3 rounded-xl border border-french-sage/30 bg-french-sage/10 p-4 text-sm text-french-ink"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-french-sage" />
          <div>
            <p className="font-semibold">Order cancelled successfully</p>
            <p className="mt-1 text-french-muted">
              Your order has been cancelled and the item quantities have been restored to
              inventory.
            </p>
          </div>
        </div>
      )}

      <div className="mt-9 grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-french-border bg-french-white p-5 shadow-sm sm:p-7">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-french-cream p-3">
                <Truck className="h-5 w-5 text-french-blue-dark" />
              </div>
              <div>
                <h2 className="font-display text-xl font-semibold text-french-ink">
                  Order tracking
                </h2>
                <p className="mt-1 text-xs text-french-muted">
                  Follow the progress of your order.
                </p>
              </div>
            </div>

            {isTrackingPending ? (
              <div className="flex items-center gap-2 py-8 text-sm text-french-muted">
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Loading tracking history...
              </div>
            ) : isTrackingError ? (
              <div className="mt-6 rounded-xl bg-french-cream/70 p-4">
                <p className="text-sm text-french-muted">
                  Tracking history is temporarily unavailable.
                </p>
                <button
                  type="button"
                  onClick={() => void refetchTracking()}
                  className="mt-2 text-sm font-semibold text-french-blue-dark hover:text-french-terracotta"
                >
                  Retry
                </button>
              </div>
            ) : isCancelled ? (
              <div className="mt-7 flex items-start gap-3 rounded-xl bg-french-terracotta/10 p-4">
                <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-french-terracotta" />
                <div>
                  <p className="font-semibold text-french-ink">
                    This order was cancelled
                  </p>
                  <p className="mt-1 text-sm text-french-muted">
                    The order will not proceed to delivery.
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-8">
                <div className="space-y-0">
                  {ORDER_STEPS.map((step, index) => {
                    const isComplete = currentStep >= 0 && index <= currentStep;
                    const historyEntry = tracking?.statusHistory.find(
                      (entry) => entry.status === step,
                    );

                    return (
                      <div key={step} className="relative flex gap-4 pb-7 last:pb-0">
                        {index < ORDER_STEPS.length - 1 && (
                          <div
                            className={`absolute left-[11px] top-6 h-full w-0.5 ${
                              currentStep > index ? "bg-french-sage" : "bg-french-border"
                            }`}
                          />
                        )}

                        <div className="relative z-10 mt-0.5">
                          {isComplete ? (
                            <CheckCircle2 className="h-6 w-6 text-french-sage" />
                          ) : (
                            <Circle className="h-6 w-6 text-french-border" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-semibold ${
                              isComplete ? "text-french-ink" : "text-french-muted"
                            }`}
                          >
                            {getStatusLabel(step)}
                          </p>

                          {historyEntry ? (
                            <p className="mt-1 text-xs text-french-muted">
                              {formatDate(historyEntry.createdAt)}
                            </p>
                          ) : (
                            <p className="mt-1 text-xs text-french-muted">
                              {isComplete ? "Status updated" : "Awaiting this step"}
                            </p>
                          )}

                          {historyEntry?.note && (
                            <p className="mt-1 text-xs text-french-muted">
                              {historyEntry.note}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {isDelivered && (
                  <div className="mt-5 rounded-xl bg-french-sage/15 p-4 text-sm font-medium text-[#526A45]">
                    Your order has been delivered. We hope you enjoy your purchase!
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-french-border bg-french-white p-5 shadow-sm sm:p-7">
            <div className="flex items-center gap-3 border-b border-french-border pb-5">
              <Package className="h-5 w-5 text-french-blue-dark" />
              <h2 className="font-display text-xl font-semibold text-french-ink">
                Items in this order
              </h2>
            </div>

            <div className="divide-y divide-french-border">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-4 py-5 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-french-ink">{item.productName}</p>
                    <p className="mt-1 text-sm text-french-muted">
                      {formatPrice(item.priceInPaise)} × {item.quantity}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold tabular-nums text-french-ink">
                    {formatPrice(item.lineTotalInPaise)}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="h-fit space-y-5 lg:sticky lg:top-28">
          {order.estimatedDeliveryStartAt && order.estimatedDeliveryEndAt && (
            <section className="rounded-2xl border border-french-border bg-french-white p-5 shadow-sm sm:p-6">
              <div className="flex items-start gap-3">
                <div className="rounded-xl bg-french-cream p-3">
                  <CalendarDays className="h-5 w-5 text-french-blue-dark" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-[0.15em] text-french-muted">
                    Estimated delivery
                  </p>
                  <p className="mt-2 font-display text-lg font-semibold text-french-ink">
                    {formatDeliveryDate(order.estimatedDeliveryStartAt)}
                    {" – "}
                    {formatDeliveryDate(order.estimatedDeliveryEndAt)}
                  </p>
                  <p className="mt-2 text-xs leading-5 text-french-muted">
                    Expected delivery window for this order.
                  </p>
                </div>
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-french-border bg-french-white p-5 shadow-sm sm:p-6">
            <h2 className="font-display text-xl font-semibold text-french-ink">
              Payment summary
            </h2>

            <div className="mt-5 space-y-4 border-b border-french-border pb-5 text-sm">
              <div className="flex justify-between gap-3 text-french-muted">
                <span>Subtotal</span>
                <span className="font-medium tabular-nums text-french-ink">
                  {formatPrice(order.subtotalInPaise)}
                </span>
              </div>
              <div className="flex justify-between gap-3 text-french-muted">
                <span>Delivery</span>
                <span className="font-medium text-french-sage">Free</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-5">
              <span className="font-semibold text-french-ink">Total</span>
              <span className="font-display text-2xl font-semibold tabular-nums text-french-ink">
                {formatPrice(order.totalInPaise)}
              </span>
            </div>

            <p className="mt-4 text-xs leading-5 text-french-muted">
              Payment is simulated for this portfolio demo. No real money is charged.
            </p>
          </section>

          {order.status === "PENDING" && (
            <section className="rounded-2xl border border-french-border bg-french-white p-5 shadow-sm sm:p-6">
              <h2 className="font-semibold text-french-ink">Need to cancel?</h2>
              <p className="mt-2 text-sm leading-6 text-french-muted">
                You can cancel this order while it is still pending.
              </p>
              <button
                type="button"
                disabled={cancelMutation.isPending}
                onClick={handleCancelOrder}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-french-terracotta/40 px-4 py-3 text-sm font-semibold text-french-terracotta transition hover:bg-french-terracotta/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {cancelMutation.isPending ? (
                  <>
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                    Cancelling order...
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4" />
                    Cancel order
                  </>
                )}
              </button>
            </section>
          )}

          <Link
            to="/products"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-french-ink px-5 py-3 text-sm font-semibold text-white transition hover:bg-french-blue-dark"
          >
            Continue shopping
          </Link>
        </aside>
      </div>
    </main>
  );
}
