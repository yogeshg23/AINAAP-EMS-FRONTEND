"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/atoms/Button";
import {
  DEFAULT_LEAVE_QUOTAS,
  HalfDayPeriod,
  LeaveType,
  type LeaveBalanceItem,
  type LeaveRequest,
  type LeaveRequestInput,
  type SandwichPolicy,
} from "@/lib/types/leave";

const WEEKDAY_INDEX_BY_NAME: Record<string, number> = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

function toDateInputValue(value?: string): string {
  if (!value) return "";
  return value.slice(0, 10);
}

function previewRangeDuration(
  startDate: string,
  endDate: string,
  isHalfDay: boolean,
  sandwichPolicy?: SandwichPolicy,
): { totalDays: number; workingDays: number; internalOffDays: number; onlyOffDays: boolean } {
  if (!startDate) return { totalDays: 0, workingDays: 0, internalOffDays: 0, onlyOffDays: false };
  if (isHalfDay) return { totalDays: 0.5, workingDays: 0.5, internalOffDays: 0, onlyOffDays: false };
  if (!endDate) return { totalDays: 0, workingDays: 0, internalOffDays: 0, onlyOffDays: false };

  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return { totalDays: 0, workingDays: 0, internalOffDays: 0, onlyOffDays: false };
  }

  const workingIndices = new Set(
    (sandwichPolicy?.workingDays ?? ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"])
      .map((day) => WEEKDAY_INDEX_BY_NAME[day])
      .filter((idx): idx is number => idx !== undefined),
  );

  let workingDays = 0;
  let internalOffDays = 0;
  for (let ms = start.getTime(); ms <= end.getTime(); ms += 86_400_000) {
    const dow = new Date(ms).getUTCDay();
    if (workingIndices.has(dow)) workingDays += 1;
    else internalOffDays += 1;
  }

  if (workingDays === 0) {
    return { totalDays: 0, workingDays: 0, internalOffDays, onlyOffDays: true };
  }

  const sandwichEnabled = sandwichPolicy?.enabled ?? true;
  const totalDays = sandwichEnabled ? workingDays + internalOffDays : workingDays;
  return {
    totalDays,
    workingDays,
    internalOffDays: sandwichEnabled ? internalOffDays : 0,
    onlyOffDays: false,
  };
}

