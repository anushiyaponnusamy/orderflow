import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  Package,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";

import { apiClient } from "../../lib/api-client";
import type {
  ApiResponse,
  Pagination,
  Product,
  ProductListResponse,
} from "../../types/api";

interface ProductForm {
  name: string;
  slug: string;
  description: string;
  price: string;
  stockQuantity: string;
}

interface ProductPayload {
  name: string;
  slug: string;
  description?: string;
  priceInPaise: number;
  stockQuantity: number;
}

interface ProductListApiResponse {
  success: boolean;
  message: string;
  data: ProductListResponse;
}

const emptyForm: ProductForm = {
  name: "",
  slug: "",
  description: "",
  price: "",
  stockQuantity: "0",
};

function formatCurrency(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);
}

function createSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function getPayload(form: ProductForm): ProductPayload {
  const payload: ProductPayload = {
    name: form.name.trim(),
    slug: form.slug.trim(),
    priceInPaise: Math.round(Number(form.price) * 100),
    stockQuantity: Number(form.stockQuantity),
  };

  if (form.description.trim()) {
    payload.description = form.description.trim();
  }

  return payload;
}

function getErrorMessage(error: unknown) {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = error.response;

    if (typeof response === "object" && response !== null && "data" in response) {
      const data = response.data;

      if (
        typeof data === "object" &&
        data !== null &&
        "message" in data &&
        typeof data.message === "string"
      ) {
        return data.message;
      }
    }
  }

  return "Something went wrong. Please try again.";
}

