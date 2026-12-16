import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  LogOut,
  Package,
  ShoppingBag,
  ShoppingCart,
} from "lucide-react";

import { useAuth } from "../features/auth/use-auth";

const navigation = [
  { label: "Discover", path: "/products", icon: ShoppingBag },
  { label: "My Orders", path: "/orders", icon: Package },
  { label: "My Cart", path: "/cart", icon: ShoppingCart },
];

export function CustomerLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

 async function handleLogout() {
  await logout();
  navigate("/login", { replace: true });
}

  return (
    <div className="min-h-screen bg-[#F8F5EF] text-[#293746]">
      <header className="sticky top-0 z-40 border-b border-[#E7DED0] bg-[#FFFCF7]/95 backdrop-blur-xl">
        <div className="mx-auto flex min-h-[76px] max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <NavLink
            to="/products"
            className="group flex shrink-0 items-center gap-3"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#647F91] text-xl font-semibold text-white shadow-sm transition-transform duration-300 group-hover:rotate-[-5deg]">
              O
            </div>

            <div>
              <span className="block font-display text-xl font-semibold tracking-tight text-[#293746]">
                OrderFlow
              </span>
              <span className="hidden text-[10px] font-semibold tracking-[0.2em] text-[#78818A] sm:block">
                THOUGHTFUL SHOPPING
              </span>
            </div>
          </NavLink>

          <nav className="flex items-center gap-1 sm:gap-2">
            {navigation.map(({ label, path, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                className={({ isActive }) =>
                  `group relative flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 sm:px-4 ${
                    isActive
                      ? "bg-[#EAF0F2] text-[#425F72]"
                      : "text-[#78818A] hover:bg-[#F2E9D9] hover:text-[#293746]"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon size={17} strokeWidth={isActive ? 2.2 : 1.8} />
                    <span className="hidden sm:inline">{label}</span>
                    {isActive && (
                      <span className="absolute inset-x-4 -bottom-[1px] h-[2px] rounded-full bg-[#C8755B]" />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden text-right lg:block">
              <p className="max-w-40 truncate text-xs font-medium text-[#293746]">
                {user?.email}
              </p>
              <p className="text-[10px] tracking-wide text-[#78818A]">
                CUSTOMER ACCOUNT
              </p>
            </div>

            <div className="hidden h-9 w-9 items-center justify-center rounded-full bg-[#F2E9D9] text-sm font-semibold text-[#647F91] sm:flex">
              {user?.email?.charAt(0).toUpperCase() ?? "U"}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Logout"
              className="flex items-center gap-2 rounded-xl border border-[#E7DED0] bg-[#FFFCF7] px-3 py-2.5 text-sm font-medium text-[#78818A] transition-all duration-200 hover:border-[#C8755B]/40 hover:bg-[#FBF0EA] hover:text-[#A95743]"
            >
              <LogOut size={16} />
              <span className="hidden sm:inline">Logout</span>
              <ArrowUpRight
                size={13}
                className="hidden opacity-0 transition-opacity group-hover:opacity-100 sm:block"
              />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto min-h-[calc(100vh-76px)] max-w-7xl px-5 py-8 sm:px-8 sm:py-10">
        <Outlet />
      </main>

      <footer className="border-t border-[#E7DED0] bg-[#FFFCF7]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-5 py-5 text-xs text-[#78818A] sm:flex-row sm:px-8">
          <span className="font-display text-sm text-[#647F91]">OrderFlow</span>
          <span>Simple shopping. Thoughtful delivery.</span>
        </div>
      </footer>
    </div>
  );
}
