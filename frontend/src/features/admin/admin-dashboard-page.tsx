import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownRight,
  ArrowUpRight,
  ClipboardList,
  Clock3,
  IndianRupee,
  Package,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { Link } from "react-router-dom";

import { apiClient } from "../../lib/api-client";
import type { ApiResponse, OrderStatus } from "../../types/api";

interface RecentOrder {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  totalInPaise: number;
  createdAt: string;
  user: {
    email: string;
  };
  items: {
    productName: string;
    quantity: number;
    lineTotalInPaise: number;
  }[];
}

interface DashboardStats {
  totalOrders: number;
  pendingOrders: number;
  todayOrders: number;
  ordersByStatus: Partial<Record<OrderStatus, number>>;
  totalRevenueInPaise: number;
  recentOrders: RecentOrder[];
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

function StatCard({
  label,
  value,
  description,
  icon: Icon,
  accent,
}: {
  label: string;
  value: string;
  description: string;
  icon: typeof Package;
  accent: string;
}) {
  return (
    <article className="rounded-2xl border border-french-border bg-french-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-french-muted">{label}</p>
          <p className="mt-3 font-display text-3xl font-semibold tracking-tight text-french-ink">
            {value}
          </p>
        </div>

        <div className={`rounded-xl p-3 ${accent}`}>
          <Icon size={21} strokeWidth={1.8} />
        </div>
      </div>

      <p className="mt-4 text-xs text-french-muted">{description}</p>
    </article>
  );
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

export default function AdminDashboardPage() {
  const {
    data: stats,
    isPending,
    isError,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<DashboardStats>>(
        "/admin/dashboard/stats",
      );

      return response.data.data;
    },
  });

  if (isPending) {
    return (
      <div className="flex min-h-[55vh] items-center justify-center">
        <div className="text-center">
          <RefreshCw
            className="mx-auto animate-spin text-french-blue-dark"
            size={28}
          />
          <p className="mt-4 text-sm text-french-muted">
            Preparing your dashboard...
          </p>
        </div>
      </div>
    );
  }

  if (isError || !stats) {
    return (
      <section className="rounded-2xl border border-french-border bg-french-white p-8 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-french-rose/15 text-french-terracotta">
          <RefreshCw size={22} />
        </div>
        <h2 className="mt-4 font-display text-xl font-semibold text-french-ink">
          Dashboard unavailable
        </h2>
        <p className="mt-2 text-sm text-french-muted">
          We couldn't load the latest dashboard information.
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-french-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-french-blue-dark"
        >
          <RefreshCw size={15} />
          Try again
        </button>
      </section>
    );
  }

  const maxStatusCount = Math.max(
    ...statuses.map((status) => stats.ordersByStatus[status] ?? 0),
    1,
  );

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-french-terracotta">
            Administration
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-french-ink sm:text-4xl">
            Dashboard
          </h1>
          <p className="mt-2 text-sm text-french-muted">
            An overview of your store's activity and order performance.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-french-border bg-french-white px-4 py-2.5 text-sm font-semibold text-french-ink transition hover:border-french-blue-dark hover:bg-french-cream/40 disabled:opacity-60 sm:self-auto"
        >
          <RefreshCw size={15} className={isFetching ? "animate-spin" : ""} />
          Refresh
        </button>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total orders"
          value={stats.totalOrders.toLocaleString("en-IN")}
          description="All orders placed in your store"
          icon={ShoppingBag}
          accent="bg-french-blue/25 text-french-blue-dark"
        />
        <StatCard
          label="Pending orders"
          value={stats.pendingOrders.toLocaleString("en-IN")}
          description="Orders awaiting further action"
          icon={Clock3}
          accent="bg-french-ochre/20 text-[#92702D]"
        />
        <StatCard
          label="Today's orders"
          value={stats.todayOrders.toLocaleString("en-IN")}
          description="Orders created today"
          icon={TrendingUp}
          accent="bg-french-sage/20 text-[#586C50]"
        />
        <StatCard
          label="Collected revenue"
          value={formatCurrency(stats.totalRevenueInPaise)}
          description="Revenue from successful payments"
          icon={IndianRupee}
          accent="bg-french-terracotta/15 text-french-terracotta"
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <article className="rounded-2xl border border-french-border bg-french-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-french-ink">
                Order overview
              </h2>
              <p className="mt-1 text-sm text-french-muted">
                Distribution across order statuses
              </p>
            </div>
            <div className="rounded-xl bg-french-cream p-3 text-french-blue-dark">
              <ClipboardList size={20} />
            </div>
          </div>

