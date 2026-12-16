"use client";

import { useMutation } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Avatar } from "@/components/atoms/Avatar";
import { Button } from "@/components/atoms/Button";
import { TextField } from "@/components/molecules/TextField";
import { hrmsApi } from "@/lib/hrms-api";
import { Permission, getRoleLabel, hasPermission } from "@/lib/permissions";
import { UserRole } from "@/lib/types/auth";
import type { Employee } from "@/lib/types/employee";
import type { ProfileEditorProps, ProfileEditorTab } from "./types";

const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MIN_PASSWORD_LENGTH = 10;

function formatJoiningDate(value?: string): string {
  if (!value) return "Not recorded";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Not recorded";
  return parsed.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function ProfileEditor({
  employee,
  initialTab = "profile",
  onClose,
  onSaved,
}: ProfileEditorProps) {
  const isReadOnly = Boolean(employee.impersonatedBy);
  const [activeTab, setActiveTab] = useState<ProfileEditorTab>(
    isReadOnly ? "account" : initialTab,
  );
  const [name, setName] = useState(employee.name);
  const [phone, setPhone] = useState(employee.phone ?? "");
  const [designation, setDesignation] = useState(employee.designation ?? "");
  const [photo, setPhoto] = useState<File | null>(null);
  const [formError, setFormError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [securityError, setSecurityError] = useState("");
  const [securitySuccess, setSecuritySuccess] = useState("");
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const canEditDesignation = hasPermission(employee.roles, Permission.MANAGE_EMPLOYEES);
  const photoPreviewUrl = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const hasProfileChanges =
    name.trim() !== employee.name ||
    phone.trim() !== (employee.phone ?? "") ||
    Boolean(photo) ||
    (canEditDesignation && designation.trim() !== (employee.designation ?? ""));

  const save = useMutation({
    mutationFn: async (): Promise<Employee> => {
      let updatedProfile: Employee | undefined;
      const profileChanges: { name?: string; phone?: string } = {};
      if (name.trim() !== employee.name) profileChanges.name = name.trim();
      if (phone.trim() !== (employee.phone ?? "")) profileChanges.phone = phone.trim();
      if (Object.keys(profileChanges).length > 0) {
        updatedProfile = await hrmsApi.updateProfile(employee.uid, profileChanges);
      }
      if (photo) {
        updatedProfile = await hrmsApi.uploadProfilePhoto(employee.uid, photo);
      }
      if (canEditDesignation && designation.trim() !== (employee.designation ?? "")) {
        updatedProfile = await hrmsApi.updateDesignation(employee.uid, { designation: designation.trim() });
      }
      return updatedProfile ?? employee;
    },
    onSuccess: (updated) => {
      onSaved(updated);
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: () => hrmsApi.changePassword({ currentPassword, newPassword }),
    onSuccess: (result) => {
      setSecurityError("");
      setSecuritySuccess(result.message || "Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    },
    onError: (error) => {
      setSecuritySuccess("");
      setSecurityError(error instanceof Error ? error.message : "Unable to update password.");
    },
  });

  function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.item(0) ?? null;
    setFormError("");
    if (!file) {
      setPhoto(null);
      return;
    }
    if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
      setPhoto(null);
      setFormError("Choose a JPG, PNG, or WebP image.");
      event.currentTarget.value = "";
      return;
    }
    if (file.size > MAX_PHOTO_SIZE_BYTES) {
      setPhoto(null);
      setFormError("Your photo must be 5 MB or smaller.");
      event.currentTarget.value = "";
      return;
    }
    setPhoto(file);
  }

  function clearSelectedPhoto() {
    setPhoto(null);
    setFormError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isReadOnly) return;
    setFormError("");
    if (!name.trim()) {
      setFormError("Full name is required.");
      return;
    }
    if (!hasProfileChanges) {
      onClose();
      return;
    }
    save.mutate();
  }

  function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isReadOnly) return;
    setSecurityError("");
    setSecuritySuccess("");
    if (!currentPassword) {
      setSecurityError("Enter your current password.");
      return;
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setSecurityError(`New password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
      return;
    }
    if (newPassword === currentPassword) {
      setSecurityError("New password must be different from your current password.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setSecurityError("New password and confirmation do not match.");
      return;
    }
    changePasswordMutation.mutate();
  }

  async function copyValue(label: string, value: string) {
    try {
      await navigator.clipboard?.writeText(value);
      setCopiedField(label);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Ignore clipboard permission errors.
    }
  }

  const tabs: Array<{ id: ProfileEditorTab; label: string; disabled?: boolean }> = [
    { id: "profile", label: "Profile & photo", disabled: isReadOnly },
    { id: "security", label: "Security", disabled: isReadOnly },
    { id: "account", label: "Account & shift" },
  ];

  const passwordHasLength = newPassword.length >= MIN_PASSWORD_LENGTH;
  const passwordDiffers = Boolean(newPassword) && newPassword !== currentPassword;
  const passwordMatches = Boolean(confirmPassword) && newPassword === confirmPassword;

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
        aria-labelledby="profile-editor-title"
        className="my-auto w-full max-w-xl rounded-3xl border border-white/70 bg-white p-6 shadow-2xl shadow-slate-950/20 sm:p-8"
      >
        <header className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {photoPreviewUrl ? (
              <span
                role="img"
                aria-label="Selected profile photo preview"
                className="size-12 shrink-0 rounded-full bg-cover bg-center ring-2 ring-emerald-100"
                style={{ backgroundImage: `url("${photoPreviewUrl}")` }}
              />
            ) : (
              <Avatar name={employee.name} photoUrl={employee.photoUrl} className="size-12 shrink-0" />
            )}
            <div>
              <span className="text-xs font-semibold tracking-[0.16em] text-emerald-700">YOUR ACCOUNT</span>
              <h2 id="profile-editor-title" className="mt-0.5 text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">
                {employee.name}
              </h2>
              <p className="text-xs text-slate-500">
                {employee.roles.includes(UserRole.SUPERADMIN) ? "Superadmin" : getRoleLabel(employee.roles)}
                {employee.employeeCode ? ` · ${employee.employeeCode}` : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile editor"
            className="grid size-10 place-items-center rounded-full text-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            ×
          </button>
        </header>

        <div role="tablist" aria-label="Profile settings sections" className="mt-5 flex gap-1.5 rounded-2xl bg-slate-100 p-1">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                disabled={Boolean(tab.disabled)}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                } disabled:cursor-not-allowed disabled:opacity-45`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {isReadOnly && (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            This impersonated employee session is read-only. Profile details and password changes are locked.
          </div>
        )}

        {activeTab === "profile" && !isReadOnly && (
          <form className="mt-6 space-y-5" onSubmit={handleProfileSubmit}>
            <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-slate-50 p-4">
              {photoPreviewUrl ? (
                <span
                  role="img"
                  aria-label="Selected profile photo preview"
                  className="size-16 shrink-0 rounded-full bg-cover bg-center ring-4 ring-white"
                  style={{ backgroundImage: `url("${photoPreviewUrl}")` }}
                />
              ) : (
                <Avatar name={employee.name} photoUrl={employee.photoUrl} className="size-16" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-800">Profile photo</p>
                <p className="mt-0.5 text-xs text-slate-500">JPG, PNG or WebP · up to 5 MB</p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer text-sm font-semibold text-emerald-700 hover:text-emerald-900">
                    {photo ? "Choose a different photo" : "Upload a photo"}
                    <input
                      ref={fileInputRef}
                      className="sr-only"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoChange}
                    />
                  </label>
                  {photo && (
                    <button
                      type="button"
                      onClick={clearSelectedPhoto}
                      className="text-xs font-semibold text-slate-500 hover:text-rose-600"
                    >
                      Remove selection
                    </button>
                  )}
                </div>
              </div>
            </div>

            <TextField
              label="Full name"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
            <TextField
              label="Work email"
              type="email"
              value={employee.email}
              readOnly
              hint="Email is managed by your organization and cannot be changed here."
              className="bg-slate-50 text-slate-500"
            />
            <TextField
              label="Phone number"
              type="tel"
              autoComplete="tel"
              placeholder="Add your phone number"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
            {canEditDesignation ? (
              <TextField
                label="Designation"
                placeholder="e.g. Senior Product Engineer"
                value={designation}
                onChange={(event) => setDesignation(event.target.value)}
              />
            ) : (
              <TextField
                label="Designation"
                value={employee.designation ?? "Not assigned"}
                readOnly
                hint="Contact an administrator to update your designation."
                className="bg-slate-50 text-slate-500"
              />
            )}

            {(formError || save.isError) && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {formError || (save.error instanceof Error ? save.error.message : "Unable to save profile changes.")}
              </p>
            )}

            <footer className="flex items-center justify-between gap-3 border-t border-slate-100 pt-5">
              <span className="text-xs text-slate-400">
                {hasProfileChanges ? "Unsaved changes ready" : "All changes saved"}
              </span>
              <div className="flex gap-3">
                <Button type="button" variant="secondary" onClick={onClose}>
                  Cancel
                </Button>
                <Button type="submit" disabled={save.isPending || Boolean(formError) || !hasProfileChanges}>
                  {save.isPending ? "Saving…" : "Save changes"}
                </Button>
              </div>
            </footer>
          </form>
        )}

        {activeTab === "security" && !isReadOnly && (
          <form className="mt-6 space-y-4" onSubmit={handlePasswordSubmit}>
            <div className="flex items-center justify-between rounded-2xl bg-[#f5f8f6] px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-slate-800">Account password</p>
                <p className="text-xs text-slate-500">Use a unique password of at least {MIN_PASSWORD_LENGTH} characters.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswords((visible) => !visible)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:text-slate-900"
              >
                {showPasswords ? "Hide" : "Show"}
              </button>
            </div>

            <TextField
              label="Current password"
              type={showPasswords ? "text" : "password"}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
            />
            <TextField
              label="New password"
              type={showPasswords ? "text" : "password"}
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              required
            />
            <TextField
              label="Confirm new password"
              type={showPasswords ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
            />

            <div className="grid gap-1.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs sm:grid-cols-3">
              <p className={passwordHasLength ? "font-semibold text-emerald-700" : "text-slate-500"}>
                {passwordHasLength ? "✓" : "•"} {MIN_PASSWORD_LENGTH}+ characters
              </p>
              <p className={passwordDiffers ? "font-semibold text-emerald-700" : "text-slate-500"}>
                {passwordDiffers ? "✓" : "•"} New password differs
              </p>
              <p className={passwordMatches ? "font-semibold text-emerald-700" : "text-slate-500"}>
                {passwordMatches ? "✓" : "•"} Passwords match
              </p>
            </div>

            {securityError && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {securityError}
              </p>
            )}
            {securitySuccess && (
              <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                {securitySuccess}
              </p>
            )}

            <footer className="flex justify-end gap-3 border-t border-slate-100 pt-5">
              <Button type="button" variant="secondary" onClick={onClose}>
                Close
              </Button>
              <Button type="submit" disabled={changePasswordMutation.isPending}>
                {changePasswordMutation.isPending ? "Updating…" : "Update password"}
              </Button>
            </footer>
          </form>
        )}

        {activeTab === "account" && (
          <div className="mt-6 space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Employee code</p>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">{employee.employeeCode ?? "Not assigned"}</p>
                  {employee.employeeCode && (
                    <button
                      type="button"
                      onClick={() => void copyValue("code", employee.employeeCode ?? "")}
                      className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 shadow-xs hover:text-emerald-700"
                    >
                      {copiedField === "code" ? "Copied" : "Copy"}
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Account status</p>
                <p className="mt-1 inline-flex items-center gap-2 text-sm font-semibold capitalize text-slate-900">
                  <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
                  {employee.status ?? "active"}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Assigned shift</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">{employee.shiftName ?? "Unassigned"}</p>
                {employee.shiftSchedule && (
                  <p className="mt-0.5 text-xs text-slate-500">{employee.shiftSchedule}</p>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Joining date</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">{formatJoiningDate(employee.joiningDate)}</p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-slate-700">Workspace permissions</p>
                  <p className="text-xs text-slate-500">Roles assigned to your account</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {employee.roles.map((role) => (
                    <span
                      key={role}
                      className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold capitalize text-emerald-800"
                    >
                      {role}
                    </span>
                  ))}
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <span className="truncate text-xs text-slate-400">UID: {employee.uid}</span>
                <button
                  type="button"
                  onClick={() => void copyValue("uid", employee.uid)}
                  className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:text-emerald-700"
                >
                  {copiedField === "uid" ? "Copied" : "Copy UID"}
                </button>
              </div>
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
              {!isReadOnly ? (
                <div className="flex gap-2">
                  <Button type="button" variant="secondary" onClick={() => setActiveTab("profile")}>
                    Edit profile
                  </Button>
                  <Button type="button" variant="secondary" onClick={() => setActiveTab("security")}>
                    Change password
                  </Button>
                </div>
              ) : (
                <span className="text-xs text-amber-700">Read-only mode active</span>
              )}
              <Button type="button" onClick={onClose}>
                Done
              </Button>
            </footer>
          </div>
        )}
      </section>
    </div>
  );
}
