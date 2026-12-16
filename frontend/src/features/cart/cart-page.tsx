import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { Link } from "react-router-dom";

import { cartApi } from "./cart.api";
import type { Cart } from "../../types/api";

function formatPrice(priceInPaise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(priceInPaise / 100);
}

export function CartPage() {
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

  const updateMutation = useMutation({
    mutationFn: ({
      productId,
      quantity,
    }: {
      productId: string;
      quantity: number;
    }) => cartApi.updateItem(productId, { quantity }),
    onSuccess: (updatedCart) => {
      queryClient.setQueryData<Cart>(["cart"], updatedCart);
    },
  });

  const removeMutation = useMutation({
    mutationFn: (productId: string) => cartApi.removeItem(productId),
    onSuccess: (updatedCart) => {
      queryClient.setQueryData<Cart>(["cart"], updatedCart);
    },
  });

  const clearMutation = useMutation({
    mutationFn: cartApi.clearCart,
    onSuccess: (updatedCart) => {
      queryClient.setQueryData<Cart>(["cart"], updatedCart);
    },
  });

  if (isPending) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-10 w-64 rounded bg-[#E7DED0]" />
        <div className="h-40 rounded-2xl bg-[#FFFCF7]" />
        <div className="h-40 rounded-2xl bg-[#FFFCF7]" />
      </div>
    );
  }

  if (isError || !cart) {
    return (
      <div className="rounded-3xl border border-[#E7DED0] bg-[#FFFCF7] px-6 py-16 text-center">
        <ShoppingCart className="mx-auto text-[#C8755B]" size={34} />
        <h2 className="mt-4 font-display text-2xl font-semibold text-[#293746]">
          Couldn't load your cart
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
      </div>
    );
  }

  const subtotal = cart.items.reduce(
    (total, item) => total + item.product.priceInPaise * item.quantity,
    0,
  );

  const isUpdating =
    updateMutation.isPending ||
    removeMutation.isPending ||
    clearMutation.isPending;

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#C8755B]">
            YOUR SELECTION
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#293746] sm:text-4xl">
            Shopping cart
          </h1>
          <p className="mt-2 text-sm text-[#78818A]">
            Review your items before placing your order.
          </p>
        </div>

        {cart.items.length > 0 && (
          <button
            type="button"
            disabled={isUpdating}
            onClick={() => clearMutation.mutate()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E7DED0] px-4 py-2.5 text-sm font-medium text-[#C8755B] transition hover:bg-[#FBF0EA] disabled:opacity-50"
          >
            <Trash2 size={16} />
            Clear cart
          </button>
        )}
      </section>

      {cart.items.length === 0 ? (
        <section className="rounded-3xl border border-[#E7DED0] bg-[#FFFCF7] px-6 py-16 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#EAF0F2] text-[#647F91]">
            <ShoppingBag size={29} />
          </div>

          <h2 className="mt-5 font-display text-2xl font-semibold text-[#293746]">
            Your cart is waiting
          </h2>
          <p className="mt-2 text-sm text-[#78818A]">
            You haven't added anything to your cart yet.
          </p>

          <Link
            to="/products"
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#647F91] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#526D7F]"
          >
            Explore products
            <ArrowRight size={17} />
          </Link>
        </section>
      ) : (
        <div className="grid items-start gap-7 lg:grid-cols-[1fr_340px]">
          <section className="space-y-4">
            {cart.items.map((item) => {
              const productAvailable =
                item.product.isActive && item.product.stockQuantity > 0;

              return (
                <article
                  key={item.id}
                  className="flex flex-col gap-5 rounded-2xl border border-[#E7DED0] bg-[#FFFCF7] p-5 sm:flex-row sm:items-center"
                >
                  <div className="flex h-24 w-full shrink-0 items-center justify-center rounded-xl bg-[#EAF0F2] text-[#647F91] sm:h-24 sm:w-24">
                    <Package size={34} strokeWidth={1.2} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/products/${item.productId}`}
                      className="font-display text-lg font-semibold text-[#293746] transition hover:text-[#647F91]"
                    >
                      {item.product.name}
                    </Link>

                    <p className="mt-1 line-clamp-2 text-sm text-[#78818A]">
                      {item.product.description ||
                        "Selected from our collection."}
                    </p>

                    <p className="mt-3 text-sm font-semibold text-[#293746]">
                      {formatPrice(item.product.priceInPaise)}
                    </p>

                    {!productAvailable && (
                      <p className="mt-2 text-xs font-medium text-[#C8755B]">
                        This product is currently unavailable.
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-5 sm:flex-col sm:items-end">
                    <div className="flex items-center rounded-xl border border-[#E7DED0]">
                      <button
                        type="button"
                        aria-label={`Decrease ${item.product.name} quantity`}
                        disabled={isUpdating || item.quantity <= 1}
                        onClick={() =>
                          updateMutation.mutate({
                            productId: item.productId,
                            quantity: item.quantity - 1,
                          })
                        }
                        className="p-2.5 text-[#647F91] hover:bg-[#EAF0F2] disabled:opacity-40"
                      >
                        <Minus size={15} />
                      </button>

                      <span className="min-w-9 text-center text-sm font-semibold text-[#293746]">
                        {item.quantity}
                      </span>

                      <button
                        type="button"
                        aria-label={`Increase ${item.product.name} quantity`}
                        disabled={
                          isUpdating ||
                          !productAvailable ||
                          item.quantity >=
                            Math.min(item.product.stockQuantity, 100)
                        }
                        onClick={() =>
                          updateMutation.mutate({
                            productId: item.productId,
                            quantity: item.quantity + 1,
                          })
                        }
                        className="p-2.5 text-[#647F91] hover:bg-[#EAF0F2] disabled:opacity-40"
                      >
                        <Plus size={15} />
                      </button>
                    </div>

                    <div className="flex items-center gap-4">
                      <p className="font-semibold text-[#293746]">
                        {formatPrice(item.product.priceInPaise * item.quantity)}
                      </p>

                      <button
                        type="button"
                        aria-label={`Remove ${item.product.name}`}
                        disabled={isUpdating}
                        onClick={() => removeMutation.mutate(item.productId)}
                        className="rounded-lg p-2 text-[#C8755B] transition hover:bg-[#FBF0EA] disabled:opacity-40"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          <aside className="rounded-2xl border border-[#E7DED0] bg-[#FFFCF7] p-6 lg:sticky lg:top-28">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C8755B]">
              ORDER SUMMARY
            </p>

            <h2 className="mt-3 font-display text-2xl font-semibold text-[#293746]">
              Your total
            </h2>

            <div className="my-6 space-y-4 border-y border-[#E7DED0] py-5">
              <div className="flex justify-between text-sm text-[#78818A]">
                <span>Items ({cart.items.length})</span>
                <span>
                  {cart.items.reduce((sum, item) => sum + item.quantity, 0)}
                </span>
              </div>

              <div className="flex justify-between text-sm text-[#78818A]">
                <span>Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>

              <div className="flex justify-between text-sm text-[#78818A]">
                <span>Shipping</span>
                <span>Calculated at checkout</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#293746]">Subtotal</span>
              <span className="text-xl font-semibold text-[#293746]">
                {formatPrice(subtotal)}
              </span>
            </div>

            <Link
              to="/checkout"
              className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-[#647F91] px-5 py-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#526D7F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8755B]"
            >
              Continue to checkout
              <ArrowRight size={17} />
            </Link>

            <p className="mt-4 text-center text-xs leading-5 text-[#78818A]">
              Review your items and stock availability before placing your
              order.
            </p>

            <Link
              to="/products"
              className="mt-5 block text-center text-sm font-medium text-[#647F91] hover:text-[#C8755B]"
            >
              Continue shopping
            </Link>
          </aside>
        </div>
      )}

      {(updateMutation.isError ||
        removeMutation.isError ||
        clearMutation.isError) && (
        <p role="alert" className="text-sm text-[#C8755B]">
          {(updateMutation.error || removeMutation.error || clearMutation.error)
            ?.message || "Unable to update your cart. Please try again."}
        </p>
      )}
    </div>
  );
}
