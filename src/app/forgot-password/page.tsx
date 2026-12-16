"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Brand } from "@/components/atoms/Brand";
import { Button } from "@/components/atoms/Button";
import { TextField } from "@/components/molecules/TextField";
import { hrmsApi } from "@/lib/hrms-api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("");

  const requestReset = useMutation({
    mutationFn: () => hrmsApi.forgotPassword(email.trim()),
    onSuccess: (result) => {
      if (!result.emailSent) {
        setSubmittedEmail(null);
        setStatusMessage(result.message);
        return;
      }
      setSubmittedEmail(email.trim());
      setStatusMessage(result.message);
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    requestReset.mutate();
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f5f8f6] px-5 py-12">
      <section className="w-full max-w-lg rounded-3xl border border-slate-200/80 bg-white p-7 shadow-xl shadow-slate-900/5 sm:p-10">
        <Brand />
        <span className="mt-10 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold tracking-wide text-emerald-800">
          <span className="size-1.5 rounded-full bg-emerald-500" />
          ACCOUNT RECOVERY
        </span>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight text-slate-950">
          Forgot password<span className="text-emerald-600">?</span>
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Enter your work email address and we’ll send a one-time password reset link valid for 30 minutes.
        </p>

        {!submittedEmail ? (
          <form className="mt-7 space-y-5" onSubmit={handleSubmit}>
            <TextField
              label="Work email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
            {requestReset.isError && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {requestReset.error.message}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={requestReset.isPending}>
              {requestReset.isPending ? "Sending reset email…" : "Send reset link"}
            </Button>
          </form>
        ) : (
          <div className="mt-7 space-y-5">
            <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-sm font-semibold text-emerald-950">Check your inbox</p>
              <p className="mt-1 text-xs leading-5 text-emerald-800">
                {statusMessage} ({submittedEmail})
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setSubmittedEmail(null);
                  requestReset.reset();
                }}
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-900"
              >
                Try another email
              </button>
              <Link
                href="/"
                className="inline-flex min-h-10 items-center justify-center rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white transition hover:bg-emerald-800"
              >
                Back to sign in
              </Link>
            </div>
          </div>
        )}

        <p className="mt-8 border-t border-slate-100 pt-5 text-center text-xs text-slate-500">
          Remembered your password?{" "}
          <Link href="/" className="font-semibold text-emerald-700 hover:text-emerald-900">
            Sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
