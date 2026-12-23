import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  ShoppingCart,
} from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { cartApi } from "../cart/cart.api";
import { apiClient } from "../../lib/api-client";
import type { ApiResponse, Product } from "../../types/api";

function formatPrice(priceInPaise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(priceInPaise / 100);
}

export function ProductDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [quantity, setQuantity] = useState(1);
  const [feedback, setFeedback] = useState("");

  const {
    data: product,
    isPending,
    isError,
  } = useQuery({
    queryKey: ["product", id],
    enabled: Boolean(id),
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Product>>(`/products/${id}`);

      return response.data.data;
    },
  });

  const { data: cart, isPending: isCartPending } = useQuery({
    queryKey: ["cart"],
    queryFn: cartApi.getCart,
  });

  const cartItem = cart?.items.find((item) => item.productId === id);

  const addMutation = useMutation({
    mutationFn: () =>
      cartApi.addItem({
        productId: id!,
        quantity,
      }),
    onSuccess: (updatedCart) => {
      queryClient.setQueryData(["cart"], updatedCart);
      setFeedback("Added to your shopping cart.");
    },
    onError: (error: Error) => {
      setFeedback(error.message || "Unable to add this product.");
    },
  });

  if (isPending) {
    return (
      <div className="animate-pulse rounded-3xl border border-[#E7DED0] bg-[#FFFCF7] p-8">
        <div className="h-72 rounded-2xl bg-[#F2E9D9]" />
        <div className="mt-7 h-6 w-1/2 rounded bg-[#F2E9D9]" />
        <div className="mt-4 h-4 w-3/4 rounded bg-[#F2E9D9]" />
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="rounded-3xl border border-[#E7DED0] bg-[#FFFCF7] px-6 py-16 text-center">
        <Package className="mx-auto text-[#C8755B]" size={34} />
        <h2 className="mt-4 font-display text-2xl font-semibold text-[#293746]">
          Product unavailable
        </h2>
        <p className="mt-2 text-sm text-[#78818A]">We couldn't find this product.</p>
        <Link
          to="/products"
          className="mt-6 inline-flex rounded-xl bg-[#647F91] px-5 py-3 text-sm font-semibold text-white hover:bg-[#526D7F]"
        >
          Back to collection
        </Link>
      </div>
    );
  }

  const available = product.isActive && product.stockQuantity > 0;

  return (
    <div className="space-y-7">
      <Link
        to="/products"
        className="inline-flex items-center gap-2 text-sm font-medium text-[#647F91] transition hover:text-[#C8755B]"
      >
        <ArrowLeft size={17} />
        Back to collection
      </Link>

      <section className="grid gap-8 overflow-hidden rounded-3xl border border-[#E7DED0] bg-[#FFFCF7] p-5 shadow-sm sm:p-8 lg:grid-cols-2 lg:gap-12">
        <div className="relative flex min-h-72 items-center justify-center overflow-hidden rounded-2xl bg-[#EAF0F2] sm:min-h-[420px]">
          <div className="absolute -right-12 -top-12 h-64 w-64 rounded-full border border-[#647F91]/20" />
          <div className="absolute -right-4 -top-4 h-44 w-44 rounded-full border border-[#647F91]/20" />
          <ShoppingCart
            size={92}
            strokeWidth={0.8}
            className="relative text-[#647F91]/50"
          />
          <span className="absolute bottom-5 left-5 rounded-full bg-[#FFFCF7]/90 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#647F91]">
            OrderFlow collection
          </span>
        </div>

        <div className="flex flex-col justify-center py-3 lg:py-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C8755B]">
            PRODUCT DETAILS
          </p>

          <h1 className="mt-4 font-display text-3xl font-semibold leading-tight text-[#293746] sm:text-4xl">
            {product.name}
          </h1>

          <p className="mt-5 text-3xl font-semibold text-[#293746]">
            {formatPrice(product.priceInPaise)}
          </p>

          <div className="my-7 h-px bg-[#E7DED0]" />

          <h2 className="text-sm font-semibold text-[#293746]">About this product</h2>

          <p className="mt-3 text-sm leading-7 text-[#78818A]">
            {product.description ||
              "A thoughtfully selected product from our collection."}
          </p>

          <div className="mt-7 flex items-center gap-2 text-sm">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                available ? "bg-[#84947A]" : "bg-[#C8755B]"
              }`}
            />
            <span className="font-medium text-[#293746]">
              {available
                ? `${product.stockQuantity} units available`
                : "Currently unavailable"}
            </span>
          </div>

          {cartItem ? (
            <div className="mt-7 rounded-2xl border border-[#E7DED0] bg-[#EAF0F2] p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#526D7F]">
                <CheckCircle2 size={18} />
                Already in your cart
              </div>

              <p className="mt-2 text-sm text-[#647F91]">
                Quantity in cart: {cartItem.quantity}
              </p>

              <Link
                to="/cart"
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#647F91] px-6 py-4 text-sm font-semibold text-white transition hover:bg-[#526D7F]"
              >
                <ShoppingBag size={18} />
                Go to Cart
              </Link>
            </div>
          ) : available ? (
            <>
              <div className="mt-7 flex items-center gap-5">
                <span className="text-sm font-medium text-[#78818A]">Quantity</span>

                <div className="flex items-center rounded-xl border border-[#E7DED0]">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={quantity <= 1}
                    onClick={() => setQuantity((value) => value - 1)}
                    className="p-3 text-[#647F91] hover:bg-[#EAF0F2] disabled:opacity-40"
                  >
                    <Minus size={16} />
                  </button>

                  <span className="min-w-10 text-center text-sm font-semibold text-[#293746]">
                    {quantity}
                  </span>

                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={quantity >= Math.min(product.stockQuantity, 100)}
                    onClick={() => setQuantity((value) => value + 1)}
                    className="p-3 text-[#647F91] hover:bg-[#EAF0F2] disabled:opacity-40"
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={addMutation.isPending || isCartPending}
                onClick={() => {
                  setFeedback("");
                  addMutation.mutate();
                }}
                className="mt-7 flex w-full items-center justify-center gap-3 rounded-xl bg-[#647F91] px-6 py-4 text-sm font-semibold text-white transition hover:bg-[#526D7F] disabled:opacity-60"
              >
                <ShoppingCart size={18} />
                {isCartPending
                  ? "Checking cart..."
                  : addMutation.isPending
                    ? "Adding..."
                    : "Add to cart"}
              </button>
            </>
          ) : null}

          {feedback && (
            <p
              role="status"
              className="mt-4 flex items-center gap-2 text-sm text-[#647F91]"
            >
              <CheckCircle2 size={16} />
              {feedback}
            </p>
          )}

          <p className="mt-5 text-xs leading-5 text-[#78818A]">
            Your order availability is checked again during checkout.
          </p>
        </div>
      </section>
    </div>
  );
}
