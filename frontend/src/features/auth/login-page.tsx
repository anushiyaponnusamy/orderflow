import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import {
  ArrowRight,
  LockKeyhole,
  Mail,
  ShoppingBag,
  Sparkles,
} from "lucide-react";

import { authApi } from "./auth.api";
import { useAuth } from "./use-auth";
import type { ApiErrorResponse } from "../../types/api";

interface LoginLocationState {
  from?: {
    pathname?: string;
  };
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const locationState = location.state as LoginLocationState | null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const response = await authApi.login({
        email: email.trim(),
        password,
      });

      login(response);

      const requestedPath = locationState?.from?.pathname;

      const destination =
        requestedPath &&
        (response.user.role === "ADMIN"
          ? requestedPath.startsWith("/admin")
          : !requestedPath.startsWith("/admin"))
          ? requestedPath
          : response.user.role === "ADMIN"
            ? "/admin"
            : "/products";

      navigate(destination, { replace: true });
    } catch (err: unknown) {
      if (axios.isAxiosError<ApiErrorResponse>(err)) {
        setError(
          err.response?.data?.message ?? "Unable to sign in. Please try again.",
        );
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F8F5EF] p-4 sm:p-6 lg:p-10">
      <div className="mx-auto grid min-h-[calc(100vh-3rem)] max-w-7xl overflow-hidden rounded-[28px] border border-[#E7DED0] bg-[#FFFCF7] shadow-[0_24px_80px_rgba(41,55,70,0.08)] lg:grid-cols-[1fr_0.95fr]">
        <section className="flex items-center justify-center px-6 py-12 sm:px-12 lg:px-16">
          <div className="w-full max-w-md">
            <Link to="/" className="mb-14 inline-flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#293746] text-[#F2E9D9] shadow-sm">
                <ShoppingBag size={21} strokeWidth={1.8} />
              </span>
              <span className="font-display text-2xl font-semibold tracking-tight text-[#293746]">
                OrderFlow
              </span>
            </Link>

            <div className="mb-9">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#E7DED0] bg-[#F8F5EF] px-3.5 py-2 text-xs font-semibold tracking-wide text-[#647F91]">
                <Sparkles size={14} />A BETTER WAY TO MANAGE ORDERS
              </div>

              <p className="mb-3 text-sm font-medium text-[#C8755B]">
                Welcome back
              </p>

              <h1 className="font-display text-4xl font-semibold leading-tight tracking-tight text-[#293746] sm:text-5xl">
                Your business,
                <br />
                <span className="italic text-[#647F91]">in good hands.</span>
              </h1>

              <p className="mt-5 max-w-sm text-sm leading-7 text-[#78818A]">
                Sign in to manage your orders, keep track of inventory and stay
                connected with every delivery.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-semibold text-[#293746]"
                >
                  Email address
                </label>

                <div className="group relative">
                  <Mail
                    size={18}
                    strokeWidth={1.8}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[#9AA3A8] transition-colors group-focus-within:text-[#647F91]"
                  />

                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-[#E7DED0] bg-[#FAF8F3] py-3.5 pl-11 pr-4 text-sm text-[#293746] outline-none transition duration-200 placeholder:text-[#A5AAA9] hover:border-[#C8D0D0] focus:border-[#647F91] focus:bg-white focus:ring-4 focus:ring-[#A9B9C5]/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-sm font-semibold text-[#293746]"
                >
                  Password
                </label>

                <div className="group relative">
                  <LockKeyhole
                    size={18}
                    strokeWidth={1.8}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[#9AA3A8] transition-colors group-focus-within:text-[#647F91]"
                  />

                  <input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    maxLength={72}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-[#E7DED0] bg-[#FAF8F3] py-3.5 pl-11 pr-4 text-sm text-[#293746] outline-none transition duration-200 placeholder:text-[#A5AAA9] hover:border-[#C8D0D0] focus:border-[#647F91] focus:bg-white focus:ring-4 focus:ring-[#A9B9C5]/20"
                  />
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#E7B9B0] bg-[#FDF0ED] px-4 py-3 text-sm text-[#A94F43]"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="group flex w-full items-center justify-center gap-3 rounded-xl bg-[#C8755B] px-5 py-4 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(200,117,91,0.18)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#B7654D] hover:shadow-[0_12px_24px_rgba(200,117,91,0.25)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? "Signing in..." : "Sign in to OrderFlow"}
                {!isSubmitting && (
                  <ArrowRight
                    size={17}
                    className="transition-transform group-hover:translate-x-1"
                  />
                )}
              </button>
            </form>

            <p className="mt-8 text-center text-sm text-[#78818A]">
              Don't have an account?{" "}
              <Link
                to="/register"
                className="font-semibold text-[#647F91] transition-colors hover:text-[#C8755B]"
              >
                Create an account
              </Link>
            </p>

            <div className="mt-12 border-t border-[#E7DED0] pt-5 text-center text-xs tracking-wide text-[#9AA3A8]">
              ORDERFLOW · SIMPLIFY YOUR EVERYDAY
            </div>
          </div>
        </section>

        <aside className="relative hidden min-h-[700px] overflow-hidden bg-[#A9B9C5] lg:flex lg:flex-col lg:justify-between">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_10%,rgba(255,252,247,0.45),transparent_35%),linear-gradient(145deg,#B9C7CD_0%,#91A8B4_55%,#718D9D_100%)]" />

          <div className="relative z-10 flex items-center justify-between p-10">
            <span className="text-xs font-semibold tracking-[0.22em] text-[#293746]/75">
              THE ART OF ORDER
            </span>
            <span className="rounded-full border border-white/40 bg-white/20 px-4 py-2 text-xs text-[#293746] backdrop-blur-sm">
              Thoughtfully organised
            </span>
          </div>

          <div className="relative z-10 mx-auto flex w-full max-w-lg flex-1 items-center justify-center px-10">
            <div className="relative h-[430px] w-full max-w-[420px]">
              <div className="absolute bottom-5 left-4 right-4 h-36 rounded-[50%] bg-[#293746]/15 blur-2xl" />

              <div className="absolute bottom-5 left-12 right-12 top-8 rounded-t-[150px] bg-[#F2E9D9] shadow-[0_24px_50px_rgba(41,55,70,0.12)]">
                <div className="absolute left-0 right-0 top-0 h-12 rounded-t-[150px] bg-[#D7AD62]" />

                <div className="absolute left-7 right-7 top-16 grid grid-cols-2 gap-5">
                  <div className="h-28 rounded-t-full border-[7px] border-[#647F91] bg-[#DCE4E2] shadow-inner">
                    <div className="mx-auto h-full w-1 bg-[#647F91]/60" />
                  </div>
                  <div className="h-28 rounded-t-full border-[7px] border-[#647F91] bg-[#DCE4E2] shadow-inner">
                    <div className="mx-auto h-full w-1 bg-[#647F91]/60" />
                  </div>
                </div>

                <div className="absolute bottom-0 left-1/2 h-40 w-24 -translate-x-1/2 rounded-t-full border-x-[7px] border-t-[7px] border-[#B7654D] bg-[#C8755B]">
                  <div className="absolute bottom-4 right-3 h-2 w-2 rounded-full bg-[#F2E9D9]" />
                </div>

                <div className="absolute -left-7 bottom-0 h-48 w-7 bg-[#84947A]" />
                <div className="absolute -right-7 bottom-0 h-48 w-7 bg-[#84947A]" />
              </div>

              <div className="absolute -left-1 top-24 h-20 w-16 rounded-t-full bg-[#C58F91] shadow-lg">
                <div className="absolute inset-x-2 top-5 h-10 rounded-t-full border-2 border-[#F2E9D9]/70" />
              </div>

              <div className="absolute -right-1 top-48 h-24 w-16 rounded-t-full bg-[#D7AD62] shadow-lg">
                <div className="absolute inset-x-2 top-6 h-12 rounded-t-full border-2 border-[#F2E9D9]/70" />
              </div>

              <div className="absolute bottom-0 left-0 h-28 w-20 rounded-t-full bg-[#84947A] opacity-90" />
              <div className="absolute bottom-0 right-0 h-32 w-24 rounded-t-full bg-[#C58F91] opacity-90" />

              <div className="absolute right-0 top-4 rotate-6 rounded-2xl border border-white/50 bg-white/70 px-4 py-3 shadow-lg backdrop-blur-sm">
                <p className="font-display text-lg italic text-[#293746]">
                  bonjour!
                </p>
                <p className="text-[9px] tracking-widest text-[#78818A]">
                  MADE WITH CARE
                </p>
              </div>
            </div>
          </div>

          <div className="relative z-10 p-10 pb-12">
            <div className="mb-5 h-px w-12 bg-[#293746]/40" />
            <h2 className="font-display text-4xl font-semibold leading-tight text-[#293746]">
              A little more order.
              <br />
              <span className="italic text-[#FFFCF7]">A lot more flow.</span>
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-7 text-[#293746]/75">
              From the first order to the final delivery, keep every detail
              moving beautifully.
            </p>
            <p className="mt-8 text-[10px] font-semibold tracking-[0.24em] text-[#293746]/60">
              DESIGNED FOR THE WAY BUSINESS MOVES
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
