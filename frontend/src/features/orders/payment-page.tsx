import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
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

import type {
  ApiErrorResponse,
  PaymentAttempt,
  VerifyRazorpayPaymentRequest,
} from "../../types/api";
import { ordersApi } from "./orders.api";

interface RazorpayCheckoutResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayFailureResponse {
  error?: {
    description?: string;
    reason?: string;
  };
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (response: RazorpayCheckoutResponse) => void;
  modal: {
    ondismiss: () => void;
  };
  theme: {
    color: string;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (
    event: "payment.failed",
    callback: (response: RazorpayFailureResponse) => void,
  ) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

const RAZORPAY_SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";

function loadRazorpayScript(): Promise<boolean> {
  if (window.Razorpay) {
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${RAZORPAY_SCRIPT_URL}"]`,
    );

    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(Boolean(window.Razorpay)), {
        once: true,
      });
      existingScript.addEventListener("error", () => resolve(false), {
        once: true,
      });
      return;
    }

    const script = document.createElement("script");
    script.src = RAZORPAY_SCRIPT_URL;
    script.async = true;

    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);

    document.body.appendChild(script);
  });
}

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
      "We couldn't process this payment. Please try again."
    );
  }

  if (error instanceof Error) {
    return error.message;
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

  const [checkoutMessage, setCheckoutMessage] = useState<string | null>(null);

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

  const createOrderMutation = useMutation({
    mutationFn: (idempotencyKey: string) =>
      ordersApi.createRazorpayOrder(id!, idempotencyKey),
  });

  const verifyPaymentMutation = useMutation({
    mutationFn: (payment: VerifyRazorpayPaymentRequest) =>
      ordersApi.verifyRazorpayPayment(id!, payment),

    onSuccess: async (attempt: PaymentAttempt) => {
      sessionStorage.removeItem(`orderflow_payment_attempt:${id}`);
      setCheckoutMessage(null);

      queryClient.setQueryData<PaymentAttempt[]>(
        ["order-payment-attempts", id],
        (current = []) => [attempt, ...current.filter((item) => item.id !== attempt.id)],
      );

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["order", id] }),
        queryClient.invalidateQueries({ queryKey: ["order-payment-attempts", id] }),
        queryClient.invalidateQueries({ queryKey: ["order-tracking", id] }),
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
      ]);

      if (attempt.status === "SUCCEEDED") {
        navigate(`/orders/${id}/confirmation`);
      }
    },
  });

  const isProcessing = createOrderMutation.isPending || verifyPaymentMutation.isPending;

  async function handlePayment() {
    if (!id || isProcessing) {
      return;
    }

    setCheckoutMessage(null);

    try {
      const idempotencyKey = getPaymentKey(id);
      const paymentOrder = await createOrderMutation.mutateAsync(idempotencyKey);

      const scriptLoaded = await loadRazorpayScript();

      if (!scriptLoaded || !window.Razorpay) {
        throw new Error(
          "Unable to load Razorpay Checkout. Please check your internet connection and try again.",
        );
      }

      const options: RazorpayOptions = {
        key: paymentOrder.keyId,
        amount: paymentOrder.amount,
        currency: paymentOrder.currency,
        name: "OrderFlow",
        description: `Payment for order ${order?.orderNumber ?? ""}`,
        order_id: paymentOrder.razorpayOrderId,

        handler: (response) => {
          verifyPaymentMutation.mutate({
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });
        },

        modal: {
          ondismiss: () => {
            setCheckoutMessage(
              "Checkout was closed. Your order is still pending, and you can try again whenever you're ready.",
            );
          },
        },

        theme: {
          color: "#293746",
        },
      };

      const razorpay = new window.Razorpay(options);

      razorpay.on("payment.failed", (response) => {
        sessionStorage.removeItem(`orderflow_payment_attempt:${id}`);

        setCheckoutMessage(
          response.error?.description ??
            response.error?.reason ??
            "The payment could not be completed. Your order is still pending.",
        );

        void queryClient.invalidateQueries({
          queryKey: ["order-payment-attempts", id],
        });
      });
      razorpay.open();
    } catch (error) {
      setCheckoutMessage(getErrorMessage(error));
    }
  }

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
          Pay securely using Razorpay. Your order will be confirmed after the payment is
          verified.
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
                Your order is still pending. You can safely try again without placing
                another order.
              </p>
            </div>
          </div>
        )}

        {(checkoutMessage || verifyPaymentMutation.isError) && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-3 rounded-xl border border-french-terracotta/30 bg-french-terracotta/10 p-4"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-french-terracotta" />
            <p className="text-sm text-french-ink">
              {checkoutMessage ?? getErrorMessage(verifyPaymentMutation.error)}
            </p>
          </div>
        )}

        <button
          type="button"
          disabled={isProcessing}
          onClick={() => void handlePayment()}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-french-terracotta px-5 py-4 text-sm font-semibold text-white transition hover:bg-[#b7654d] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isProcessing ? (
            <>
              <LoaderCircle className="h-4 w-4 animate-spin" />
              {verifyPaymentMutation.isPending
                ? "Verifying payment..."
                : "Preparing secure checkout..."}
            </>
          ) : (
            <>
              <CreditCard className="h-4 w-4" />
              Pay {formatPrice(order.totalInPaise)}
            </>
          )}
        </button>

        <div className="mt-6 flex items-start gap-3 rounded-xl bg-french-cream/70 p-4">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-french-sage" />
          <p className="text-xs leading-5 text-french-muted">
            Payments are processed securely by Razorpay. Order confirmation happens only
            after server-side payment verification. Closing checkout does not cancel your
            order.
          </p>
        </div>
      </section>

      <p className="mt-5 text-center text-xs text-french-muted">
        {attempts.length} payment {attempts.length === 1 ? "attempt" : "attempts"} for
        this order.
      </p>
    </main>
  );
}
