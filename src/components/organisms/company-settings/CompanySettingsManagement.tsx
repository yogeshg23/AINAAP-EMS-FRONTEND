"use client";

import { useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Brand } from "@/components/atoms/Brand";
import { Button } from "@/components/atoms/Button";

const MAX_LOGO_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_LOGO_TYPES = ["image/jpeg", "image/png", "image/webp"];
import { ApiError, hrmsApi } from "@/lib/hrms-api";
import { Permission, hasPermission } from "@/lib/permissions";
import type { CompanySettings, UpdateCompanySettingsInput } from "@/lib/types/company-settings";
import type { Employee } from "@/lib/types/employee";
import { Weekday } from "@/lib/types/shift";
import { RemoteConfigPanel } from "./RemoteConfigPanel";

const WEEKDAYS: Array<{ value: Weekday; short: string }> = [
  { value: Weekday.SUNDAY, short: "Sun" },
  { value: Weekday.MONDAY, short: "Mon" },
  { value: Weekday.TUESDAY, short: "Tue" },
  { value: Weekday.WEDNESDAY, short: "Wed" },
  { value: Weekday.THURSDAY, short: "Thu" },
  { value: Weekday.FRIDAY, short: "Fri" },
  { value: Weekday.SATURDAY, short: "Sat" },
];

const COMMON_TIMEZONES = [
  "Asia/Kathmandu",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Los_Angeles",
  "Australia/Sydney",
  "UTC",
];

const MONTHS = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

function formatLiveTime(timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      weekday: "short",
    }).format(new Date());
  } catch {
    return "Invalid timezone";
  }
}

