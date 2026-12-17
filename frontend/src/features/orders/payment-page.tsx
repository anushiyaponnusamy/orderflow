import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  LoaderCircle,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";

import type { ApiErrorResponse, PaymentAttempt, PaymentOutcome } from "../../types/api";
import { ordersApi } from "./orders.api";

function formatPrice(priceInPaise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(priceInPaise / 100);
}

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    return (
      error.response?.data?.message ??
      "We couldn't process this payment attempt. Please try again."
    );
  }

  return "Something went wrong. Please try again.";
}

function getPaymentKey(orderId: string): string {
  const storageKey = `orderflow_payment_attempt:${orderId}`;
  const existingKey = sessionStorage.getItem(storageKey);

  if (existingKey) {
    return existingKey;
  }

  const newKey = crypto.randomUUID();
  sessionStorage.setItem(storageKey, newKey);

  return newKey;
}

export function PaymentPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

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

  const { data: attempts = [], isPending: isAttemptsPending } = useQuery({
    queryKey: ["order-payment-attempts", id],
    queryFn: () => ordersApi.getPaymentAttempts(id!),
    enabled: Boolean(id),
  });

  const paymentMutation = useMutation({
    mutationFn: (outcome: PaymentOutcome) =>
      ordersApi.processPayment(id!, getPaymentKey(id!), outcome),

    onSuccess: async (attempt: PaymentAttempt) => {
      sessionStorage.removeItem(`orderflow_payment_attempt:${id}`);

      queryClient.setQueryData<PaymentAttempt[]>(
        ["order-payment-attempts", id],
        (current = []) => [attempt, ...current.filter((item) => item.id !== attempt.id)],
      );

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["order", id] }),
        queryClient.invalidateQueries({ queryKey: ["order-tracking", id] }),
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
      ]);

      if (attempt.status === "SUCCEEDED") {
        navigate(`/orders/${id}/confirmation`);
      }
    },
  });

  if (!id) {
    return (
      <main className="mx-auto max-w-3xl px-5 py-16">
        <p className="text-center text-french-muted">No order was selected.</p>
      </main>
    );
  }

  if (isPending || isAttemptsPending) {
    return (
      <main className="mx-auto flex min-h-[55vh] items-center justify-center px-5">
        <div className="flex flex-col items-center gap-3 text-french-muted">
          <LoaderCircle className="h-8 w-8 animate-spin text-french-blue-dark" />
          <p className="text-sm">Preparing payment...</p>
        </div>
      </main>
    );
  }

  if (isError || !order) {
    return (
      <main className="mx-auto max-w-3xl px-5 py-16">
        <section className="rounded-2xl border border-french-border bg-french-white p-8 text-center shadow-sm">
          <AlertCircle className="mx-auto h-10 w-10 text-french-terracotta" />
          <h1 className="mt-4 font-display text-2xl font-semibold text-french-ink">
            Unable to load this order
          </h1>
          <p className="mt-2 text-sm text-french-muted">{getErrorMessage(error)}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-6 rounded-xl bg-french-ink px-6 py-3 text-sm font-semibold text-white"
          >
            Try again
          </button>
        </section>
      </main>
    );
  }

  if (order.status !== "PENDING") {
    return (
      <main className="mx-auto max-w-3xl px-5 py-16">
        <section className="rounded-2xl border border-french-border bg-french-white p-8 text-center shadow-sm">
          <CheckCircle2 className="mx-auto h-10 w-10 text-french-sage" />
          <h1 className="mt-4 font-display text-2xl font-semibold text-french-ink">
            This order is no longer awaiting payment
          </h1>
          <p className="mt-2 text-sm text-french-muted">
            Current order status: {order.status}
          </p>
          <Link
            to={`/orders/${id}`}
            className="mt-6 inline-flex rounded-xl bg-french-ink px-6 py-3 text-sm font-semibold text-white"
          >
            View order details
          </Link>
        </section>
      </main>
    );
  }

  const latestAttempt = attempts[0];
  const isFailedAttempt = latestAttempt?.status === "FAILED";

  return (
    <main className="mx-auto max-w-3xl px-5 py-10 sm:px-8 lg:py-14">
      <Link
        to="/orders"
        className="inline-flex items-center gap-2 text-sm font-medium text-french-muted transition hover:text-french-terracotta"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to my orders
      </Link>

      <div className="mt-7">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-french-terracotta">
          Final step
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-french-ink sm:text-4xl">
          Complete your payment
        </h1>
        <p className="mt-2 text-sm leading-6 text-french-muted">
          Choose a simulated payment outcome to complete this portfolio demo.
        </p>
      </div>

      <section className="mt-8 rounded-2xl border border-french-border bg-french-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-3 border-b border-french-border pb-5">
          <div className="rounded-xl bg-french-cream p-3">
            <CreditCard className="h-5 w-5 text-french-blue-dark" />
          </div>
          <div>
            <h2 className="font-display text-xl font-semibold text-french-ink">
              Order payment
            </h2>
            <p className="mt-1 text-xs text-french-muted">{order.orderNumber}</p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 py-6">
          <span className="text-sm text-french-muted">Amount due</span>
          <span className="font-display text-3xl font-semibold tabular-nums text-french-ink">
            {formatPrice(order.totalInPaise)}
          </span>
        </div>

        {isFailedAttempt && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-3 rounded-xl border border-french-terracotta/30 bg-french-terracotta/10 p-4"
          >
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-french-terracotta" />
            <div>
              <p className="text-sm font-semibold text-french-ink">
                Previous payment attempt failed
              </p>
              <p className="mt-1 text-sm leading-5 text-french-muted">
                Your order is still pending. You can try another payment attempt without
                placing the order again.
              </p>
            </div>
          </div>
        )}

        {paymentMutation.isError && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-3 rounded-xl border border-french-terracotta/30 bg-french-terracotta/10 p-4"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-french-terracotta" />
            <p className="text-sm text-french-ink">
              {getErrorMessage(paymentMutation.error)}
            </p>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={paymentMutation.isPending}
            onClick={() => paymentMutation.mutate("SUCCESS")}
            className="flex items-center justify-center gap-2 rounded-xl bg-french-sage px-5 py-4 text-sm font-semibold text-white transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {paymentMutation.isPending ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            Simulate successful payment
          </button>

          <button
            type="button"
            disabled={paymentMutation.isPending}
            onClick={() => paymentMutation.mutate("FAILURE")}
            className="flex items-center justify-center gap-2 rounded-xl border border-french-terracotta/40 px-5 py-4 text-sm font-semibold text-french-terracotta transition hover:bg-french-terracotta/10 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {paymentMutation.isPending ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <XCircle className="h-4 w-4" />
            )}
            Simulate failed payment
          </button>
        </div>

        <div className="mt-6 flex items-start gap-3 rounded-xl bg-french-cream/70 p-4">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-french-sage" />
          <p className="text-xs leading-5 text-french-muted">
            Demo simulation only. No card details are collected and no real money is
            charged. A failed attempt leaves your order pending.
          </p>
        </div>
      </section>

      <p className="mt-5 text-center text-xs text-french-muted">
        {attempts.length} previous payment{" "}
        {attempts.length === 1 ? "attempt" : "attempts"} for this order.
      </p>
    </main>
  );
}
