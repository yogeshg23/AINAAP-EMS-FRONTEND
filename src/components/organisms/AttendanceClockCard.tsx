"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/atoms/Button";
import { ApiError, hrmsApi } from "@/lib/hrms-api";

function formatTime(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function AttendanceClockCard() {
  const queryClient = useQueryClient();
  const [currentTime, setCurrentTime] = useState(() => new Date());

  useEffect(() => {
    const interval = window.setInterval(() => setCurrentTime(new Date()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const attendance = useQuery({
    queryKey: ["attendance", "today"],
    queryFn: hrmsApi.attendanceToday,
  });

  const clockIn = useMutation({
    mutationFn: hrmsApi.clockIn,
    onSuccess: async (record) => {
      queryClient.setQueryData(["attendance", "today"], record);
      await queryClient.invalidateQueries({ queryKey: ["attendance"] });
    },
  });

  const clockOut = useMutation({
    mutationFn: hrmsApi.clockOut,
    onSuccess: async (record) => {
      queryClient.setQueryData(["attendance", "today"], record);
      await queryClient.invalidateQueries({ queryKey: ["attendance"] });
    },
  });

  const startBreak = useMutation({
    mutationFn: hrmsApi.startBreak,
    onSuccess: async (record) => {
      queryClient.setQueryData(["attendance", "today"], record);
      await queryClient.invalidateQueries({ queryKey: ["attendance"] });
    },
  });

  const endBreak = useMutation({
    mutationFn: hrmsApi.endBreak,
    onSuccess: async (record) => {
      queryClient.setQueryData(["attendance", "today"], record);
      await queryClient.invalidateQueries({ queryKey: ["attendance"] });
    },
  });

  const record = attendance.data;
  const isClockedIn = Boolean(record?.clockIn);
  const isClockedOut = Boolean(record?.clockOut);
  const lastBreak = record?.breaks[record.breaks.length - 1];
  const isOnBreak = Boolean(lastBreak && !lastBreak.endTime);
  const isPending = clockIn.isPending || clockOut.isPending || startBreak.isPending || endBreak.isPending;
  const clockInEnabled = !attendance.isLoading && !isClockedIn && !isClockedOut;
  const clockOutEnabled = isClockedIn && !isClockedOut && !isOnBreak;
  const error = clockIn.error || clockOut.error || startBreak.error || endBreak.error;

  const currentTimeText = new Intl.DateTimeFormat("en", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  }).format(currentTime);

  return (
    <article className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm shadow-slate-200/40 sm:p-7">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-emerald-700">TODAY’S ATTENDANCE</p>
          <h2 className="mt-2 text-lg font-semibold text-slate-900">
            {isClockedOut ? "Your workday is complete" : isOnBreak ? "You’re currently on break" : isClockedIn ? "You’re currently clocked in" : "Ready to start your day?"}
          </h2>
          <p className="mt-1 font-mono text-3xl font-semibold tracking-tight text-slate-900" aria-live="polite">{currentTimeText}</p>
        </div>
        <span className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${isClockedOut ? "bg-slate-100 text-slate-600" : isClockedIn ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
          <span className={`size-1.5 rounded-full ${isClockedOut ? "bg-slate-400" : isClockedIn ? "bg-emerald-500" : "bg-slate-400"}`} />
          {isClockedOut ? "Clocked out" : isOnBreak ? "On break" : isClockedIn ? "Working" : "Not clocked in"}
        </span>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl bg-[#f5f8f6] p-4">
        <div>
          <p className="text-xs text-slate-400">Clock in</p>
          <p className="mt-1 text-lg font-semibold text-slate-900">{formatTime(record?.clockIn ?? null)}</p>
        </div>
        <div className="border-l border-slate-200 pl-4">
          <p className="text-xs text-slate-400">Clock out</p>
          <p className="mt-1 text-lg font-semibold text-slate-900">{formatTime(record?.clockOut ?? null)}</p>
        </div>
      </div>

      {attendance.isError && (
        <p className="mt-4 text-sm text-red-600">Unable to load today’s attendance.</p>
      )}
      {error && (
        <p className="mt-4 text-sm text-red-600">
          {error instanceof ApiError ? error.message : "Unable to update attendance."}
        </p>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button
          type="button"
          onClick={() => clockIn.mutate()}
          disabled={!clockInEnabled || isPending}
          className="w-full"
        >
          {clockIn.isPending ? "Clocking in…" : "Clock in"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => clockOut.mutate()}
          disabled={!clockOutEnabled || isPending}
          className="w-full"
        >
          {clockOut.isPending ? "Clocking out…" : "Clock out"}
        </Button>
      </div>
      {isClockedIn && !isClockedOut && (
        <div className="mt-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => (isOnBreak ? endBreak.mutate() : startBreak.mutate())}
            disabled={isPending}
            className="w-full"
          >
            {startBreak.isPending || endBreak.isPending ? "Updating break…" : isOnBreak ? "End break" : "Start break"}
          </Button>
        </div>
      )}
    </article>
  );
}
