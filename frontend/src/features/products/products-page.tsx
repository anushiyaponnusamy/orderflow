import {
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Package,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { cartApi } from "../cart/cart.api";
import { productsApi } from "./products.api";

function formatPrice(priceInPaise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(priceInPaise / 100);
}

export function ProductsPage() {
  const [page, setPage] = useState(1);
  const [feedback, setFeedback] = useState("");
  const queryClient = useQueryClient();

  const { data, isPending, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["products", page],
    queryFn: () => productsApi.getProducts({ page, limit: 12 }),
  });

  const { data: cart, isPending: isCartPending } = useQuery({
    queryKey: ["cart"],
    queryFn: cartApi.getCart,
  });

  const addMutation = useMutation({
    mutationKey: ["add-cart-item"],
    mutationFn: (productId: string) => cartApi.addItem({ productId, quantity: 1 }),
    onSuccess: (updatedCart) => {
      queryClient.setQueryData(["cart"], updatedCart);
      setFeedback("Product added to your cart.");
    },
    onError: (mutationError: Error) => {
      setFeedback(mutationError.message || "Unable to add this product.");
    },
  });

  const pendingProductIds = useMutationState({
    filters: {
      mutationKey: ["add-cart-item"],
      status: "pending",
    },
    select: (mutation) => mutation.state.variables as string,
  });

  const products = data?.products ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[28px] bg-[#293746] px-7 py-10 text-[#FFFCF7] shadow-sm sm:px-10 sm:py-12">
        <div className="absolute -right-12 -top-20 h-64 w-64 rounded-full border border-white/10" />
        <div className="absolute -right-2 -top-10 h-48 w-48 rounded-full border border-white/10" />
        <div className="absolute -bottom-24 right-28 h-48 w-48 rounded-full bg-[#647F91]/30 blur-2xl" />

        <div className="relative z-10 max-w-2xl">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.24em] text-[#D7AD62]">
            THE ORDERFLOW COLLECTION
          </p>

          <h1 className="font-display text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Find something
            <span className="block text-[#D7AD62]">worth bringing home.</span>
          </h1>

          <p className="mt-5 max-w-lg text-sm leading-7 text-white/70 sm:text-base">
            Explore our collection of thoughtfully selected products. A simpler way to
            discover what you need.
          </p>

          <div className="mt-7 flex items-center gap-2 text-sm font-medium text-[#FFFCF7]">
            <ShoppingBag size={17} className="text-[#D7AD62]" />
            <span>Discover the collection</span>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#C8755B]">
              OUR COLLECTION
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#293746]">
              Explore products
            </h2>
            <p className="mt-2 text-sm text-[#78818A]">
              Discover what's available in our store.
            </p>
          </div>

          {pagination && (
            <p className="text-sm text-[#78818A]">
              {pagination.total} {pagination.total === 1 ? "product" : "products"}{" "}
              available
            </p>
          )}
        </div>

        {feedback && (
          <p role="status" className="mb-5 text-sm text-[#647F91]">
            {feedback}
          </p>
        )}

        {isPending && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <div
                key={index}
                className="overflow-hidden rounded-2xl border border-[#E7DED0] bg-[#FFFCF7] p-4"
              >
                <div className="h-40 animate-pulse rounded-xl bg-[#F2E9D9]" />
                <div className="mt-5 h-4 w-3/4 animate-pulse rounded bg-[#F2E9D9]" />
                <div className="mt-3 h-3 w-full animate-pulse rounded bg-[#F2E9D9]" />
                <div className="mt-6 h-8 w-1/3 animate-pulse rounded bg-[#F2E9D9]" />
              </div>
            ))}
          </div>
        )}

        {isError && (
          <div className="rounded-2xl border border-[#E7DED0] bg-[#FFFCF7] px-6 py-12 text-center">
            <RefreshCw size={23} className="mx-auto text-[#C8755B]" />
            <h3 className="mt-5 font-display text-xl font-semibold text-[#293746]">
              We couldn't load the collection
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#78818A]">
              {error instanceof Error
                ? error.message
                : "Something went wrong while fetching products."}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-6 rounded-xl bg-[#647F91] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#526D7F]"
            >
              Try again
            </button>
          </div>
        )}

        {!isPending && !isError && products.length === 0 && (
          <div className="rounded-2xl border border-[#E7DED0] bg-[#FFFCF7] px-6 py-16 text-center">
            <Package size={32} className="mx-auto text-[#84947A]" />
            <h3 className="mt-4 font-display text-xl font-semibold text-[#293746]">
              Nothing here just yet
            </h3>
            <p className="mt-2 text-sm text-[#78818A]">
              New products will appear here when they're available.
            </p>
          </div>
        )}

        {!isPending && !isError && products.length > 0 && (
          <>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {products.map((product, index) => {
                const isInCart =
                  cart?.items.some((item) => item.productId === product.id) ?? false;

                const isAdding = pendingProductIds.includes(product.id);

                return (
                  <article
                    key={product.id}
                    className="group overflow-hidden rounded-2xl border border-[#E7DED0] bg-[#FFFCF7] transition-all duration-300 hover:-translate-y-1 hover:border-[#A9B9C5] hover:shadow-lg hover:shadow-[#293746]/5"
                  >
                    <Link
                      to={`/products/${product.id}`}
                      className={`relative flex h-44 items-center justify-center overflow-hidden ${
                        index % 4 === 0
                          ? "bg-[#EAF0F2]"
                          : index % 4 === 1
                            ? "bg-[#F2E9D9]"
                            : index % 4 === 2
                              ? "bg-[#F5E9E6]"
                              : "bg-[#E9EDE5]"
                      }`}
                    >
                      <div className="absolute inset-0 opacity-30">
                        <div className="absolute -right-8 -top-8 h-36 w-36 rounded-full border border-[#647F91]/30" />
                        <div className="absolute -right-2 -top-2 h-24 w-24 rounded-full border border-[#647F91]/30" />
                      </div>

                      <ShoppingBag
                        size={42}
                        strokeWidth={1}
                        className="relative text-[#647F91]/70 transition-transform duration-300 group-hover:scale-110"
                      />

                      <span
                        className={`absolute left-4 top-4 rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-wider ${
                          product.stockQuantity > 0
                            ? "bg-[#FFFCF7]/90 text-[#647F91]"
                            : "bg-[#FBF0EA] text-[#A95743]"
                        }`}
                      >
                        {product.stockQuantity > 0 ? "Available" : "Out of stock"}
                      </span>
                    </Link>

                    <div className="p-5">
                      <Link
                        to={`/products/${product.id}`}
                        className="font-display text-lg font-semibold text-[#293746] hover:text-[#647F91]"
                      >
                        {product.name}
                      </Link>

                      <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-[#78818A]">
                        {product.description ||
                          "A thoughtfully selected product from our collection."}
                      </p>

                      <div className="mt-5 flex items-center justify-between border-t border-[#E7DED0] pt-4">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#78818A]">
                            PRICE
                          </p>
                          <p className="mt-1 text-lg font-semibold text-[#293746]">
                            {formatPrice(product.priceInPaise)}
                          </p>
                        </div>

                        <span className="text-xs text-[#78818A]">
                          {product.stockQuantity > 0
                            ? `${product.stockQuantity} in stock`
                            : "Unavailable"}
                        </span>
                      </div>

                      <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
                        {isInCart ? (
                          <Link
                            to="/cart"
                            className="flex items-center justify-center gap-2 rounded-xl border border-[#A9B9C5] bg-[#EAF0F2] px-3 py-3 text-xs font-semibold text-[#526D7F] transition hover:bg-[#DCE7EC]"
                          >
                            <ShoppingBag size={15} />
                            Go to Cart
                          </Link>
                        ) : (
                          <button
                            type="button"
                            disabled={
                              product.stockQuantity < 1 || isAdding || isCartPending
                            }
                            onClick={() => {
                              setFeedback("");
                              addMutation.mutate(product.id);
                            }}
                            className="flex items-center justify-center gap-2 rounded-xl bg-[#647F91] px-3 py-3 text-xs font-semibold text-white transition hover:bg-[#526D7F] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <ShoppingCart size={15} />
                            {isCartPending
                              ? "Checking cart..."
                              : isAdding
                                ? "Adding..."
                                : "Add to cart"}
                          </button>
                        )}

                        <Link
                          to={`/products/${product.id}`}
                          aria-label={`View ${product.name}`}
                          className="flex items-center justify-center rounded-xl border border-[#E7DED0] px-3 text-[#647F91] transition hover:bg-[#EAF0F2]"
                        >
                          <ArrowRight size={17} />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {pagination && pagination.totalPages > 1 && (
              <div className="mt-9 flex flex-wrap items-center justify-between gap-4 border-t border-[#E7DED0] pt-6">
                <p className="text-sm text-[#78818A]">
                  Page {pagination.page} of {pagination.totalPages}
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1 || isFetching}
                    onClick={() => setPage((current) => current - 1)}
                    className="flex items-center gap-2 rounded-xl border border-[#E7DED0] bg-[#FFFCF7] px-4 py-2.5 text-sm font-medium text-[#647F91] transition hover:bg-[#EAF0F2] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ArrowLeft size={16} />
                    Previous
                  </button>

                  <button
                    type="button"
                    disabled={page >= pagination.totalPages || isFetching}
                    onClick={() => setPage((current) => current + 1)}
                    className="flex items-center gap-2 rounded-xl bg-[#647F91] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#526D7F] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                    <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