          <div className="mt-7 space-y-5">
            {statuses.map((status) => {
              const count = stats.ordersByStatus[status] ?? 0;
              const percentage = (count / maxStatusCount) * 100;

              return (
                <div key={status}>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-french-ink">
                      {status.charAt(0) + status.slice(1).toLowerCase()}
                    </span>
                    <span className="text-sm font-semibold tabular-nums text-french-ink">
                      {count}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-french-cream">
                    <div
                      className="h-full rounded-full bg-french-blue-dark transition-all duration-500"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        <article className="flex flex-col rounded-2xl border border-french-border bg-french-ink p-6 text-french-white shadow-sm">
          <div className="flex items-center justify-between">
            <div className="rounded-xl bg-white/10 p-3 text-french-ochre">
              <Package size={21} />
            </div>
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/75">
              Store operations
            </span>
          </div>

          <div className="mt-7">
            <h2 className="font-display text-2xl font-semibold">
              Keep things moving.
            </h2>
            <p className="mt-3 max-w-sm text-sm leading-6 text-white/65">
              Review incoming orders and keep customers informed as their
              purchases move through fulfilment.
            </p>
          </div>

          <div className="mt-8 rounded-xl border border-white/10 bg-white/5 p-4">
            <p className="text-sm text-white/65">Orders awaiting attention</p>
            <p className="mt-1 font-display text-3xl font-semibold">
              {stats.pendingOrders}
            </p>
          </div>

          <Link
            to="/admin/orders"
            className="mt-auto inline-flex items-center justify-between gap-3 rounded-xl bg-french-cream px-5 py-3 text-sm font-semibold text-french-ink transition hover:bg-white"
          >
            Manage orders
            <ArrowUpRight size={17} />
          </Link>
        </article>
      </section>

      <section className="overflow-hidden rounded-2xl border border-french-border bg-french-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-french-border px-5 py-5 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="font-display text-xl font-semibold text-french-ink">
              Recent orders
            </h2>
            <p className="mt-1 text-sm text-french-muted">
              The latest activity from your customers
            </p>
          </div>

          <Link
            to="/admin/orders"
            className="inline-flex items-center gap-2 text-sm font-semibold text-french-blue-dark transition hover:text-french-terracotta"
          >
            View all orders
            <ArrowUpRight size={15} />
          </Link>
        </div>

        {stats.recentOrders.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <ShoppingBag size={28} className="mx-auto text-french-muted/60" />
            <p className="mt-3 font-medium text-french-ink">No orders yet</p>
            <p className="mt-1 text-sm text-french-muted">
              New customer orders will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left">
              <thead className="bg-french-cream/45">
                <tr className="text-xs font-semibold uppercase tracking-wider text-french-muted">
                  <th className="px-6 py-4">Order</th>
                  <th className="px-6 py-4">Customer</th>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Total</th>
                  <th className="px-6 py-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-french-border">
                {stats.recentOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="transition hover:bg-french-cream/25"
                  >
                    <td className="px-6 py-4">
                      <span className="text-sm font-semibold text-french-ink">
                        {order.orderNumber}
                      </span>
                      <p className="mt-1 text-xs text-french-muted">
                        {order.items.reduce(
                          (total, item) => total + item.quantity,
                          0,
                        )}{" "}
                        items
                      </p>
                    </td>
                    <td className="px-6 py-4 text-sm text-french-muted">
                      {order.user.email}
                    </td>
                    <td className="px-6 py-4 text-sm text-french-muted">
                      {formatDate(order.createdAt)}
                    </td>
                    <td className="px-6 py-4 text-sm font-semibold text-french-ink">
                      {formatCurrency(order.totalInPaise)}
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={order.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="flex items-center justify-center gap-2 pb-2 text-xs text-french-muted">
        <ArrowDownRight size={13} />
        Dashboard figures are retrieved from your OrderFlow backend.
      </p>
    </div>
  );
}