export function LeaveRequestForm({
  balances,
  sandwichPolicy,
  editingRequest,
  initialLeaveType,
  isSubmitting,
  errorMessage,
  onSubmit,
  onClose,
}: {
  balances: LeaveBalanceItem[];
  sandwichPolicy?: SandwichPolicy | undefined;
  editingRequest: LeaveRequest | null;
  initialLeaveType: LeaveType;
  isSubmitting: boolean;
  errorMessage: string | null;
  onSubmit: (input: LeaveRequestInput) => void;
  onClose: () => void;
}) {
  const initialHalfDay = Boolean(editingRequest?.isHalfDay);
  const initialStart = toDateInputValue(editingRequest?.startDate);
  const [leaveType, setLeaveType] = useState<LeaveType>(editingRequest?.leaveType ?? initialLeaveType);
  const [isHalfDay, setIsHalfDay] = useState(initialHalfDay);
  const [halfDayPeriod, setHalfDayPeriod] = useState<HalfDayPeriod>(
    editingRequest?.halfDayPeriod ?? HalfDayPeriod.FIRST_HALF,
  );
  const [startDate, setStartDate] = useState(initialStart);
  const [endDate, setEndDate] = useState(
    initialHalfDay ? initialStart : toDateInputValue(editingRequest?.endDate),
  );
  const [reason, setReason] = useState(editingRequest?.reason ?? "");

  const effectiveEndDate = isHalfDay ? startDate : endDate;
  const preview = previewRangeDuration(startDate, effectiveEndDate, isHalfDay, sandwichPolicy);
  const requestedDays = preview.totalDays;

  const activeBalance = balances.find((item) => item.leaveType === leaveType);
  const editingSameTypeDays =
    editingRequest && editingRequest.leaveType === leaveType
      ? (editingRequest.totalDays ?? 1)
      : 0;
  const effectiveAvailableDays = activeBalance
    ? Math.round((activeBalance.availableDays + editingSameTypeDays) * 2) / 2
    : DEFAULT_LEAVE_QUOTAS[leaveType].days;
  const remainingAfterRequest = Math.round((effectiveAvailableDays - requestedDays) * 2) / 2;
  const exceedsBalance = requestedDays > 0 && requestedDays > effectiveAvailableDays;

  function toggleHalfDay() {
    setIsHalfDay((current) => {
      const next = !current;
      if (next && startDate) {
        setEndDate(startDate);
      }
      return next;
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (exceedsBalance || preview.onlyOffDays) return;
    onSubmit({
      leaveType,
      startDate,
      endDate: effectiveEndDate,
      reason,
      isHalfDay,
      halfDayPeriod: isHalfDay ? halfDayPeriod : null,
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
        aria-labelledby="leave-modal-title"
        className="my-auto w-full max-w-2xl rounded-3xl border border-white/70 bg-white p-6 shadow-2xl shadow-slate-950/20 sm:p-8"
      >
        <header className="flex items-start justify-between gap-4">
          <div>
            <span className="text-xs font-semibold tracking-[0.16em] text-emerald-700">
              TIME OFF REQUEST
            </span>
            <h2 id="leave-modal-title" className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
              {editingRequest ? "Edit pending request" : "Request time off"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {editingRequest
                ? "Adjust dates, half-day session, category, or reason prior to review."
                : "Select any leave category (Annual, Sick, Mourning, Paternal, or Unpaid) within your quota."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close leave request form"
            className="grid size-10 place-items-center rounded-full text-xl text-slate-500 transition hover:bg-slate-100"
          >
            ×
          </button>
        </header>

        <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
          <fieldset>
            <legend className="text-sm font-medium text-slate-700">Leave category</legend>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {Object.values(LeaveType).map((type) => {
                const balance = balances.find((item) => item.leaveType === type);
                const label = balance?.label ?? DEFAULT_LEAVE_QUOTAS[type].label;
                const avail = balance
                  ? Math.round(
                      (balance.availableDays + (editingRequest?.leaveType === type ? editingSameTypeDays : 0)) * 2,
                    ) / 2
                  : DEFAULT_LEAVE_QUOTAS[type].days;
                const disabled = balance ? !balance.isActive : false;
                const selected = leaveType === type;

                return (
                  <button
                    key={type}
                    type="button"
                    disabled={disabled}
                    aria-pressed={selected}
                    onClick={() => setLeaveType(type)}
                    className={`flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-45 ${
                      selected
                        ? "border-emerald-600 bg-emerald-50/80 ring-2 ring-emerald-600/15"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <span className={`text-xs font-semibold ${selected ? "text-emerald-900" : "text-slate-800"}`}>
                      {label}
                    </span>
                    <span className={`mt-0.5 text-[11px] ${selected ? "text-emerald-700" : "text-slate-500"}`}>
                      {avail} {avail === 1 ? "day" : "days"} left
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-800">Half-day leave</p>
              <p className="text-xs text-slate-500">
                Request 0.5 day (First half or Second half) — deducted on approval
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isHalfDay}
              aria-label="Toggle half-day leave"
              onClick={toggleHalfDay}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 ${
                isHalfDay ? "bg-emerald-700" : "bg-slate-300"
              }`}
            >
              <span
                className={`inline-block size-4 transform rounded-full bg-white shadow transition-transform ${
                  isHalfDay ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          {isHalfDay ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-2 text-sm font-medium text-slate-700">
                Leave date
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(event) => {
                    setStartDate(event.target.value);
                    setEndDate(event.target.value);
                  }}
                  className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10"
                />
              </label>
              <div className="grid gap-2 text-sm font-medium text-slate-700">
                <span>Half-day session</span>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
                  <button
                    type="button"
                    aria-pressed={halfDayPeriod === HalfDayPeriod.FIRST_HALF}
                    onClick={() => setHalfDayPeriod(HalfDayPeriod.FIRST_HALF)}
                    className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition ${
                      halfDayPeriod === HalfDayPeriod.FIRST_HALF
                        ? "bg-emerald-700 text-white shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    First half
                  </button>
                  <button
                    type="button"
                    aria-pressed={halfDayPeriod === HalfDayPeriod.SECOND_HALF}
                    onClick={() => setHalfDayPeriod(HalfDayPeriod.SECOND_HALF)}
                    className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition ${
                      halfDayPeriod === HalfDayPeriod.SECOND_HALF
                        ? "bg-emerald-700 text-white shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Second half
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-2 text-sm font-medium text-slate-700">
                Start date
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(event) => {
                    const nextStart = event.target.value;
                    setStartDate(nextStart);
                    if (endDate && nextStart && endDate < nextStart) {
                      setEndDate(nextStart);
                    }
                  }}
                  className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10"
                />
              </label>
              <label className="grid gap-2 text-sm font-medium text-slate-700">
                End date
                <input
                  type="date"
                  required
                  min={startDate || undefined}
                  value={endDate}
                  onChange={(event) => setEndDate(event.target.value)}
                  className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10"
                />
              </label>
            </div>
          )}

          {sandwichPolicy?.enabled && !isHalfDay && (
            <p className="rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
              <strong>Sandwich Leave Policy active:</strong> {sandwichPolicy.weeklyOffDay}s spanned inside or bridged between adjacent leave requests are counted toward leave deduction.
              {preview.internalOffDays > 0
                ? ` This range includes ${preview.internalOffDays} sandwiched weekly off ${preview.internalOffDays === 1 ? "day" : "days"}.`
                : ""}
            </p>
          )}

          <label className="grid gap-2 text-sm font-medium text-slate-700">
            Reason
            <textarea
              required
              maxLength={2000}
              rows={3}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10"
              placeholder="Share brief context or handover notes for your reviewer"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 text-xs">
            <span className="text-slate-600">
              Balance impact:{" "}
              <strong className="text-slate-900">{effectiveAvailableDays}d</strong>
              {requestedDays > 0 && (
                <>
                  {" "}→{" "}
                  <strong className={exceedsBalance ? "text-rose-700" : "text-emerald-700"}>
                    {remainingAfterRequest}d
                  </strong>{" "}
                  after approval
                </>
              )}
            </span>
            {requestedDays > 0 && (
              <span
                className={`rounded-full px-2.5 py-1 font-semibold ${
                  exceedsBalance ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800"
                }`}
              >
                {requestedDays} {requestedDays === 1 ? "day" : "days"}
                {preview.internalOffDays > 0 ? ` (incl. ${preview.internalOffDays} sandwich)` : ""}
                {isHalfDay
                  ? ` · ${halfDayPeriod === HalfDayPeriod.FIRST_HALF ? "First half" : "Second half"}`
                  : ""}
              </span>
            )}
          </div>

          {preview.onlyOffDays && (
            <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              Selected dates fall entirely on weekly off days ({sandwichPolicy?.weeklyOffDay ?? "Saturday"}).
            </p>
          )}

          {exceedsBalance && (
            <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              Requested duration ({requestedDays} {requestedDays === 1 ? "day" : "days"}) exceeds your available{" "}
              {activeBalance?.label ?? DEFAULT_LEAVE_QUOTAS[leaveType].label} balance ({effectiveAvailableDays} days).
            </p>
          )}

          {errorMessage && (
            <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {errorMessage}
            </p>
          )}

          <footer className="flex justify-end gap-3 border-t border-slate-100 pt-5">
            <Button type="button" variant="secondary" disabled={isSubmitting} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || exceedsBalance || preview.onlyOffDays}>
              {isSubmitting
                ? editingRequest
                  ? "Saving changes…"
                  : "Submitting…"
                : editingRequest
                  ? "Save changes"
                  : "Submit request"}
            </Button>
          </footer>
        </form>
      </section>
    </div>
  );
}
