"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/atoms/Button";
import { ApiError, hrmsApi } from "@/lib/hrms-api";

export function OnboardEmployeeModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const [employeeCode, setEmployeeCode] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [designation, setDesignation] = useState("");
  const [phone, setPhone] = useState("");
  const [joiningDate, setJoiningDate] = useState(() => new Date().toISOString().slice(0, 10));

  const onboard = useMutation({
    mutationFn: hrmsApi.onboard,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["employees"] });
      onClose();
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedDesignation = designation.trim();
    const trimmedPhone = phone.trim();
    onboard.mutate({
      employeeCode: employeeCode.trim(),
      name: name.trim(),
      email: email.trim(),
      password,
      ...(trimmedDesignation ? { designation: trimmedDesignation } : {}),
      ...(trimmedPhone ? { phone: trimmedPhone } : {}),
      ...(joiningDate ? { joiningDate } : {}),
    });
  }

  return (
    <div
      className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-slate-950/45 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboard-modal-title"
        className="my-auto w-full max-w-xl rounded-3xl border border-white/70 bg-white p-6 shadow-2xl shadow-slate-950/20 sm:p-8"
      >
        <header className="flex items-start justify-between gap-4">
          <div>
            <span className="text-xs font-semibold tracking-[0.16em] text-emerald-700">
              DIRECT ONBOARDING
            </span>
            <h2 id="onboard-modal-title" className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
              Add new employee
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Create an active employee account immediately with credentials and role details.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add employee dialog"
            className="grid size-10 place-items-center rounded-full text-xl text-slate-500 transition hover:bg-slate-100"
          >
            ×
          </button>
        </header>

        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Employee ID
              <input
                type="text"
                required
                value={employeeCode}
                onChange={(event) => setEmployeeCode(event.target.value)}
                placeholder="EMP-024"
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Full name
              <input
                type="text"
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Aarav Shrestha"
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Work email
              <input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="aarav@company.com"
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Temporary password
              <input
                type="password"
                required
                minLength={10}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Min 10 characters"
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Designation
              <input
                type="text"
                value={designation}
                onChange={(event) => setDesignation(event.target.value)}
                placeholder="Product Engineer"
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Phone
              <input
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="9800000000"
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Joining date
              <input
                type="date"
                value={joiningDate}
                onChange={(event) => setJoiningDate(event.target.value)}
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
              />
            </label>
          </div>

          {onboard.isError && (
            <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {onboard.error instanceof ApiError
                ? onboard.error.message
                : "Unable to create employee account."}
            </p>
          )}

          <footer className="flex justify-end gap-3 border-t border-slate-100 pt-5">
            <Button type="button" variant="secondary" disabled={onboard.isPending} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={onboard.isPending}>
              {onboard.isPending ? "Creating account…" : "Create employee"}
            </Button>
          </footer>
        </form>
      </section>
    </div>
  );
}
