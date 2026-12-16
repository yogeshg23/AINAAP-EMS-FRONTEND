"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/atoms/Button";
import { TextField } from "@/components/molecules/TextField";
import { hrmsApi } from "@/lib/hrms-api";
import type { InviteSignupFormProps } from "@/app/invite/[token]/types";

export function InviteSignupForm({ token }: InviteSignupFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState("");

  const verifyQuery = useQuery({
    queryKey: ["auth", "invitation-verify", token],
    queryFn: () => hrmsApi.verifyEmployeeInvitation(token),
    retry: false,
  });

  const acceptInvite = useMutation({
    mutationFn: () =>
      hrmsApi.acceptEmployeeInvitation({
        token,
        name: name.trim(),
        password,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
      }),
    onSuccess: (employee) => {
      queryClient.setQueryData(["session", "me"], employee);
      router.replace("/dashboard");
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setFormError("Please enter your full name.");
      return;
    }
    if (password.length < 10) {
      setFormError("Password must be at least 10 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setFormError("Passwords do not match.");
      return;
    }
    setFormError("");
    acceptInvite.mutate();
  }

  if (verifyQuery.isLoading) {
    return (
      <div className="mt-8 flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-5 text-sm text-slate-600">
        <span className="size-4 animate-spin rounded-full border-2 border-emerald-700/20 border-t-emerald-700" />
        Verifying your email invitation…
      </div>
    );
  }

  if (verifyQuery.data && !verifyQuery.data.valid) {
    const reason = verifyQuery.data.reason;
    const message =
      reason === "accepted"
        ? "This invitation has already been used to create an account."
        : reason === "expired"
          ? "This invitation link has expired. Ask your workspace administrator to resend a fresh email invite."
          : "This invitation link is invalid or has been revoked.";
    return (
      <div className="mt-8 space-y-5">
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
          <p className="font-semibold">Invitation unavailable</p>
          <p className="mt-1 text-xs leading-5 text-rose-700">{message}</p>
        </div>
        <Link
          href="/"
          className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800"
        >
          Go to sign in
        </Link>
      </div>
    );
  }

  const inviteDetails = verifyQuery.data?.valid ? verifyQuery.data : null;

  return (
    <div className="mt-6 space-y-6">
      {inviteDetails && (
        <div className="rounded-2xl border border-emerald-200/80 bg-[#f5f8f6] p-4 text-xs text-slate-600">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-emerald-900">
              {inviteDetails.companyName} · Invited by {inviteDetails.invitedByName}
            </span>
            {inviteDetails.employeeCode && (
              <span className="rounded-md bg-white px-2 py-0.5 font-semibold text-slate-700">
                {inviteDetails.employeeCode}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm font-semibold text-slate-900">{inviteDetails.email}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {inviteDetails.designation && (
              <span className="text-xs text-slate-600">Designation: {inviteDetails.designation}</span>
            )}
            {inviteDetails.roles
              ?.filter((role) => role !== "superadmin")
              .map((role) => (
                <span
                  key={role}
                  className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-800"
                >
                  {role}
                </span>
              ))}
          </div>
          {inviteDetails.welcomeNote && (
            <p className="mt-2 border-t border-emerald-900/10 pt-2 italic text-emerald-900">
              “{inviteDetails.welcomeNote}”
            </p>
          )}
        </div>
      )}

      <form className="space-y-4" onSubmit={handleSubmit}>
        <TextField
          label="Full name"
          name="name"
          autoComplete="name"
          placeholder="Alex Morgan"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />
        <TextField
          label="Phone number (optional)"
          name="phone"
          type="tel"
          autoComplete="tel"
          placeholder="9800000000"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
        />
        <div className="flex items-center justify-between pt-1">
          <span className="text-xs font-medium text-slate-500">Password requirements: 10+ characters</span>
          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-900"
          >
            {showPassword ? "Hide passwords" : "Show passwords"}
          </button>
        </div>
        <TextField
          label="Create password"
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          minLength={10}
          placeholder="At least 10 characters"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        <TextField
          label="Confirm password"
          name="confirm-password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          minLength={10}
          placeholder="Type the password again"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          required
        />
        {(formError || acceptInvite.isError) && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {formError || (acceptInvite.error instanceof Error ? acceptInvite.error.message : "Unable to create your employee account.")}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={acceptInvite.isPending}>
          {acceptInvite.isPending ? "Creating account…" : "Activate account & sign in"}
        </Button>
      </form>
    </div>
  );
}