function ProductFormPanel({
  initialForm,
  editing,
  isSaving,
  errorMessage,
  onClose,
  onSubmit,
}: {
  initialForm: ProductForm;
  editing: boolean;
  isSaving: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (form: ProductForm) => void;
}) {
  const [form, setForm] = useState(initialForm);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(editing);

  function handleNameChange(name: string) {
    setForm((current) => ({
      ...current,
      name,
      slug: slugManuallyEdited ? current.slug : createSlug(name),
    }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(form);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-french-ink/45 p-4 backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-form-title"
        className="my-auto w-full max-w-2xl rounded-2xl border border-french-border bg-french-white shadow-2xl"
      >
        <div className="flex items-start justify-between border-b border-french-border px-5 py-4 sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-french-terracotta">
              Product catalogue
            </p>
            <h2
              id="product-form-title"
              className="mt-1.5 font-display text-2xl font-semibold text-french-ink"
            >
              {editing ? "Edit product" : "Add a product"}
            </h2>
            <p className="mt-1 text-sm text-french-muted">
              {editing
                ? "Update product details and available stock."
                : "Add a new item to your store catalogue."}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close form"
            className="rounded-lg p-2 text-french-muted transition hover:bg-french-cream hover:text-french-ink"
          >
            <X size={19} />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-x-5 gap-y-4 p-5 sm:grid-cols-2 sm:p-6"
        >
          <div>
            <label
              htmlFor="product-name"
              className="mb-1.5 block text-sm font-semibold text-french-ink"
            >
              Product name
            </label>
            <input
              id="product-name"
              required
              minLength={2}
              maxLength={100}
              value={form.name}
              onChange={(event) => handleNameChange(event.target.value)}
              placeholder="e.g. Classic Linen Shirt"
              className="w-full rounded-xl border border-french-border bg-white px-4 py-3 text-sm text-french-ink outline-none transition placeholder:text-french-muted/60 focus:border-french-blue-dark focus:ring-2 focus:ring-french-blue/25"
            />
          </div>

          <div>
            <label
              htmlFor="product-slug"
              className="mb-1.5 block text-sm font-semibold text-french-ink"
            >
              URL slug
            </label>
            <input
              id="product-slug"
              required
              minLength={2}
              maxLength={120}
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              value={form.slug}
              onChange={(event) => {
                setSlugManuallyEdited(true);
                setForm((current) => ({
                  ...current,
                  slug: event.target.value,
                }));
              }}
              placeholder="classic-linen-shirt"
              className="w-full rounded-xl border border-french-border bg-white px-4 py-3 text-sm text-french-ink outline-none transition placeholder:text-french-muted/60 focus:border-french-blue-dark focus:ring-2 focus:ring-french-blue/25"
            />
            <p className="mt-1 text-xs text-french-muted">
              Lowercase letters, numbers and hyphens only.
            </p>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="product-description"
              className="mb-1.5 block text-sm font-semibold text-french-ink"
            >
              Description
            </label>
            <textarea
              id="product-description"
              maxLength={500}
              rows={2}
              value={form.description}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
              placeholder="Describe the product..."
              className="w-full resize-y rounded-xl border border-french-border bg-white px-4 py-3 text-sm text-french-ink outline-none transition placeholder:text-french-muted/60 focus:border-french-blue-dark focus:ring-2 focus:ring-french-blue/25"
            />
            <p className="mt-1 text-right text-xs text-french-muted">
              {form.description.length}/500
            </p>
          </div>

          <div>
            <label
              htmlFor="product-price"
              className="mb-1.5 block text-sm font-semibold text-french-ink"
            >
              Price (INR)
            </label>
            <div className="flex items-center rounded-xl border border-french-border bg-white focus-within:border-french-blue-dark focus-within:ring-2 focus-within:ring-french-blue/25">
              <span className="border-r border-french-border px-4 py-3 text-sm font-semibold text-french-muted">
                ₹
              </span>
              <input
                id="product-price"
                type="number"
                required
                min="0.01"
                step="0.01"
                value={form.price}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    price: event.target.value,
                  }))
                }
                placeholder="999.00"
                className="w-full rounded-r-xl px-4 py-3 text-sm text-french-ink outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="product-stock"
              className="mb-1.5 block text-sm font-semibold text-french-ink"
            >
              Stock quantity
            </label>
            <input
              id="product-stock"
              type="number"
              required
              min="0"
              step="1"
              inputMode="numeric"
              value={form.stockQuantity}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  stockQuantity: event.target.value,
                }))
              }
              placeholder="0"
              className="w-full rounded-xl border border-french-border bg-white px-4 py-3 text-sm text-french-ink outline-none transition placeholder:text-french-muted/60 focus:border-french-blue-dark focus:ring-2 focus:ring-french-blue/25"
            />
            <p className="mt-1 text-xs text-french-muted">
              Enter the available number of units.
            </p>
          </div>

          {errorMessage && (
            <p
              role="alert"
              className="rounded-xl bg-french-rose/15 p-3 text-sm text-[#985E62] sm:col-span-2"
            >
              {errorMessage}
            </p>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-french-border pt-4 sm:col-span-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-xl border border-french-border px-5 py-3 text-sm font-semibold text-french-ink transition hover:bg-french-cream/50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-french-ink px-5 py-3 text-sm font-semibold text-white transition hover:bg-french-blue-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving && <RefreshCw size={15} className="animate-spin" />}
              {editing ? "Save changes" : "Create product"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function AdminProductsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ["admin-products", page],
    queryFn: async () => {
      const response = await apiClient.get<ProductListApiResponse>("/products", {
        params: { page, limit: 10 },
      });

      return response.data.data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (payload: ProductPayload) => {
      const response = await apiClient.post<ApiResponse<Product>>("/products", payload);

      return response.data.data;
    },
    onSuccess: () => {
      closeForm();
      void queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      void queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error: unknown) => {
      setFormError(getErrorMessage(error));
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: ProductPayload }) => {
      const response = await apiClient.patch<ApiResponse<Product>>(
        `/products/${id}`,
        payload,
      );

      return response.data.data;
    },
    onSuccess: () => {
      closeForm();
      void queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      void queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error: unknown) => {
      setFormError(getErrorMessage(error));
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.delete<ApiResponse<Product>>(`/products/${id}`);

      return response.data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      void queryClient.invalidateQueries({ queryKey: ["products"] });
    },
  });

  function closeForm() {
    setFormOpen(false);
    setEditingProduct(null);
    setFormError(null);
  }

  function openCreateForm() {
    setEditingProduct(null);
    setFormError(null);
    setFormOpen(true);
  }

  function openEditForm(product: Product) {
    setEditingProduct(product);
    setFormError(null);
    setFormOpen(true);
  }

  function handleFormSubmit(form: ProductForm) {
    setFormError(null);

    const payload = getPayload(form);

    if (editingProduct) {
      updateMutation.mutate({
        id: editingProduct.id,
        payload,
      });
    } else {
      createMutation.mutate(payload);
    }
  }

  function handleDeactivate(product: Product) {
    const confirmed = window.confirm(
      `Deactivate "${product.name}"? It will no longer appear in the customer catalogue.`,
    );

    if (confirmed) {
      deactivateMutation.mutate(product.id);
    }
  }

  const pagination: Pagination = data?.pagination ?? {
    page,
    limit: 10,
    total: 0,
    totalPages: 1,
  };

  const products = data?.products ?? [];
  const isSaving = createMutation.isPending || updateMutation.isPending;

  if (isPending) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="text-center">
          <RefreshCw size={28} className="mx-auto animate-spin text-french-blue-dark" />
          <p className="mt-4 text-sm text-french-muted">Loading product catalogue...</p>
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <section className="rounded-2xl border border-french-border bg-french-white p-8 text-center">
        <h2 className="font-display text-xl font-semibold text-french-ink">
          Products unavailable
        </h2>
        <p className="mt-2 text-sm text-french-muted">
          We couldn't load your product catalogue.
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

  return (
    <div className="space-y-7">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-french-terracotta">
            Store catalogue
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-french-ink sm:text-4xl">
            Products
          </h1>
          <p className="mt-2 text-sm text-french-muted">
            Manage product information, pricing and catalogue visibility.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-french-ink px-5 py-3 text-sm font-semibold text-white transition hover:bg-french-blue-dark sm:self-auto"
        >
          <Plus size={17} />
          Add product
        </button>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <article className="rounded-2xl border border-french-border bg-french-white p-5 shadow-sm">
          <p className="text-sm text-french-muted">Active products on this page</p>
          <p className="mt-2 font-display text-3xl font-semibold text-french-ink">
            {products.length}
          </p>
        </article>
        <article className="rounded-2xl border border-french-border bg-french-white p-5 shadow-sm">
          <p className="text-sm text-french-muted">Total active catalogue</p>
          <p className="mt-2 font-display text-3xl font-semibold text-french-ink">
            {pagination.total.toLocaleString("en-IN")}
          </p>
        </article>
      </section>

      {deactivateMutation.isError && (
        <p
          role="alert"
          className="rounded-xl bg-french-rose/15 p-3 text-sm text-[#985E62]"
        >
          {getErrorMessage(deactivateMutation.error)}
        </p>
      )}

      <section className="overflow-hidden rounded-2xl border border-french-border bg-french-white shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b border-french-border px-5 py-5 sm:px-6">
          <div>
            <h2 className="font-display text-xl font-semibold text-french-ink">
              Product inventory
            </h2>
            <p className="mt-1 text-sm text-french-muted">
              Active products available in your store.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            aria-label="Refresh products"
            className="rounded-xl border border-french-border p-2.5 text-french-blue-dark transition hover:bg-french-cream/50 disabled:opacity-50"
          >
            <RefreshCw size={17} className={isFetching ? "animate-spin" : ""} />
          </button>
        </div>

        {products.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Package size={30} className="mx-auto text-french-muted/60" />
            <h3 className="mt-4 font-display text-xl font-semibold text-french-ink">
              No active products
            </h3>
            <p className="mt-2 text-sm text-french-muted">
              Add your first product to start building your catalogue.
            </p>
            <button
              type="button"
              onClick={openCreateForm}
              className="mt-5 rounded-xl bg-french-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-french-blue-dark"
            >
              Add your first product
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-french-cream/45">
                <tr className="text-xs font-semibold uppercase tracking-wider text-french-muted">
                  <th className="px-6 py-4">Product</th>
                  <th className="px-6 py-4">Price</th>
                  <th className="px-6 py-4">Stock</th>
                  <th className="px-6 py-4">Visibility</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-french-border">
                {products.map((product) => (
                  <tr key={product.id} className="transition hover:bg-french-cream/25">
                    <td className="max-w-[300px] px-6 py-4">
                      <p className="truncate text-sm font-semibold text-french-ink">
                        {product.name}
                      </p>
                      <p className="mt-1 truncate text-xs text-french-muted">
                        {product.slug}
                      </p>
                    </td>
                    <td className="px-6 py-4 text-sm font-semibold text-french-ink">
                      {formatCurrency(product.priceInPaise)}
                    </td>
                    <td className="px-6 py-4 text-sm text-french-muted">
                      {product.stockQuantity}
                    </td>
                    <td className="px-6 py-4">
                      <span className="rounded-full bg-french-sage/20 px-3 py-1 text-xs font-semibold text-[#586C50]">
                        Active
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEditForm(product)}
                          aria-label={`Edit ${product.name}`}
                          className="rounded-lg border border-french-border p-2 text-french-blue-dark transition hover:bg-french-blue/15"
                        >
                          <Edit3 size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeactivate(product)}
                          disabled={deactivateMutation.isPending}
                          className="rounded-lg border border-french-rose/40 px-3 py-2 text-xs font-semibold text-[#985E62] transition hover:bg-french-rose/15 disabled:opacity-50"
                        >
                          Deactivate
                        </button>
                      </div>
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
          {pagination.total.toLocaleString("en-IN")} active products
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

      {formOpen && (
        <ProductFormPanel
          key={editingProduct?.id ?? "new-product"}
          initialForm={
            editingProduct
              ? {
                  name: editingProduct.name,
                  slug: editingProduct.slug,
                  description: editingProduct.description ?? "",
                  price: (editingProduct.priceInPaise / 100).toFixed(2),
                  stockQuantity: String(editingProduct.stockQuantity),
                }
              : emptyForm
          }
          editing={Boolean(editingProduct)}
          isSaving={isSaving}
          errorMessage={formError}
          onClose={closeForm}
          onSubmit={handleFormSubmit}
        />
      )}
    </div>
  );
}
