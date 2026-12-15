import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  RefreshCw,
} from "lucide-react";
import { Link } from "react-router-dom";

import { apiClient } from "../../lib/api-client";
import type { Order, OrderStatus, Pagination } from "../../types/api";

type StatusFilter = "ALL" | OrderStatus;

interface AdminOrdersResponse {
  success: boolean;
  message: string;
  data: Order[];
  pagination: Pagination;
}

const statuses: OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
];

const statusStyles: Record<OrderStatus, string> = {
  PENDING: "bg-french-ochre/20 text-[#92702D]",
  CONFIRMED: "bg-french-blue/30 text-[#496577]",
  PROCESSING: "bg-french-lavender/15 text-[#766A8B]",
  SHIPPED: "bg-french-sage/20 text-[#586C50]",
  DELIVERED: "bg-french-sage/25 text-[#4F6847]",
  CANCELLED: "bg-french-rose/20 text-[#985E62]",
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
    month: "short",
    year: "numeric",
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

export default function AdminOrdersPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<StatusFilter>("ALL");

  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ["admin-orders", page, status],
    queryFn: async () => {
      const response = await apiClient.get<AdminOrdersResponse>(
        "/admin/orders",
        {
          params: {
            page,
            limit: 10,
            ...(status !== "ALL" ? { status } : {}),
          },
        },
      );

      return response.data;
    },
  });

  function handleStatusChange(nextStatus: StatusFilter) {
    setStatus(nextStatus);
    setPage(1);
  }

  if (isPending) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="text-center">
          <RefreshCw
            size={28}
            className="mx-auto animate-spin text-french-blue-dark"
          />
          <p className="mt-4 text-sm text-french-muted">Loading orders...</p>
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <section className="rounded-2xl border border-french-border bg-french-white p-8 text-center">
        <h2 className="font-display text-xl font-semibold text-french-ink">
          Orders unavailable
        </h2>
        <p className="mt-2 text-sm text-french-muted">
          We couldn't load the orders. Please try again.
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-5 rounded-xl bg-french-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-french-blue-dark"
        >
          Try again
        </button>
      </section>
    );
  }

  const orders = data.data;
  const pagination = data.pagination;

  return (
    <div className="space-y-7">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-french-terracotta">
            Store operations
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-french-ink sm:text-4xl">
            Manage orders
          </h1>
          <p className="mt-2 text-sm text-french-muted">
            Review customer purchases and monitor their fulfilment progress.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start rounded-xl border border-french-border bg-french-white px-4 py-2.5 text-sm text-french-muted sm:self-auto">
          <ClipboardList size={17} className="text-french-blue-dark" />
          {pagination.total.toLocaleString("en-IN")} total orders
        </div>
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border border-french-border bg-french-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-semibold text-french-ink">
            Order directory
          </h2>
          <p className="mt-1 text-sm text-french-muted">
            Filter orders by their current status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label
            htmlFor="order-status-filter"
            className="text-sm font-medium text-french-muted"
          >
            Status
          </label>
          <select
            id="order-status-filter"
            value={status}
            onChange={(event) =>
              handleStatusChange(event.target.value as StatusFilter)
            }
            className="min-w-44 rounded-xl border border-french-border bg-french-white px-4 py-2.5 text-sm text-french-ink outline-none transition focus:border-french-blue-dark focus:ring-2 focus:ring-french-blue/30"
          >
            <option value="ALL">All statuses</option>
            {statuses.map((item) => (
              <option key={item} value={item}>
                {item.charAt(0) + item.slice(1).toLowerCase()}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            aria-label="Refresh orders"
            className="rounded-xl border border-french-border p-2.5 text-french-blue-dark transition hover:bg-french-cream/50 disabled:opacity-50"
          >
            <RefreshCw size={17} className={isFetching ? "animate-spin" : ""} />
          </button>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-french-border bg-french-white shadow-sm">
        {orders.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <ClipboardList size={30} className="mx-auto text-french-muted/60" />
            <h3 className="mt-4 font-display text-xl font-semibold text-french-ink">
              No orders found
            </h3>
            <p className="mt-2 text-sm text-french-muted">
              There are no orders matching this status.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <thead className="bg-french-cream/45">
                <tr className="text-xs font-semibold uppercase tracking-wider text-french-muted">
                  <th className="px-6 py-4">Order</th>
                  <th className="px-6 py-4">Customer</th>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Items</th>
                  <th className="px-6 py-4">Total</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4"> </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-french-border">
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    className="transition hover:bg-french-cream/25"
                  >
                    <td className="px-6 py-4">
                      <span className="text-sm font-semibold text-french-ink">
                        {order.orderNumber}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-french-muted">
                      {order.user?.email ?? "Customer"}
                    </td>
                    <td className="px-6 py-4 text-sm text-french-muted">
                      {formatDate(order.createdAt)}
                    </td>
                    <td className="px-6 py-4 text-sm text-french-muted">
                      {order.items.reduce(
                        (total, item) => total + item.quantity,
                        0,
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm font-semibold text-french-ink">
                      {formatCurrency(order.totalInPaise)}
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link
                        to={`/admin/orders/${order.id}`}
                        className="whitespace-nowrap text-sm font-semibold text-french-blue-dark transition hover:text-french-terracotta"
                      >
                        View details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-sm text-french-muted">
          Page {pagination.page} of {Math.max(pagination.totalPages, 1)}
          <span className="mx-2">·</span>
          {pagination.total.toLocaleString("en-IN")} orders
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={page <= 1}
            className="inline-flex items-center gap-1 rounded-xl border border-french-border bg-french-white px-4 py-2.5 text-sm font-semibold text-french-ink transition hover:bg-french-cream/50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft size={16} />
            Previous
          </button>
          <button
            type="button"
            onClick={() =>
              setPage((current) => Math.min(pagination.totalPages, current + 1))
            }
            disabled={page >= pagination.totalPages}
            className="inline-flex items-center gap-1 rounded-xl border border-french-border bg-french-white px-4 py-2.5 text-sm font-semibold text-french-ink transition hover:bg-french-cream/50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
