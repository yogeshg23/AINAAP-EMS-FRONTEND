"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/atoms/Button";
import { ApiError, hrmsApi } from "@/lib/hrms-api";

function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en", { year: "numeric", month: "short", day: "numeric" }).format(date);
}

function formatTimestamp(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
}

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function AttendanceCorrectionForm({
  initialDate = "",
  embedded = false,
}: {
  initialDate?: string;
  embedded?: boolean;
}) {
  const queryClient = useQueryClient();
  const [date, setDate] = useState(initialDate);
  const [requestedClockIn, setRequestedClockIn] = useState("");
  const [requestedClockOut, setRequestedClockOut] = useState("");
  const [reason, setReason] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [expandedRequest, setExpandedRequest] = useState<string | null>(null);

  const attendance = useQuery({
    queryKey: ["attendance", "mine"],
    queryFn: hrmsApi.attendanceMine,
  });
  const corrections = useQuery({
    queryKey: ["attendance", "corrections", "mine"],
    queryFn: hrmsApi.attendanceCorrectionsMine,
  });

  const refreshCorrections = async () => {
    await queryClient.invalidateQueries({ queryKey: ["attendance"] });
  };

  const submit = useMutation({
    mutationFn: hrmsApi.correctAttendance,
    onSuccess: async () => {
      setSuccessMessage("Attendance correction request submitted.");
      setRequestedClockIn("");
      setRequestedClockOut("");
      setReason("");
      await refreshCorrections();
    },
  });

  const cancel = useMutation({
    mutationFn: hrmsApi.cancelAttendanceCorrection,
    onSuccess: async () => {
      setSuccessMessage("Pending correction request cancelled.");
      await refreshCorrections();
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuccessMessage("");
    submit.mutate({
      date,
      ...(requestedClockIn ? { requestedClockIn } : {}),
      ...(requestedClockOut ? { requestedClockOut } : {}),
      reason,
    });
  }

  const myRecords = attendance.data ?? [];
  const selectedRecord = myRecords.find((record) => record.date === date);
  const maxDate = todayIso();

  return (
    <div>
      {!embedded && (
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-emerald-700">ATTENDANCE SUPPORT</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">Request correction</h1>
          <p className="mt-2 text-sm text-slate-500">
            Submit a correction for missed or inaccurate clock-in and clock-out times.
          </p>
        </div>
      )}

      <div className={`${embedded ? "" : "mt-8"} grid gap-6 lg:grid-cols-[1fr_.95fr]`}>
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Submit correction request</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Works for existing attendance records or missed check-in dates.
              </p>
            </div>
          </div>

          <form className="mt-5 grid gap-4" onSubmit={handleSubmit}>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                Attendance date
                <input
                  type="date"
                  required
                  max={maxDate}
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                  className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm text-slate-800 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10"
                />
              </label>

              {myRecords.length > 0 && (
                <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                  Or pick recent record
                  <select
                    value={myRecords.some((r) => r.date === date) ? date : ""}
                    onChange={(event) => {
                      if (event.target.value) setDate(event.target.value);
                    }}
                    className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10"
                  >
                    <option value="">Recent dates…</option>
                    {myRecords.slice(0, 20).map((record) => (
                      <option key={record.date} value={record.date}>
                        {formatDate(record.date)} ({record.status})
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            {date && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
                <span>
                  Recorded on <strong>{formatDate(date)}</strong>:
                </span>
                {selectedRecord ? (
                  <span className="tabular-nums">
                    In <strong className="text-slate-900">{formatTimestamp(selectedRecord.clockIn)}</strong> · Out{" "}
                    <strong className="text-slate-900">{formatTimestamp(selectedRecord.clockOut)}</strong>
                    {selectedRecord.lateMinutes > 0 ? ` (${selectedRecord.lateMinutes}m late)` : ""}
                  </span>
                ) : (
                  <span className="text-amber-700 font-medium">No attendance record logged</span>
                )}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                Correct clock-in
                <input
                  type="time"
                  value={requestedClockIn}
                  onChange={(event) => setRequestedClockIn(event.target.value)}
                  className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm text-slate-800 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10"
                />
              </label>
              <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                Correct clock-out
                <input
                  type="time"
                  value={requestedClockOut}
                  onChange={(event) => setRequestedClockOut(event.target.value)}
                  className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm text-slate-800 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10"
                />
              </label>
            </div>

            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Reason
              <textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                required
                maxLength={1000}
                rows={3}
                placeholder="Explain why the clock-in or clock-out time needs adjustment"
                className="resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm leading-6 text-slate-800 outline-none placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10"
              />
            </label>

            {successMessage && (
              <p className="rounded-xl bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
                {successMessage}
              </p>
            )}
            {(submit.isError || cancel.isError) && (
              <p role="alert" className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
                {(submit.error || cancel.error) instanceof ApiError
                  ? (submit.error || cancel.error)?.message
                  : "Unable to update the correction request."}
              </p>
            )}

            <Button
              type="submit"
              disabled={submit.isPending || !date || !reason.trim() || (!requestedClockIn && !requestedClockOut)}
              className="w-full sm:w-fit"
            >
              {submit.isPending ? "Submitting…" : "Submit correction"}
            </Button>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <h3 className="text-base font-semibold text-slate-900">My correction requests</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Track review status or cancel pending requests before approval.
          </p>

          {corrections.isLoading ? (
            <p className="mt-5 text-sm text-slate-500">Loading requests…</p>
          ) : corrections.isError ? (
            <p className="mt-5 text-sm text-rose-600">Unable to load correction requests.</p>
          ) : !corrections.data?.length ? (
            <p className="mt-5 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
              No attendance correction requests yet.
            </p>
          ) : (
            <div className="mt-4 max-h-[28rem] space-y-3 overflow-y-auto pr-1">
              {corrections.data.map((correction, index) => {
                const requestId = correction._id ?? `${correction.date}-${index}`;
                const isExpanded = expandedRequest === requestId;
                const statusStyles =
                  correction.status === "approved"
                    ? "bg-emerald-50 text-emerald-700"
                    : correction.status === "rejected"
                      ? "bg-rose-50 text-rose-700"
                      : "bg-amber-50 text-amber-800";

                return (
                  <article key={requestId} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedRequest(isExpanded ? null : requestId)}
                      className="flex w-full items-center justify-between gap-3 p-3.5 text-left transition hover:bg-slate-50/70"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">{formatDate(correction.date)}</p>
                        <p className="mt-0.5 truncate text-xs tabular-nums text-slate-500">
                          {correction.requestedClockIn ? `In ${formatTimestamp(correction.requestedClockIn)}` : ""}
                          {correction.requestedClockIn && correction.requestedClockOut ? " · " : ""}
                          {correction.requestedClockOut ? `Out ${formatTimestamp(correction.requestedClockOut)}` : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${statusStyles}`}>
                          {correction.status}
                        </span>
                        <span className={`text-slate-400 transition-transform ${isExpanded ? "rotate-180" : ""}`} aria-hidden="true">
                          ⌄
                        </span>
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="border-t border-slate-100 px-3.5 py-3.5 text-xs">
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div className="rounded-lg bg-slate-50 px-3 py-2">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              Clock-in change
                            </p>
                            <p className="mt-1 font-medium tabular-nums text-slate-800">
                              {formatTimestamp(correction.originalClockIn)} →{" "}
                              <strong className="text-emerald-700">
                                {formatTimestamp(correction.requestedClockIn)}
                              </strong>
                            </p>
                          </div>
                          <div className="rounded-lg bg-slate-50 px-3 py-2">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              Clock-out change
                            </p>
                            <p className="mt-1 font-medium tabular-nums text-slate-800">
                              {formatTimestamp(correction.originalClockOut)} →{" "}
                              <strong className="text-emerald-700">
                                {formatTimestamp(correction.requestedClockOut)}
                              </strong>
                            </p>
                          </div>
                        </div>

                        <p className="mt-3 text-slate-600">{correction.reason}</p>

                        {correction.reviewNote && (
                          <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-slate-600">
                            <strong className="text-slate-800">Reviewer note:</strong> {correction.reviewNote}
                          </p>
                        )}

                        {correction.status === "pending" && correction._id && (
                          <div className="mt-3 flex justify-end">
                            <Button
                              type="button"
                              variant="secondary"
                              className="min-h-8 px-3 text-xs text-rose-700 hover:bg-rose-50"
                              disabled={cancel.isPending}
                              onClick={() => {
                                if (correction._id) cancel.mutate(correction._id);
                              }}
                            >
                              {cancel.isPending ? "Cancelling…" : "Cancel request"}
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
