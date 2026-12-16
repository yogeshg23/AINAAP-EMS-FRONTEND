"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/atoms/Button";
import { ApiError, hrmsApi } from "@/lib/hrms-api";
import { Weekday, type ShiftConfiguration, type ShiftConfigurationInput } from "@/lib/types/shift";

const weekdays: { value: Weekday; label: string; short: string }[] = [
  { value: Weekday.MONDAY, label: "Monday", short: "Mon" },
  { value: Weekday.TUESDAY, label: "Tuesday", short: "Tue" },
  { value: Weekday.WEDNESDAY, label: "Wednesday", short: "Wed" },
  { value: Weekday.THURSDAY, label: "Thursday", short: "Thu" },
  { value: Weekday.FRIDAY, label: "Friday", short: "Fri" },
  { value: Weekday.SATURDAY, label: "Saturday", short: "Sat" },
  { value: Weekday.SUNDAY, label: "Sunday", short: "Sun" },
];

const initialForm: ShiftConfigurationInput = {
  name: "",
  clockIn: "09:00",
  clockOut: "18:00",
  breakStart: "13:00",
  breakDurationMinutes: 60,
  graceMinutes: 10,
  halfDayAfterLateDays: 3,
  workingDays: [Weekday.MONDAY, Weekday.TUESDAY, Weekday.WEDNESDAY, Weekday.THURSDAY, Weekday.FRIDAY],
  isDefault: false,
  isActive: true,
};

