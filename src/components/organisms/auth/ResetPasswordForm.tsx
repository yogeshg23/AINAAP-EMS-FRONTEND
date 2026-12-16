"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/atoms/Button";
import { TextField } from "@/components/molecules/TextField";
import { hrmsApi } from "@/lib/hrms-api";

export function ResetPasswordForm({ token }: { token: string }) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState("");
  const [resetDoneMessage, setResetDoneMessage] = useState<string | null>(null);

  const verifyQuery = useQuery({
    queryKey: ["auth", "reset-verify", token],
    queryFn: () => hrmsApi.verifyPasswordReset(token),
    retry: false,
  });

  const resetMutation = useMutation({
    mutationFn: () => hrmsApi.resetPassword({ token, newPassword }),
    onSuccess: (result) => {
      setFormError("");
      setResetDoneMessage(result.message);
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword.length < 10) {
      setFormError("New password must be at least 10 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setFormError("Passwords do not match.");
      return;
    }
    setFormError("");
    resetMutation.mutate();
  }

  if (verifyQuery.isLoading) {
    return (
      <div className="mt-8 flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-5 text-sm text-slate-600">
        <span className="size-4 animate-spin rounded-full border-2 border-emerald-700/20 border-t-emerald-700" />
        Verifying your password reset link…
      </div>
    );
  }

  if (resetDoneMessage) {
    return (
      <div className="mt-8 space-y-5">
        <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-950">
          <p className="font-semibold">Password updated</p>
          <p className="mt-1 text-xs leading-5 text-emerald-800">{resetDoneMessage}</p>
        </div>
        <Link
          href="/"
          className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800"
        >
          Sign in with new password →
        </Link>
      </div>
    );
  }

  if (verifyQuery.data && !verifyQuery.data.valid) {
    const reason = verifyQuery.data.reason;
    const message =
      reason === "used"
        ? "This password reset link has already been used."
        : reason === "expired"
          ? "This password reset link has expired (reset links are valid for 30 minutes)."
          : "This password reset link is invalid.";
    return (
      <div className="mt-8 space-y-5">
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
          <p className="font-semibold">Reset link unavailable</p>
          <p className="mt-1 text-xs leading-5 text-rose-700">{message}</p>
        </div>
        <Link
          href="/forgot-password"
          className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800"
        >
          Request a new reset link
        </Link>
      </div>
    );
  }

  const verifiedEmail = verifyQuery.data?.valid ? verifyQuery.data.email : null;
  const hasLength = newPassword.length >= 10;
  const matches = Boolean(confirmPassword) && newPassword === confirmPassword;

  return (
    <div className="mt-6 space-y-5">
      {verifiedEmail && (
        <div className="rounded-2xl border border-emerald-200/80 bg-[#f5f8f6] px-4 py-3 text-xs text-slate-600">
          Resetting password for <strong className="text-slate-900">{verifiedEmail}</strong>
        </div>
      )}

      <form className="space-y-4" onSubmit={handleSubmit}>
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Minimum 10 characters</span>
          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-900"
          >
            {showPassword ? "Hide passwords" : "Show passwords"}
          </button>
        </div>

        <TextField
          label="New password"
          name="new-password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          minLength={10}
          placeholder="At least 10 characters"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          required
        />
        <TextField
          label="Confirm new password"
          name="confirm-password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          minLength={10}
          placeholder="Re-enter your new password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          required
        />

        <div className="flex flex-wrap gap-4 text-xs">
          <span className={hasLength ? "font-semibold text-emerald-700" : "text-slate-500"}>
            {hasLength ? "✓" : "•"} 10+ characters
          </span>
          <span className={matches ? "font-semibold text-emerald-700" : "text-slate-500"}>
            {matches ? "✓" : "•"} Passwords match
          </span>
        </div>

        {(formError || resetMutation.isError) && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {formError || (resetMutation.error instanceof Error ? resetMutation.error.message : "Unable to reset password.")}
          </p>
        )}

        <Button type="submit" className="w-full" disabled={resetMutation.isPending}>
          {resetMutation.isPending ? "Updating password…" : "Update password"}
        </Button>
      </form>
    </div>
  );
}
