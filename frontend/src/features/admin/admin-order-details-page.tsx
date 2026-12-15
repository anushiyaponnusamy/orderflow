import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Package,
  RefreshCw,
  Truck,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { apiClient } from "../../lib/api-client";
import type { ApiResponse, Order, OrderStatus } from "../../types/api";

const statusStyles: Record<OrderStatus, string> = {
  PENDING: "bg-french-ochre/20 text-[#92702D]",
  CONFIRMED: "bg-french-blue/30 text-[#496577]",
  PROCESSING: "bg-french-lavender/15 text-[#766A8B]",
  SHIPPED: "bg-french-sage/20 text-[#586C50]",
  DELIVERED: "bg-french-sage/25 text-[#4F6847]",
  CANCELLED: "bg-french-rose/20 text-[#985E62]",
};

const nextStatus: Partial<Record<OrderStatus, OrderStatus>> = {
  CONFIRMED: "PROCESSING",
  PROCESSING: "SHIPPED",
  SHIPPED: "DELIVERED",
};

function formatCurrency(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[status]}`}
    >
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

export default function AdminOrderDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const {
    data: order,
    isPending,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["admin-order", id],
    enabled: Boolean(id),
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Order>>(
        `/admin/orders/${id}`,
      );

      return response.data.data;
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async (status: OrderStatus) => {
      const response = await apiClient.patch<ApiResponse<Order>>(
        `/admin/orders/${id}/status`,
        { status },
      );

      return response.data.data;
    },
    onSuccess: (updatedOrder) => {
      queryClient.setQueryData(["admin-order", id], updatedOrder);
      void queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      void queryClient.invalidateQueries({
        queryKey: ["admin-dashboard"],
      });
    },
  });

  if (isPending) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="text-center">
          <RefreshCw
            size={28}
            className="mx-auto animate-spin text-french-blue-dark"
          />
          <p className="mt-4 text-sm text-french-muted">
            Loading order details...
          </p>
        </div>
      </div>
    );
  }

  if (isError || !order) {
    return (
      <section className="rounded-2xl border border-french-border bg-french-white p-8 text-center">
        <h2 className="font-display text-xl font-semibold text-french-ink">
          Order unavailable
        </h2>
        <p className="mt-2 text-sm text-french-muted">
          We couldn't load this order. It may no longer be available.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => void refetch()}
            className="rounded-xl bg-french-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-french-blue-dark"
          >
            Try again
          </button>
          <Link
            to="/admin/orders"
            className="rounded-xl border border-french-border px-5 py-2.5 text-sm font-semibold text-french-ink"
          >
            Back to orders
          </Link>
        </div>
      </section>
    );
  }

  const upcomingStatus = nextStatus[order.status];

  return (
    <div className="space-y-7">
      <Link
        to="/admin/orders"
        className="inline-flex items-center gap-2 text-sm font-semibold text-french-blue-dark transition hover:text-french-terracotta"
      >
        <ArrowLeft size={16} />
        Back to all orders
      </Link>

      <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-french-terracotta">
            Order management
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-french-ink sm:text-4xl">
            {order.orderNumber}
          </h1>
          <p className="mt-2 text-sm text-french-muted">
            Placed on {formatDate(order.createdAt)}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-6">
          <article className="rounded-2xl border border-french-border bg-french-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-french-blue/25 p-3 text-french-blue-dark">
                <Package size={20} />
              </div>
              <div>
                <h2 className="font-display text-xl font-semibold text-french-ink">
                  Order items
                </h2>
                <p className="text-sm text-french-muted">
                  {order.items.length} product lines
                </p>
              </div>
            </div>

            <div className="mt-6 divide-y divide-french-border">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-medium text-french-ink">
                      {item.productName}
                    </p>
                    <p className="mt-1 text-sm text-french-muted">
                      {formatCurrency(item.priceInPaise)} × {item.quantity}
                    </p>
                  </div>
                  <p className="font-semibold text-french-ink">
                    {formatCurrency(item.lineTotalInPaise)}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-5 space-y-3 border-t border-french-border pt-5">
              <div className="flex justify-between text-sm text-french-muted">
                <span>Subtotal</span>
                <span>{formatCurrency(order.subtotalInPaise)}</span>
              </div>
              <div className="flex justify-between font-semibold text-french-ink">
                <span>Order total</span>
                <span className="text-lg">
                  {formatCurrency(order.totalInPaise)}
                </span>
              </div>
            </div>
          </article>

          <article className="rounded-2xl border border-french-border bg-french-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-french-sage/20 p-3 text-[#586C50]">
                <Clock3 size={20} />
              </div>
              <div>
                <h2 className="font-display text-xl font-semibold text-french-ink">
                  Fulfilment status
                </h2>
                <p className="text-sm text-french-muted">Current order state</p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between gap-3 rounded-xl bg-french-cream/50 p-4">
              <div>
                <p className="text-xs text-french-muted">Current status</p>
                <div className="mt-2">
                  <StatusBadge status={order.status} />
                </div>
              </div>
              <Truck size={25} className="text-french-blue-dark" />
            </div>

            {upcomingStatus ? (
              <div className="mt-5">
                <p className="text-sm text-french-muted">
                  Move this order to the next fulfilment stage:
                </p>
                <button
                  type="button"
                  onClick={() => updateStatusMutation.mutate(upcomingStatus)}
                  disabled={updateStatusMutation.isPending}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-french-ink px-5 py-3 text-sm font-semibold text-white transition hover:bg-french-blue-dark disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                >
                  {updateStatusMutation.isPending ? (
                    <RefreshCw size={16} className="animate-spin" />
                  ) : (
                    <CheckCircle2 size={16} />
                  )}
                  Mark as{" "}
                  {upcomingStatus.charAt(0) +
                    upcomingStatus.slice(1).toLowerCase()}
                </button>
              </div>
            ) : (
              <p className="mt-5 rounded-xl border border-french-border bg-french-cream/30 p-4 text-sm leading-6 text-french-muted">
                {order.status === "PENDING"
                  ? "This order is pending. The current backend workflow does not allow an admin status transition from this state."
                  : order.status === "DELIVERED"
                    ? "This order has completed its fulfilment journey."
                    : "No further fulfilment status updates are available for this order."}
              </p>
            )}

            {updateStatusMutation.isError && (
              <p className="mt-4 rounded-xl bg-french-rose/15 p-3 text-sm text-[#985E62]">
                The status could not be updated. Please refresh and try again.
              </p>
            )}

            {updateStatusMutation.isSuccess && (
              <p className="mt-4 rounded-xl bg-french-sage/15 p-3 text-sm text-[#586C50]">
                Order status updated successfully.
              </p>
            )}
          </article>
        </div>

        <aside className="space-y-6">
          <article className="rounded-2xl border border-french-border bg-french-white p-5 shadow-sm sm:p-6">
            <h2 className="font-display text-xl font-semibold text-french-ink">
              Customer
            </h2>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-french-muted">
              Email address
            </p>
            <p className="mt-2 break-all text-sm font-medium text-french-ink">
              {order.user?.email ?? "Customer information unavailable"}
            </p>
          </article>

          <article className="rounded-2xl border border-french-border bg-french-white p-5 shadow-sm sm:p-6">
            <h2 className="font-display text-xl font-semibold text-french-ink">
              Order summary
            </h2>
            <dl className="mt-5 space-y-4">
              <div className="flex justify-between gap-3 text-sm">
                <dt className="text-french-muted">Order number</dt>
                <dd className="text-right font-medium text-french-ink">
                  {order.orderNumber}
                </dd>
              </div>
              <div className="flex justify-between gap-3 text-sm">
                <dt className="text-french-muted">Placed</dt>
                <dd className="text-right font-medium text-french-ink">
                  {formatDate(order.createdAt)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 text-sm">
                <dt className="text-french-muted">Total quantity</dt>
                <dd className="font-medium text-french-ink">
                  {order.items.reduce(
                    (total, item) => total + item.quantity,
                    0,
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-french-border pt-4 text-sm">
                <dt className="font-semibold text-french-ink">Total</dt>
                <dd className="font-semibold text-french-ink">
                  {formatCurrency(order.totalInPaise)}
                </dd>
              </div>
            </dl>
          </article>
        </aside>
      </section>
    </div>
  );
}