function formatClock(value: string): string {
  const [hours, minutes] = value.split(":");
  if (hours === undefined || minutes === undefined) return value;
  const hour = Number(hours);
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return value;
  const suffix = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12}:${minutes} ${suffix}`;
}

function formatDays(days: Weekday[]): string {
  return weekdays.filter((day) => days.includes(day.value)).map((day) => day.short).join(" · ");
}

export function ShiftManagement() {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ShiftConfigurationInput>(initialForm);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const shifts = useQuery({ queryKey: ["shifts"], queryFn: hrmsApi.shifts });

  const refreshShifts = async () => queryClient.invalidateQueries({ queryKey: ["shifts"] });
  const saveShift = useMutation({
    mutationFn: (input: ShiftConfigurationInput) => editingId
      ? hrmsApi.updateShift(editingId, input)
      : hrmsApi.createShift(input),
    onSuccess: async () => {
      await refreshShifts();
      closeForm();
    },
  });
  const deleteShift = useMutation({
    mutationFn: hrmsApi.deleteShift,
    onSuccess: refreshShifts,
  });

  function closeForm() {
    setIsFormOpen(false);
    setEditingId(null);
    setForm(initialForm);
    saveShift.reset();
  }

  function startCreate() {
    setForm(initialForm);
    setEditingId(null);
    saveShift.reset();
    setIsFormOpen(true);
  }

  function startEdit(shift: ShiftConfiguration) {
    setEditingId(shift.id);
    setForm({
      name: shift.name,
      clockIn: shift.clockIn,
      clockOut: shift.clockOut,
      breakStart: shift.breakStart,
      breakDurationMinutes: shift.breakDurationMinutes,
      graceMinutes: shift.graceMinutes,
      halfDayAfterLateDays: shift.halfDayAfterLateDays,
      workingDays: shift.workingDays,
      isDefault: shift.isDefault,
      isActive: shift.isActive,
    });
    saveShift.reset();
    setIsFormOpen(true);
  }

  function toggleWorkingDay(day: Weekday) {
    setForm((current) => ({
      ...current,
      workingDays: current.workingDays.includes(day)
        ? current.workingDays.filter((value) => value !== day)
        : [...current.workingDays, day],
    }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.name.trim() || form.workingDays.length === 0) return;
    saveShift.mutate({
      ...form,
      name: form.name.trim(),
      clockIn: form.clockIn.trim().slice(0, 5),
      clockOut: form.clockOut.trim().slice(0, 5),
      breakStart: form.breakStart.trim().slice(0, 5),
    });
  }

  const error = shifts.error || saveShift.error || deleteShift.error;

  return (
    <div className="mx-auto w-full max-w-7xl px-5 py-9 sm:px-8 lg:px-10 lg:py-12">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-emerald-700">WORK SCHEDULES</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">Shift configuration</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Set working hours, break timing, grace periods, and workdays for your team.</p>
        </div>
        <Button type="button" onClick={startCreate}>＋ Create shift</Button>
      </div>

      <section className="mt-7 grid gap-4 sm:grid-cols-3" aria-label="Shift summary">
        <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm"><p className="text-xs font-medium text-slate-500">Shift templates</p><p className="mt-2 text-2xl font-semibold text-slate-900">{shifts.data?.length ?? "—"}</p></article>
        <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm"><p className="text-xs font-medium text-slate-500">Active shifts</p><p className="mt-2 text-2xl font-semibold text-emerald-700">{shifts.data?.filter((shift) => shift.isActive).length ?? "—"}</p></article>
        <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm"><p className="text-xs font-medium text-slate-500">Default schedule</p><p className="mt-2 truncate text-lg font-semibold text-slate-900">{shifts.data?.find((shift) => shift.isDefault)?.name ?? "Not set"}</p></article>
      </section>

      {error && <p role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error instanceof ApiError ? error.message : "Unable to complete the shift configuration request."}</p>}

      <section className="mt-7 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm" aria-labelledby="shift-list-title">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div><h2 id="shift-list-title" className="font-semibold text-slate-900">Shift templates</h2><p className="mt-1 text-xs text-slate-500">Manage schedules available to your workspace.</p></div>
          {shifts.isFetching && <span className="text-xs text-slate-400">Refreshing…</span>}
        </div>
        {shifts.isLoading ? (
          <div className="grid min-h-52 place-items-center text-sm text-slate-500">Loading shift configurations…</div>
        ) : shifts.isError ? (
          <div className="grid min-h-52 place-items-center px-6 text-center"><div><p className="text-sm font-semibold text-slate-800">Unable to load shifts</p><p className="mt-1 text-xs text-slate-500">Check that the shift API is available, then try again.</p></div></div>
        ) : !shifts.data?.length ? (
          <div className="grid min-h-52 place-items-center px-6 text-center"><div><p className="text-sm font-semibold text-slate-800">No shifts configured yet</p><p className="mt-1 text-xs text-slate-500">Create a shift template to define your team’s standard work schedule.</p><Button type="button" className="mt-4" onClick={startCreate}>Create your first shift</Button></div></div>
        ) : (
          <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6 xl:grid-cols-3">
            {shifts.data.map((shift) => (
              <article key={shift.id} className={`rounded-2xl border p-5 transition ${shift.isActive ? "border-slate-200 bg-white" : "border-slate-100 bg-slate-50/70 opacity-75"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate font-semibold text-slate-900">{shift.name}</h3>{shift.isDefault && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">Default</span>}</div><p className="mt-1 text-xs text-slate-500">{shift.isActive ? "Active" : "Inactive"} · {formatDays(shift.workingDays) || "No workdays"}</p></div>
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-lg text-emerald-700" aria-hidden="true">◷</span>
                </div>
                <div className="mt-5 flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-3"><div className="flex-1"><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Work hours</p><p className="mt-1 text-sm font-semibold text-slate-800">{formatClock(shift.clockIn)} – {formatClock(shift.clockOut)}</p></div><span className="text-slate-300" aria-hidden="true">→</span></div>
                <div className="mt-4 grid grid-cols-2 gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Break</p><p className="mt-1 text-xs font-medium text-slate-700">{formatClock(shift.breakStart)} · {shift.breakDurationMinutes} min</p></div><div><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Grace period</p><p className="mt-1 text-xs font-medium text-slate-700">{shift.graceMinutes} min</p></div></div>
                <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-4"><Button type="button" variant="secondary" className="min-h-9 px-3 text-xs" onClick={() => startEdit(shift)}>Edit</Button><Button type="button" variant="secondary" className="min-h-9 px-3 text-xs text-rose-700 hover:bg-rose-50" disabled={deleteShift.isPending} onClick={() => { if (window.confirm(`Delete the “${shift.name}” shift?`)) deleteShift.mutate(shift.id); }}>Delete</Button></div>
              </article>
            ))}
          </div>
        )}
      </section>

      {isFormOpen && (
        <div className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-slate-950/45 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) closeForm(); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="shift-form-title" className="my-auto w-full max-w-2xl rounded-3xl border border-white/70 bg-white p-6 shadow-2xl shadow-slate-950/20 sm:p-8">
            <header className="flex items-start justify-between gap-4"><div><span className="text-xs font-semibold tracking-[0.16em] text-emerald-700">SCHEDULE SETTINGS</span><h2 id="shift-form-title" className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">{editingId ? "Edit shift" : "Create a shift"}</h2><p className="mt-1 text-sm text-slate-500">Configure the schedule and attendance rules.</p></div><button type="button" onClick={closeForm} aria-label="Close shift form" className="grid size-10 place-items-center rounded-full text-xl text-slate-500 transition hover:bg-slate-100">×</button></header>
            <form className="mt-6 space-y-5" onSubmit={submit}>
              <label className="grid gap-2 text-sm font-medium text-slate-700">Shift name<input required maxLength={80} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} placeholder="e.g. Standard office hours" className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10" /></label>
              <fieldset><legend className="text-sm font-medium text-slate-700">Working days</legend><div className="mt-2 flex flex-wrap gap-2">{weekdays.map((day) => { const selected = form.workingDays.includes(day.value); return <button key={day.value} type="button" aria-pressed={selected} onClick={() => toggleWorkingDay(day.value)} className={`min-h-9 rounded-lg border px-3 text-xs font-semibold transition ${selected ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-slate-200 text-slate-500 hover:bg-slate-50"}`}>{day.short}</button>; })}</div>{form.workingDays.length === 0 && <p className="mt-2 text-xs text-rose-600">Select at least one working day.</p>}</fieldset>
              <div className="grid gap-4 sm:grid-cols-3"><label className="grid gap-2 text-sm font-medium text-slate-700">Clock in<input type="time" required value={form.clockIn} onChange={(event) => setForm((current) => ({ ...current, clockIn: event.target.value }))} className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm" /></label><label className="grid gap-2 text-sm font-medium text-slate-700">Clock out<input type="time" required value={form.clockOut} onChange={(event) => setForm((current) => ({ ...current, clockOut: event.target.value }))} className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm" /></label><label className="grid gap-2 text-sm font-medium text-slate-700">Break starts<input type="time" required value={form.breakStart} onChange={(event) => setForm((current) => ({ ...current, breakStart: event.target.value }))} className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm" /></label></div>
              <div className="grid gap-4 sm:grid-cols-3"><label className="grid gap-2 text-sm font-medium text-slate-700">Break length (minutes)<input type="number" min={0} max={480} required value={form.breakDurationMinutes} onChange={(event) => setForm((current) => ({ ...current, breakDurationMinutes: Number(event.target.value) }))} className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm" /></label><label className="grid gap-2 text-sm font-medium text-slate-700">Grace period (minutes)<input type="number" min={0} max={240} required value={form.graceMinutes} onChange={(event) => setForm((current) => ({ ...current, graceMinutes: Number(event.target.value) }))} className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm" /></label><label className="grid gap-2 text-sm font-medium text-slate-700">Late days before half-day<input type="number" min={1} max={31} required value={form.halfDayAfterLateDays} onChange={(event) => setForm((current) => ({ ...current, halfDayAfterLateDays: Number(event.target.value) }))} className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm" /></label></div>
              <div className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2"><label className="flex items-center gap-3 text-sm text-slate-700"><input type="checkbox" checked={form.isDefault} onChange={(event) => setForm((current) => ({ ...current, isDefault: event.target.checked }))} className="size-4 accent-emerald-700" /><span><span className="block font-medium">Default shift</span><span className="text-xs text-slate-500">Use as the workspace’s standard schedule.</span></span></label><label className="flex items-center gap-3 text-sm text-slate-700"><input type="checkbox" checked={form.isActive} onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))} className="size-4 accent-emerald-700" /><span><span className="block font-medium">Active</span><span className="text-xs text-slate-500">Available for employee scheduling.</span></span></label></div>
              {saveShift.isError && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{saveShift.error instanceof ApiError ? saveShift.error.message : "Unable to save this shift."}</p>}
              <footer className="flex justify-end gap-3 border-t border-slate-100 pt-5"><Button type="button" variant="secondary" onClick={closeForm}>Cancel</Button><Button type="submit" disabled={saveShift.isPending || form.workingDays.length === 0}>{saveShift.isPending ? "Saving…" : editingId ? "Save changes" : "Create shift"}</Button></footer>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