function CompanySettingsForm({
  initialSettings,
  canEdit,
  isSaving,
  isUploadingLogo,
  isRemovingLogo,
  logoError,
  logoSuccess,
  saveError,
  saveSuccess,
  onSave,
  onUploadLogo,
  onRemoveLogo,
}: {
  initialSettings: CompanySettings;
  canEdit: boolean;
  isSaving: boolean;
  isUploadingLogo: boolean;
  isRemovingLogo: boolean;
  logoError: string | null;
  logoSuccess: string | null;
  saveError: string | null;
  saveSuccess: boolean;
  onSave: (input: UpdateCompanySettingsInput) => void;
  onUploadLogo: (file: File) => void;
  onRemoveLogo: () => void;
}) {
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [logoValidationError, setLogoValidationError] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState(initialSettings.companyName);
  const [tagline, setTagline] = useState(initialSettings.tagline);
  const [contactEmail, setContactEmail] = useState(initialSettings.contactEmail ?? "");
  const [website, setWebsite] = useState(initialSettings.website ?? "");
  const [address, setAddress] = useState(initialSettings.address ?? "");
  const [workingDays, setWorkingDays] = useState<Weekday[]>(initialSettings.workingDays);
  const [weeklyOffDay, setWeeklyOffDay] = useState<Weekday>(initialSettings.weeklyOffDay);
  const [timezone, setTimezone] = useState(initialSettings.timezone);
  const [defaultClockInTime, setDefaultClockInTime] = useState(initialSettings.defaultClockInTime);
  const [defaultClockOutTime, setDefaultClockOutTime] = useState(initialSettings.defaultClockOutTime);
  const [breakStartTime, setBreakStartTime] = useState(initialSettings.breakStartTime);
  const [breakDurationMinutes, setBreakDurationMinutes] = useState(
    String(initialSettings.breakDurationMinutes),
  );
  const [gracePeriodMinutes, setGracePeriodMinutes] = useState(
    String(initialSettings.gracePeriodMinutes),
  );
  const [halfDayAfterLateDays, setHalfDayAfterLateDays] = useState(
    String(initialSettings.halfDayAfterLateDays),
  );
  const [leaveYearResetMonth, setLeaveYearResetMonth] = useState(
    initialSettings.leaveYearResetMonth,
  );
  const [leaveYearResetDay, setLeaveYearResetDay] = useState(String(initialSettings.leaveYearResetDay));
  const [allowHalfDayLeave, setAllowHalfDayLeave] = useState(initialSettings.allowHalfDayLeave);
  const [requireLeaveReason, setRequireLeaveReason] = useState(initialSettings.requireLeaveReason);
  const [sandwichLeaveEnabled, setSandwichLeaveEnabled] = useState(
    initialSettings.sandwichLeaveEnabled ?? true,
  );

  function toggleWorkingDay(day: Weekday) {
    if (!canEdit) return;
    setWorkingDays((current) =>
      current.includes(day) ? current.filter((d) => d !== day) : [...current, day],
    );
  }

  function handleLogoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.item(0) ?? null;
    setLogoValidationError(null);
    if (!file) return;
    if (!ALLOWED_LOGO_TYPES.includes(file.type)) {
      setLogoValidationError("Choose a JPG, PNG, or WebP logo image.");
      event.currentTarget.value = "";
      return;
    }
    if (file.size > MAX_LOGO_SIZE_BYTES) {
      setLogoValidationError("Company logo must be 5 MB or smaller.");
      event.currentTarget.value = "";
      return;
    }
    onUploadLogo(file);
    event.currentTarget.value = "";
  }

  function handleReset() {
    setCompanyName(initialSettings.companyName);
    setTagline(initialSettings.tagline);
    setContactEmail(initialSettings.contactEmail ?? "");
    setWebsite(initialSettings.website ?? "");
    setAddress(initialSettings.address ?? "");
    setWorkingDays(initialSettings.workingDays);
    setWeeklyOffDay(initialSettings.weeklyOffDay);
    setTimezone(initialSettings.timezone);
    setDefaultClockInTime(initialSettings.defaultClockInTime);
    setDefaultClockOutTime(initialSettings.defaultClockOutTime);
    setBreakStartTime(initialSettings.breakStartTime);
    setBreakDurationMinutes(String(initialSettings.breakDurationMinutes));
    setGracePeriodMinutes(String(initialSettings.gracePeriodMinutes));
    setHalfDayAfterLateDays(String(initialSettings.halfDayAfterLateDays));
    setLeaveYearResetMonth(initialSettings.leaveYearResetMonth);
    setLeaveYearResetDay(String(initialSettings.leaveYearResetDay));
    setAllowHalfDayLeave(initialSettings.allowHalfDayLeave);
    setRequireLeaveReason(initialSettings.requireLeaveReason);
    setSandwichLeaveEnabled(initialSettings.sandwichLeaveEnabled ?? true);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit || workingDays.length === 0) return;

    onSave({
      companyName: companyName.trim(),
      tagline: tagline.trim(),
      contactEmail: contactEmail.trim() || null,
      website: website.trim() || null,
      address: address.trim() || null,
      workingDays,
      weeklyOffDay,
      timezone: timezone.trim(),
      defaultClockInTime,
      defaultClockOutTime,
      breakStartTime,
      breakDurationMinutes: Number(breakDurationMinutes),
      gracePeriodMinutes: Number(gracePeriodMinutes),
      halfDayAfterLateDays: Number(halfDayAfterLateDays),
      leaveYearResetMonth,
      leaveYearResetDay: Number(leaveYearResetDay),
      allowHalfDayLeave,
      requireLeaveReason,
      sandwichLeaveEnabled,
    });
  }

  return (
    <div className="mt-7 space-y-6">
      <div className="rounded-3xl bg-[#102c28] p-6 text-white shadow-sm sm:p-7">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4">
            <Brand inverse size="lg" logoUrl={initialSettings.logoUrl ?? null} />
            <div className="hidden h-11 w-px bg-white/15 sm:block" />
            <div>
              <span className="text-[11px] font-semibold tracking-[0.16em] text-emerald-300">
                WORKSPACE OVERVIEW
              </span>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
                {companyName || "Workspace"}
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                {tagline || "People workspace"} · {timezone} ({formatLiveTime(timezone)})
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-white/10 px-4 py-3">
              <p className="text-[11px] text-emerald-200">Workweek</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">{workingDays.length} days</p>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-3">
              <p className="text-[11px] text-emerald-200">Weekly off</p>
              <p className="mt-1 text-lg font-semibold">{weeklyOffDay.slice(0, 3)}</p>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-3">
              <p className="text-[11px] text-emerald-200">Default hours</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">
                {defaultClockInTime}–{defaultClockOutTime}
              </p>
            </div>
          </div>
        </div>
      </div>

      {!canEdit && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
          View-only access. Only the workspace owner can modify company-wide configuration.
        </p>
      )}

      {saveSuccess && (
        <p
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
        >
          Company settings saved.
        </p>
      )}

      {saveError && (
        <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {saveError}
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <h3 className="text-base font-semibold text-slate-900">Organization profile</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Workspace identity, company logo, and contact details visible across administrative tools.
          </p>

          <div className="mt-5 flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-[#f5f8f6] p-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <Brand size="lg" showSubtext={!initialSettings.logoUrl} logoUrl={initialSettings.logoUrl ?? null} />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {initialSettings.logoUrl ? "Custom workspace logo active" : "Default 5-pillar Ainaap emblem"}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  JPG, PNG, or WebP · up to 5 MB · Removing restores the 5-pillar emblem.
                </p>
              </div>
            </div>
            {canEdit && (
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white transition hover:bg-emerald-800">
                  {isUploadingLogo
                    ? "Uploading…"
                    : initialSettings.logoUrl
                      ? "Replace logo"
                      : "Add logo"}
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={isUploadingLogo || isRemovingLogo}
                    onChange={handleLogoChange}
                    className="sr-only"
                  />
                </label>
                {initialSettings.logoUrl && (
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-10 px-3.5 text-xs text-rose-700 hover:border-rose-200 hover:bg-rose-50"
                    disabled={isUploadingLogo || isRemovingLogo}
                    onClick={onRemoveLogo}
                  >
                    {isRemovingLogo ? "Removing…" : "Remove logo"}
                  </Button>
                )}
              </div>
            )}
          </div>

          {(logoValidationError || logoError) && (
            <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
              {logoValidationError || logoError}
            </p>
          )}
          {logoSuccess && !logoValidationError && !logoError && (
            <p role="status" className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
              {logoSuccess}
            </p>
          )}

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Company name
              <input
                type="text"
                required
                maxLength={120}
                disabled={!canEdit}
                value={companyName}
                onChange={(event) => setCompanyName(event.target.value)}
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Workspace tagline
              <input
                type="text"
                required
                maxLength={160}
                disabled={!canEdit}
                value={tagline}
                onChange={(event) => setTagline(event.target.value)}
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              HR contact email
              <input
                type="email"
                maxLength={160}
                disabled={!canEdit}
                value={contactEmail}
                onChange={(event) => setContactEmail(event.target.value)}
                placeholder="people@company.com"
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Website
              <input
                type="text"
                maxLength={200}
                disabled={!canEdit}
                value={website}
                onChange={(event) => setWebsite(event.target.value)}
                placeholder="https://ainaap.com"
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700 sm:col-span-2">
              Office address
              <input
                type="text"
                maxLength={300}
                disabled={!canEdit}
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder="Street, city, country"
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50"
              />
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <h3 className="text-base font-semibold text-slate-900">Workweek & localization</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Define official working days, weekly off day, and workspace timezone.
          </p>

          <div className="mt-5 space-y-5">
            <fieldset>
              <legend className="text-sm font-medium text-slate-700">Working days</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {WEEKDAYS.map((day) => {
                  const selected = workingDays.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      disabled={!canEdit}
                      aria-pressed={selected}
                      onClick={() => toggleWorkingDay(day.value)}
                      className={`min-h-10 rounded-xl border px-3.5 text-xs font-semibold transition disabled:cursor-not-allowed ${
                        selected
                          ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                          : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                      }`}
                    >
                      {day.short}
                    </button>
                  );
                })}
              </div>
              {workingDays.length === 0 && (
                <p className="mt-2 text-xs text-rose-600">Select at least one working day.</p>
              )}
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                Weekly off day
                <select
                  disabled={!canEdit}
                  value={weeklyOffDay}
                  onChange={(event) => setWeeklyOffDay(event.target.value as Weekday)}
                  className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm disabled:bg-slate-50"
                >
                  {WEEKDAYS.map((day) => (
                    <option key={day.value} value={day.value}>
                      {day.value}
                    </option>
                  ))}
                </select>
              </label>

              <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                Workspace timezone (IANA)
                <input
                  type="text"
                  list="iana-timezones"
                  required
                  disabled={!canEdit}
                  value={timezone}
                  onChange={(event) => setTimezone(event.target.value)}
                  className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50"
                />
                <datalist id="iana-timezones">
                  {COMMON_TIMEZONES.map((tz) => (
                    <option key={tz} value={tz} />
                  ))}
                </datalist>
              </label>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <h3 className="text-base font-semibold text-slate-900">Attendance & punctuality defaults</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Default daily schedule, break timing, late grace allowance, and half-day threshold.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Default clock-in
              <input
                type="time"
                required
                disabled={!canEdit}
                value={defaultClockInTime}
                onChange={(event) => setDefaultClockInTime(event.target.value)}
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Default clock-out
              <input
                type="time"
                required
                disabled={!canEdit}
                value={defaultClockOutTime}
                onChange={(event) => setDefaultClockOutTime(event.target.value)}
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Break start time
              <input
                type="time"
                required
                disabled={!canEdit}
                value={breakStartTime}
                onChange={(event) => setBreakStartTime(event.target.value)}
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Break duration (minutes)
              <input
                type="number"
                min={0}
                max={480}
                required
                disabled={!canEdit}
                value={breakDurationMinutes}
                onChange={(event) => setBreakDurationMinutes(event.target.value)}
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Grace period (minutes)
              <input
                type="number"
                min={0}
                max={240}
                required
                disabled={!canEdit}
                value={gracePeriodMinutes}
                onChange={(event) => setGracePeriodMinutes(event.target.value)}
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Late days before half-day
              <input
                type="number"
                min={1}
                max={31}
                required
                disabled={!canEdit}
                value={halfDayAfterLateDays}
                onChange={(event) => setHalfDayAfterLateDays(event.target.value)}
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50"
              />
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <h3 className="text-base font-semibold text-slate-900">Leave cycle & request rules</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Annual balance restoration cycle and employee request behavior. Per-category quotas (18d Annual, 12d Sick, 13d Mourning, 15d Paternal) are managed in Leave management.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Annual balance reset month
              <select
                disabled={!canEdit}
                value={leaveYearResetMonth}
                onChange={(event) => setLeaveYearResetMonth(Number(event.target.value))}
                className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm disabled:bg-slate-50"
              >
                {MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Reset day of month
              <input
                type="number"
                min={1}
                max={31}
                required
                disabled={!canEdit}
                value={leaveYearResetDay}
                onChange={(event) => setLeaveYearResetDay(event.target.value)}
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50"
              />
            </label>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <label className="flex items-center gap-3 rounded-xl bg-slate-50 p-3.5 text-sm text-slate-700">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={allowHalfDayLeave}
                onChange={(event) => setAllowHalfDayLeave(event.target.checked)}
                className="size-4 accent-emerald-700"
              />
              <span>
                <span className="block font-medium">Allow half-day leave</span>
                <span className="text-xs text-slate-500">
                  Enable First half / Second half (0.5d) leave requests.
                </span>
              </span>
            </label>
            <label className="flex items-center gap-3 rounded-xl bg-slate-50 p-3.5 text-sm text-slate-700">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={requireLeaveReason}
                onChange={(event) => setRequireLeaveReason(event.target.checked)}
                className="size-4 accent-emerald-700"
              />
              <span>
                <span className="block font-medium">Require leave reason</span>
                <span className="text-xs text-slate-500">
                  Employees must provide context when submitting leave.
                </span>
              </span>
            </label>
            <label className="flex items-center gap-3 rounded-xl bg-slate-50 p-3.5 text-sm text-slate-700">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={sandwichLeaveEnabled}
                onChange={(event) => setSandwichLeaveEnabled(event.target.checked)}
                className="size-4 accent-emerald-700"
              />
              <span>
                <span className="block font-medium">Sandwich leave policy</span>
                <span className="text-xs text-slate-500">
                  Count {weeklyOffDay} when sandwiched within or between leave days.
                </span>
              </span>
            </label>
          </div>
        </section>

        {canEdit && (
          <div className="flex flex-wrap justify-end gap-3">
            <Button type="button" variant="secondary" disabled={isSaving} onClick={handleReset}>
              Reset changes
            </Button>
            <Button type="submit" disabled={isSaving || workingDays.length === 0}>
              {isSaving ? "Saving settings…" : "Save company settings"}
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}

export function CompanySettingsManagement({ employee }: { employee: Employee }) {
  const queryClient = useQueryClient();
  const canEdit =
    hasPermission(employee.roles, Permission.COMPANY_SETTINGS_MANAGE) &&
    !employee.impersonatedBy;

  const [logoStatusMessage, setLogoStatusMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"settings" | "remote-config">("settings");

  const settingsQuery = useQuery({
    queryKey: ["company-settings"],
    queryFn: hrmsApi.companySettings,
  });

  const updateSettings = useMutation({
    mutationFn: hrmsApi.updateCompanySettings,
    onSuccess: async (updated) => {
      queryClient.setQueryData(["company-settings"], updated);
      await queryClient.invalidateQueries({ queryKey: ["company-settings"] });
      await queryClient.invalidateQueries({ queryKey: ["company-brand"] });
    },
  });

  const uploadLogo = useMutation({
    mutationFn: (file: File) => hrmsApi.uploadCompanyLogo(file),
    onSuccess: async (updated) => {
      setLogoStatusMessage("Company logo uploaded.");
      queryClient.setQueryData(["company-settings"], updated);
      await queryClient.invalidateQueries({ queryKey: ["company-settings"] });
      await queryClient.invalidateQueries({ queryKey: ["company-brand"] });
    },
    onError: () => setLogoStatusMessage(null),
  });

  const removeLogo = useMutation({
    mutationFn: () => hrmsApi.removeCompanyLogo(),
    onSuccess: async (updated) => {
      setLogoStatusMessage("Custom logo removed. Default 5-pillar emblem restored.");
      queryClient.setQueryData(["company-settings"], updated);
      await queryClient.invalidateQueries({ queryKey: ["company-settings"] });
      await queryClient.invalidateQueries({ queryKey: ["company-brand"] });
    },
    onError: () => setLogoStatusMessage(null),
  });

  return (
    <div className="mx-auto w-full max-w-7xl px-5 py-9 sm:px-8 lg:px-10 lg:py-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-emerald-700">
            WORKSPACE CONFIGURATION
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
            Company settings
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-500">
            Configure organization profile, official workweek, timezone, attendance schedule defaults, and live remote config flags.
          </p>
        </div>

        <div className="inline-flex w-fit rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setActiveTab("settings")}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === "settings"
                ? "bg-emerald-700 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-950"
            }`}
          >
            Organization &amp; policies
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("remote-config")}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === "remote-config"
                ? "bg-emerald-700 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-950"
            }`}
          >
            Remote Config
          </button>
        </div>
      </div>

      {activeTab === "remote-config" ? (
        <RemoteConfigPanel canEdit={canEdit} />
      ) : settingsQuery.isLoading ? (
        <div className="mt-7 grid min-h-56 place-items-center rounded-2xl border border-slate-200/80 bg-white text-sm text-slate-500">
          Loading company settings…
        </div>
      ) : settingsQuery.isError ? (
        <p role="alert" className="mt-7 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {settingsQuery.error instanceof ApiError
            ? settingsQuery.error.message
            : "Unable to load company settings."}
        </p>
      ) : settingsQuery.data ? (
        <CompanySettingsForm
          key={`${settingsQuery.data.updatedAt ?? settingsQuery.data.key}-${settingsQuery.data.logoUrl ?? "default"}`}
          initialSettings={settingsQuery.data}
          canEdit={canEdit}
          isSaving={updateSettings.isPending}
          isUploadingLogo={uploadLogo.isPending}
          isRemovingLogo={removeLogo.isPending}
          logoError={
            uploadLogo.error
              ? uploadLogo.error instanceof ApiError
                ? uploadLogo.error.message
                : "Unable to upload company logo."
              : removeLogo.error
                ? removeLogo.error instanceof ApiError
                  ? removeLogo.error.message
                  : "Unable to remove company logo."
                : null
          }
          logoSuccess={logoStatusMessage}
          saveError={
            updateSettings.error
              ? updateSettings.error instanceof ApiError
                ? updateSettings.error.message
                : "Unable to save company settings."
              : null
          }
          saveSuccess={updateSettings.isSuccess}
          onSave={(input) => updateSettings.mutate(input)}
          onUploadLogo={(file) => {
            setLogoStatusMessage(null);
            uploadLogo.mutate(file);
          }}
          onRemoveLogo={() => {
            setLogoStatusMessage(null);
            removeLogo.mutate();
          }}
        />
      ) : null}
    </div>
  );
}
