import { Navigate, Route, Routes } from "react-router-dom";

import { PagePlaceholder } from "./components/page-placeholder";
import AdminDashboardPage from "./features/admin/admin-dashboard-page";
import AdminOrderDetailsPage from "./features/admin/admin-order-details-page";
import AdminOrdersPage from "./features/admin/admin-orders-page";
import AdminProductsPage from "./features/admin/admin-products-page";
import { LoginPage } from "./features/auth/login-page";
import { ProtectedRoute } from "./features/auth/protected-route";
import { useAuth } from "./features/auth/use-auth";
import { CartPage } from "./features/cart/cart-page";
import { CheckoutPage } from "./features/orders/checkout-page";
import { OrderConfirmationPage } from "./features/orders/order-confirmation-page";
import { OrderDetailsPage } from "./features/orders/order-details-page";
import { OrderHistoryPage } from "./features/orders/order-history-page";
import { ProductDetailsPage } from "./features/products/product-details-page";
import { ProductsPage } from "./features/products/products-page";
import { AdminLayout } from "./layouts/admin-layout";
import { CustomerLayout } from "./layouts/customer-layout";

function HomeRedirect() {
  const { user, isAuthenticated } = useAuth();

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <Navigate to={user.role === "ADMIN" ? "/admin" : "/products"} replace />
  );
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />

      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/register"
        element={
          <PagePlaceholder
            title="Create Account"
            description="Create your customer account."
          />
        }
      />

      <Route element={<ProtectedRoute allowedRoles={["CUSTOMER"]} />}>
        <Route element={<CustomerLayout />}>
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/:id" element={<ProductDetailsPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/orders" element={<OrderHistoryPage />} />
          <Route path="/orders/:id" element={<OrderDetailsPage />} />
          <Route
            path="/orders/:id/confirmation"
            element={<OrderConfirmationPage />}
          />
        </Route>
      </Route>

      <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/admin/orders" element={<AdminOrdersPage />} />
          <Route path="/admin/orders/:id" element={<AdminOrderDetailsPage />} />
          <Route path="/admin/products" element={<AdminProductsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;