import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Package,
  ShoppingBag,
  XCircle,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { ordersApi } from "./orders.api";

function formatPrice(priceInPaise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(priceInPaise / 100);
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(new Date(date));
}

function formatDeliveryDate(date: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}

export function OrderConfirmationPage() {
  const { id } = useParams<{ id: string }>();

  const {
    data: order,
    isPending,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["order", id],
    queryFn: () => ordersApi.getOrder(id!),
    enabled: Boolean(id),
  });

  if (isPending) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-32 rounded-2xl bg-[#FFFCF7]" />
        <div className="h-64 rounded-2xl bg-[#FFFCF7]" />
      </div>
    );
  }

  if (isError || !order) {
    return (
      <section className="rounded-3xl border border-[#E7DED0] bg-[#FFFCF7] px-6 py-16 text-center">
        <Package className="mx-auto text-[#C8755B]" size={34} />

        <h2 className="mt-4 font-display text-2xl font-semibold text-[#293746]">
          Couldn't retrieve your order
        </h2>

        <p className="mt-2 text-sm text-[#78818A]">
          {error instanceof Error ? error.message : "Please try again."}
        </p>

        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-6 rounded-xl bg-[#647F91] px-5 py-3 text-sm font-semibold text-white hover:bg-[#526D7F]"
        >
          Try again
        </button>
      </section>
    );
  }

  const isPendingPayment = order.status === "PENDING";
  const isCancelled = order.status === "CANCELLED";

  const isConfirmed =
    order.status === "CONFIRMED" ||
    order.status === "PROCESSING" ||
    order.status === "SHIPPED" ||
    order.status === "DELIVERED";

  return (
    <div className="mx-auto max-w-3xl space-y-7">
      <section className="overflow-hidden rounded-3xl border border-[#E7DED0] bg-[#FFFCF7]">
        <div className="bg-[#EAF0F2] px-6 py-10 text-center sm:px-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FFFCF7] text-[#647F91] shadow-sm">
            {isPendingPayment ? (
              <AlertCircle size={34} strokeWidth={1.7} />
            ) : isCancelled ? (
              <XCircle size={34} strokeWidth={1.7} />
            ) : (
              <CheckCircle2 size={34} strokeWidth={1.7} />
            )}
          </div>

          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-[#647F91]">
            {isPendingPayment
              ? "PAYMENT PENDING"
              : isCancelled
                ? "ORDER CANCELLED"
                : "ORDER CONFIRMED"}
          </p>

          <h1 className="mt-3 font-display text-3xl font-semibold text-[#293746] sm:text-4xl">
            {isPendingPayment
              ? "Your payment is still pending"
              : isCancelled
                ? "This order has been cancelled"
                : "Thank you for your order"}
          </h1>

          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[#78818A]">
            {isPendingPayment
              ? "We haven't confirmed your order yet. Please complete payment to proceed. If you have already paid, allow a moment for verification."
              : isCancelled
                ? "This order is no longer active. You can review its details in your order history."
                : "Your payment has been verified and your order is confirmed. You can use the details below to keep track of it."}
          </p>
        </div>

        <div className="grid gap-5 p-6 sm:grid-cols-2 sm:p-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#78818A]">
              ORDER NUMBER
            </p>

            <p className="mt-2 break-all font-semibold text-[#293746]">
              {order.orderNumber}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#78818A]">
              ORDER DATE
            </p>

            <p className="mt-2 text-sm font-medium text-[#293746]">
              {formatDate(order.createdAt)}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#78818A]">
              ORDER STATUS
            </p>

            <span className="mt-2 inline-flex rounded-full bg-[#F4EFE4] px-3 py-1 text-xs font-semibold text-[#8C6A35]">
              {order.status}
            </span>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#78818A]">
              ORDER TOTAL
            </p>

            <p className="mt-2 text-lg font-semibold text-[#293746]">
              {formatPrice(order.totalInPaise)}
            </p>
          </div>
        </div>
      </section>

      {isConfirmed && order.estimatedDeliveryStartAt && order.estimatedDeliveryEndAt && (
        <section className="rounded-2xl border border-[#E7DED0] bg-[#FFFCF7] p-6 sm:p-8">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EAF0F2] text-[#647F91]">
              <CalendarDays size={21} />
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#647F91]">
                ESTIMATED DELIVERY
              </p>

              <h2 className="mt-2 font-display text-2xl font-semibold text-[#293746]">
                {formatDeliveryDate(order.estimatedDeliveryStartAt)}
                {" – "}
                {formatDeliveryDate(order.estimatedDeliveryEndAt)}
              </h2>

              <p className="mt-2 text-sm leading-6 text-[#78818A]">
                Your order is expected to arrive within this delivery window.
              </p>
            </div>
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-[#E7DED0] bg-[#FFFCF7] p-6 sm:p-8">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF0F2] text-[#647F91]">
            <ShoppingBag size={20} />
          </div>

          <div>
            <h2 className="font-display text-xl font-semibold text-[#293746]">
              Order summary
            </h2>

            <p className="text-xs text-[#78818A]">{order.items.length} items</p>
          </div>
        </div>

        <div className="divide-y divide-[#E7DED0]">
          {order.items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-4 py-4">
              <div>
                <p className="font-medium text-[#293746]">{item.productName}</p>

                <p className="mt-1 text-sm text-[#78818A]">
                  {formatPrice(item.priceInPaise)} × {item.quantity}
                </p>
              </div>

              <p className="shrink-0 text-sm font-semibold text-[#293746]">
                {formatPrice(item.lineTotalInPaise)}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-[#E7DED0] pt-5">
          <span className="font-semibold text-[#293746]">Total</span>

          <span className="text-xl font-semibold text-[#293746]">
            {formatPrice(order.totalInPaise)}
          </span>
        </div>
      </section>

      <div className="flex flex-col justify-center gap-3 sm:flex-row">
        <Link
          to="/products"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#647F91] px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-[#526D7F]"
        >
          Continue shopping
          <ArrowRight size={17} />
        </Link>

        <Link
          to="/orders"
          className="inline-flex items-center justify-center rounded-xl border border-[#E7DED0] bg-[#FFFCF7] px-6 py-3.5 text-sm font-semibold text-[#647F91] transition hover:bg-[#EAF0F2]"
        >
          View my orders
        </Link>
      </div>
    </div>
  );
}
