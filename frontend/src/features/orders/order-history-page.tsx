import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Package,
  ShoppingBag,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { ordersApi } from "./orders.api";
import type { ApiErrorResponse, OrderStatus } from "../../types/api";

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
    return (
      error.response?.data?.message ?? "We couldn't load your orders. Please try again."
    );
  }

  return "Something went wrong while loading your orders.";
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

function getStatusLabel(status: OrderStatus): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

export function OrderHistoryPage() {
  const [page, setPage] = useState(1);

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ["orders", page],
    queryFn: () => ordersApi.getOrders(page, 10),
  });

  if (isPending) {
    return (
      <main className="mx-auto flex min-h-[55vh] max-w-6xl items-center justify-center px-5">
        <div className="flex flex-col items-center gap-3 text-french-muted">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-french-border border-t-french-blue-dark" />
          <p className="text-sm">Loading your orders...</p>
        </div>
      </main>
    );
  }

  if (isError) {
    return (
      <main className="mx-auto max-w-6xl px-5 py-16">
        <div className="mx-auto max-w-lg rounded-2xl border border-french-border bg-french-white p-8 text-center shadow-sm">
          <AlertCircle className="mx-auto h-10 w-10 text-french-terracotta" />
          <h1 className="mt-4 font-display text-2xl font-semibold text-french-ink">
            Unable to load orders
          </h1>
          <p className="mt-2 text-sm text-french-muted">{getErrorMessage(error)}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-6 rounded-xl bg-french-ink px-6 py-3 text-sm font-semibold text-white transition hover:bg-french-blue-dark"
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  const orders = data?.orders ?? [];
  const pagination = data?.pagination;

  return (
    <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 lg:py-14">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-french-terracotta">
            Your account
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-french-ink sm:text-4xl">
            My Orders
          </h1>
          <p className="mt-2 text-sm text-french-muted">
            Keep track of your purchases and delivery progress.
          </p>
        </div>

        <Link
          to="/products"
          className="inline-flex w-fit items-center gap-2 rounded-xl border border-french-border bg-french-white px-4 py-2.5 text-sm font-semibold text-french-ink transition hover:border-french-blue-dark hover:text-french-blue-dark"
        >
          <ShoppingBag className="h-4 w-4" />
          Continue shopping
        </Link>
      </div>

      <div className="mt-9">
        {orders.length === 0 ? (
          <div className="rounded-2xl border border-french-border bg-french-white px-6 py-16 text-center shadow-sm">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-french-cream">
              <Package className="h-8 w-8 text-french-blue-dark" />
            </div>
            <h2 className="mt-5 font-display text-2xl font-semibold text-french-ink">
              No orders yet
            </h2>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-french-muted">
              Your orders will appear here once you've found something you love.
            </p>
            <Link
              to="/products"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-french-terracotta px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#b7654d]"
            >
              Explore products
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <>
            <div className="mb-4 flex items-center justify-between">
              <p className="text-sm text-french-muted">
                {pagination?.total ?? orders.length}{" "}
                {(pagination?.total ?? orders.length) === 1 ? "order" : "orders"} in your
                account
              </p>
              <span className="inline-flex items-center gap-1.5 text-xs text-french-muted">
                <Clock3 className="h-3.5 w-3.5" />
                Most recent first
              </span>
            </div>

            <div className="space-y-4">
              {orders.map((order) => (
                <article
                  key={order.id}
                  className="rounded-2xl border border-french-border bg-french-white p-5 shadow-sm transition hover:border-french-blue/80 sm:p-6"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        <h2 className="font-semibold text-french-ink">
                          {order.orderNumber}
                        </h2>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyles(order.status)}`}
                        >
                          {getStatusLabel(order.status)}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-french-muted">
                        Placed on {formatDate(order.createdAt)}
                      </p>
                      {order.estimatedDeliveryStartAt &&
                        order.estimatedDeliveryEndAt && (
                          <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-french-blue-dark">
                            <CalendarDays className="h-4 w-4 shrink-0" />
                            Expected delivery:{" "}
                            {formatDeliveryDate(order.estimatedDeliveryStartAt)}
                            {" – "}
                            {formatDeliveryDate(order.estimatedDeliveryEndAt)}
                          </p>
                        )}
                    </div>

                    <div className="sm:text-right">
                      <p className="text-xs text-french-muted">Order total</p>
                      <p className="mt-1 text-lg font-semibold tabular-nums text-french-ink">
                        {formatPrice(order.totalInPaise)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-col justify-between gap-4 border-t border-french-border pt-4 sm:flex-row sm:items-center">
                    <p className="text-sm text-french-muted">
                      {order.items.length} {order.items.length === 1 ? "item" : "items"}
                    </p>

                    <Link
                      to={`/orders/${order.id}`}
                      className="inline-flex w-fit items-center gap-2 text-sm font-semibold text-french-blue-dark transition hover:text-french-terracotta"
                    >
                      View order details
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>

            {pagination && pagination.totalPages > 1 && (
              <div className="mt-8 flex items-center justify-between rounded-2xl border border-french-border bg-french-white p-4">
                <p className="text-sm text-french-muted">
                  Page {pagination.page} of {pagination.totalPages}
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((current) => current - 1)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-french-border text-french-ink transition hover:bg-french-cream disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage((current) => current + 1)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-french-border text-french-ink transition hover:bg-french-cream disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Next page"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
