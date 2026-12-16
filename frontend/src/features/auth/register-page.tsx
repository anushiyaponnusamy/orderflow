import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import {
  ArrowRight,
  CheckCircle2,
  LockKeyhole,
  Mail,
  ShoppingBag,
  Sparkles,
} from "lucide-react";

import { authApi } from "./auth.api";
import type { ApiErrorResponse } from "../../types/api";

export function RegisterPage() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRegistered, setIsRegistered] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const normalizedEmail = email.trim().toLowerCase();

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (password.length < 8 || password.length > 72) {
      setError("Password must be between 8 and 72 characters.");
      return;
    }

    setIsSubmitting(true);

    try {
      await authApi.register({
        email: normalizedEmail,
        password,
      });

      setIsRegistered(true);
    } catch (err: unknown) {
      if (axios.isAxiosError<ApiErrorResponse>(err)) {
        setError(
          err.response?.data?.message ??
            "Unable to create your account. Please try again.",
        );
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8F5EF] p-4 sm:p-6">
      <div className="w-full max-w-xl rounded-[28px] border border-[#E7DED0] bg-[#FFFCF7] px-6 py-10 shadow-[0_24px_80px_rgba(41,55,70,0.08)] sm:px-12 sm:py-12">
        <Link to="/" className="mb-10 inline-flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#293746] text-[#F2E9D9]">
            <ShoppingBag size={21} strokeWidth={1.8} />
          </span>
          <span className="font-display text-2xl font-semibold tracking-tight text-[#293746]">
            OrderFlow
          </span>
        </Link>

        {isRegistered ? (
          <section className="py-8 text-center">
            <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-[#EAF0E9] text-[#66836D]">
              <CheckCircle2 size={32} />
            </div>

            <p className="mb-3 text-sm font-semibold tracking-wide text-[#C8755B]">
              ACCOUNT CREATED
            </p>

            <h1 className="font-display text-3xl font-semibold text-[#293746] sm:text-4xl">
              Welcome to OrderFlow.
            </h1>

            <p className="mx-auto mt-4 max-w-sm text-sm leading-7 text-[#78818A]">
              Your account has been created successfully. You can now sign in
              using your registered email address.
            </p>

            <button
              type="button"
              onClick={() => navigate("/login", { replace: true })}
              className="group mt-8 flex w-full items-center justify-center gap-3 rounded-xl bg-[#C8755B] px-5 py-4 text-sm font-semibold text-white transition hover:bg-[#B7654D]"
            >
              Continue to sign in
              <ArrowRight
                size={17}
                className="transition-transform group-hover:translate-x-1"
              />
            </button>
          </section>
        ) : (
          <>
            <div className="mb-8">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#E7DED0] bg-[#F8F5EF] px-3.5 py-2 text-xs font-semibold tracking-wide text-[#647F91]">
                <Sparkles size={14} />
                GET STARTED WITH ORDERFLOW
              </div>

              <p className="mb-3 text-sm font-medium text-[#C8755B]">
                Create your account
              </p>

              <h1 className="font-display text-4xl font-semibold tracking-tight text-[#293746]">
                A fresh start,
                <br />
                <span className="italic text-[#647F91]">
                  beautifully organised.
                </span>
              </h1>

              <p className="mt-4 text-sm leading-7 text-[#78818A]">
                Create your customer account to browse products, manage your
                cart and keep track of your orders.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="register-email"
                  className="mb-2 block text-sm font-semibold text-[#293746]"
                >
                  Email address
                </label>

                <div className="group relative">
                  <Mail
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[#9AA3A8] transition-colors group-focus-within:text-[#647F91]"
                  />

                  <input
                    id="register-email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-[#E7DED0] bg-[#FAF8F3] py-3.5 pl-11 pr-4 text-sm text-[#293746] outline-none transition placeholder:text-[#A5AAA9] focus:border-[#647F91] focus:bg-white focus:ring-4 focus:ring-[#A9B9C5]/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="register-password"
                  className="mb-2 block text-sm font-semibold text-[#293746]"
                >
                  Password
                </label>

                <div className="group relative">
                  <LockKeyhole
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[#9AA3A8] transition-colors group-focus-within:text-[#647F91]"
                  />

                  <input
                    id="register-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={72}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full rounded-xl border border-[#E7DED0] bg-[#FAF8F3] py-3.5 pl-11 pr-4 text-sm text-[#293746] outline-none transition placeholder:text-[#A5AAA9] focus:border-[#647F91] focus:bg-white focus:ring-4 focus:ring-[#A9B9C5]/20"
                  />
                </div>
                <p className="mt-2 text-xs text-[#9AA3A8]">
                  Use between 8 and 72 characters.
                </p>
              </div>

              <div>
                <label
                  htmlFor="register-confirm-password"
                  className="mb-2 block text-sm font-semibold text-[#293746]"
                >
                  Confirm password
                </label>

                <div className="group relative">
                  <LockKeyhole
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[#9AA3A8] transition-colors group-focus-within:text-[#647F91]"
                  />

                  <input
                    id="register-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    maxLength={72}
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Enter your password again"
                    className="w-full rounded-xl border border-[#E7DED0] bg-[#FAF8F3] py-3.5 pl-11 pr-4 text-sm text-[#293746] outline-none transition placeholder:text-[#A5AAA9] focus:border-[#647F91] focus:bg-white focus:ring-4 focus:ring-[#A9B9C5]/20"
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
                className="group flex w-full items-center justify-center gap-3 rounded-xl bg-[#C8755B] px-5 py-4 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(200,117,91,0.18)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#B7654D] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? "Creating account..." : "Create account"}
                {!isSubmitting && (
                  <ArrowRight
                    size={17}
                    className="transition-transform group-hover:translate-x-1"
                  />
                )}
              </button>
            </form>

            <p className="mt-8 text-center text-sm text-[#78818A]">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-semibold text-[#647F91] transition-colors hover:text-[#C8755B]"
              >
                Sign in
              </Link>
            </p>
          </>
        )}

        <div className="mt-10 border-t border-[#E7DED0] pt-5 text-center text-xs tracking-wide text-[#9AA3A8]">
          ORDERFLOW · SIMPLIFY YOUR EVERYDAY
        </div>
      </div>
    </main>
  );
}
