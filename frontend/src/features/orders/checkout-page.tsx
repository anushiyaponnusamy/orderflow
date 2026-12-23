import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  LoaderCircle,
  LockKeyhole,
  Package,
  ShoppingBag,
  ShoppingCart,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { cartApi } from "../cart/cart.api";
import { ordersApi } from "./orders.api";
import type { ApiErrorResponse, Cart, Order } from "../../types/api";

const CHECKOUT_STORAGE_KEY = "orderflow_checkout_attempt";

interface StoredCheckoutAttempt {
  fingerprint: string;
  idempotencyKey: string;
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
      error.response?.data?.message ?? "We couldn't place your order. Please try again."
    );
  }

  return "Something went wrong. Please try again.";
}

function getCartFingerprint(cart: Cart): string {
  return cart.items
    .map((item) => `${item.productId}:${item.quantity}`)
    .sort()
    .join("|");
}

function getStoredCheckoutKey(fingerprint: string): string {
  const storedAttempt = sessionStorage.getItem(CHECKOUT_STORAGE_KEY);

  if (storedAttempt) {
    try {
      const parsedAttempt = JSON.parse(storedAttempt) as StoredCheckoutAttempt;

      if (parsedAttempt.fingerprint === fingerprint && parsedAttempt.idempotencyKey) {
        return parsedAttempt.idempotencyKey;
      }
    } catch {
      sessionStorage.removeItem(CHECKOUT_STORAGE_KEY);
    }
  }

  const idempotencyKey = crypto.randomUUID();

  const attempt: StoredCheckoutAttempt = {
    fingerprint,
    idempotencyKey,
  };

  sessionStorage.setItem(CHECKOUT_STORAGE_KEY, JSON.stringify(attempt));

  return idempotencyKey;
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {
    data: cart,
    isPending,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["cart"],
    queryFn: cartApi.getCart,
  });

  const fingerprint = cart ? getCartFingerprint(cart) : "";

  const unavailableItems =
    cart?.items.filter(
      (item) => !item.product.isActive || item.product.stockQuantity < item.quantity,
    ) ?? [];

  const subtotal =
    cart?.items.reduce(
      (total, item) => total + item.product.priceInPaise * item.quantity,
      0,
    ) ?? 0;

  const placeOrderMutation = useMutation({
    mutationFn: (key: string) => ordersApi.placeOrder(key),

    onSuccess: (order: Order) => {
      sessionStorage.removeItem(CHECKOUT_STORAGE_KEY);

      queryClient.setQueryData<Cart>(["cart"], (currentCart) =>
        currentCart
          ? {
              ...currentCart,
              items: [],
            }
          : currentCart,
      );

      queryClient.setQueryData(["order", order.id], order);

      void queryClient.invalidateQueries({
        queryKey: ["cart"],
      });

      void queryClient.invalidateQueries({
        queryKey: ["orders"],
      });

      navigate(`/orders/${order.id}/payment`);
    },

    onError: () => {
      void queryClient.invalidateQueries({
        queryKey: ["cart"],
      });
    },
  });

  const canPlaceOrder =
    Boolean(cart?.items.length) &&
    unavailableItems.length === 0 &&
    !placeOrderMutation.isPending;

  if (isPending) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-6xl items-center justify-center px-5">
        <div className="flex flex-col items-center gap-3 text-french-muted">
          <LoaderCircle className="h-8 w-8 animate-spin text-french-blue-dark" />
          <p className="text-sm font-medium">Preparing your checkout...</p>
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
            Couldn't load your checkout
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

  if (!cart || cart.items.length === 0) {
    return (
      <main className="mx-auto max-w-6xl px-5 py-16">
        <div className="mx-auto max-w-lg rounded-2xl border border-french-border bg-french-white p-8 text-center shadow-sm">
          <ShoppingCart className="mx-auto h-10 w-10 text-french-blue-dark" />
          <h1 className="mt-4 font-display text-2xl font-semibold text-french-ink">
            Your cart is empty
          </h1>
          <p className="mt-2 text-sm text-french-muted">
            Add a few things you love before continuing to checkout.
          </p>
          <Link
            to="/products"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-french-ink px-6 py-3 text-sm font-semibold text-white transition hover:bg-french-blue-dark"
          >
            <ShoppingBag className="h-4 w-4" />
            Explore products
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 lg:py-14">
      <Link
        to="/cart"
        className="inline-flex items-center gap-2 text-sm font-medium text-french-muted transition hover:text-french-terracotta"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to cart
      </Link>

      <div className="mt-7">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-french-terracotta">
          Almost there
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-french-ink sm:text-4xl">
          Review your order
        </h1>
        <p className="mt-2 text-sm text-french-muted">
          Take a moment to review your items before placing your order.
        </p>
      </div>

      <div className="mt-9 grid gap-8 lg:grid-cols-[1fr_360px]">
        <section className="space-y-5">
          <div className="rounded-2xl border border-french-border bg-french-white p-5 shadow-sm sm:p-7">
            <div className="flex items-center justify-between gap-3 border-b border-french-border pb-5">
              <div>
                <h2 className="font-display text-xl font-semibold text-french-ink">
                  Your items
                </h2>
                <p className="mt-1 text-xs text-french-muted">
                  {cart.items.length} {cart.items.length === 1 ? "product" : "products"}
                </p>
              </div>
              <ShoppingBag className="h-5 w-5 text-french-blue-dark" />
            </div>

            <div className="divide-y divide-french-border">
              {cart.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-4 py-5"
                >
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-french-ink">{item.product.name}</h3>
                    <p className="mt-1 text-sm text-french-muted">
                      Quantity: {item.quantity}
                    </p>
                    <p className="mt-1 text-sm text-french-muted">
                      {formatPrice(item.product.priceInPaise)} each
                    </p>

                    {unavailableItems.some(
                      (unavailableItem) => unavailableItem.id === item.id,
                    ) && (
                      <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-french-terracotta">
                        <AlertCircle className="h-3.5 w-3.5" />
                        {item.product.isActive
                          ? `Only ${item.product.stockQuantity} available in stock`
                          : "This product is no longer available"}
                      </p>
                    )}
                  </div>

                  <p className="shrink-0 text-sm font-semibold tabular-nums text-french-ink">
                    {formatPrice(item.product.priceInPaise * item.quantity)}
                  </p>
                </div>
              ))}
            </div>

            <Link
              to="/cart"
              className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-french-blue-dark transition hover:text-french-terracotta"
            >
              <ArrowLeft className="h-4 w-4" />
              Edit cart
            </Link>
          </div>

          <div className="rounded-2xl border border-french-border bg-french-white p-5 shadow-sm sm:p-7">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-french-cream p-3">
                <Truck className="h-5 w-5 text-french-blue-dark" />
              </div>
              <div>
                <h2 className="font-display text-lg font-semibold text-french-ink">
                  Order processing & delivery
                </h2>
                <p className="mt-1 text-sm leading-6 text-french-muted">
                  Your order will be created as pending and confirmed after Razorpay
                  payment verification.
                </p>
                <p className="mt-2 text-sm leading-6 text-french-muted">
                  <span className="font-semibold text-french-blue-dark">
                    Estimated delivery: 5–7 calendar days
                  </span>{" "}
                  after placing your order. Your delivery window will be available in
                  your order details.
                </p>
              </div>
            </div>
          </div>
        </section>

        <aside className="h-fit rounded-2xl border border-french-border bg-french-white p-5 shadow-sm sm:p-7 lg:sticky lg:top-28">
          <h2 className="font-display text-xl font-semibold text-french-ink">
            Order summary
          </h2>

          <div className="mt-6 space-y-4 border-b border-french-border pb-5 text-sm">
            <div className="flex justify-between gap-3 text-french-muted">
              <span>Subtotal</span>
              <span className="font-medium tabular-nums text-french-ink">
                {formatPrice(subtotal)}
              </span>
            </div>
            <div className="flex justify-between gap-3 text-french-muted">
              <span>Delivery</span>
              <span className="font-medium text-french-sage">Free</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 py-5">
            <span className="font-semibold text-french-ink">Total</span>
            <span className="font-display text-2xl font-semibold tabular-nums text-french-ink">
              {formatPrice(subtotal)}
            </span>
          </div>

          {unavailableItems.length > 0 && (
            <div className="mb-4 flex gap-2 rounded-xl border border-french-terracotta/30 bg-french-terracotta/10 p-3 text-xs leading-5 text-french-ink">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-french-terracotta" />
              Please update or remove unavailable items in your cart before placing this
              order.
            </div>
          )}

          {placeOrderMutation.isError && (
            <div
              role="alert"
              className="mb-4 flex gap-2 rounded-xl border border-french-terracotta/30 bg-french-terracotta/10 p-3 text-xs leading-5 text-french-ink"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-french-terracotta" />
              {getErrorMessage(placeOrderMutation.error)}
            </div>
          )}

          <button
            type="button"
            disabled={!canPlaceOrder}
            onClick={() => {
              const key = getStoredCheckoutKey(fingerprint);
              placeOrderMutation.mutate(key);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-french-terracotta px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#b7654d] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {placeOrderMutation.isPending ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Placing your order...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Place order
              </>
            )}
          </button>

          <div className="mt-5 space-y-3 border-t border-french-border pt-5">
            <div className="flex items-center gap-2 text-xs text-french-muted">
              <LockKeyhole className="h-4 w-4 text-french-sage" />
              Secure order submission
            </div>
            <div className="flex items-center gap-2 text-xs text-french-muted">
              <ShieldCheck className="h-4 w-4 text-french-sage" />
              Protected against duplicate submissions
            </div>
            <div className="flex items-center gap-2 text-xs text-french-muted">
              <Package className="h-4 w-4 text-french-sage" />
              Order confirmation after successful submission
            </div>
          </div>

          <p className="mt-4 text-center text-[11px] leading-5 text-french-muted">
            The next step is secure payment through Razorpay. Your order will be confirmed
            after payment verification.
          </p>
        </aside>
      </div>
    </main>
  );
}
