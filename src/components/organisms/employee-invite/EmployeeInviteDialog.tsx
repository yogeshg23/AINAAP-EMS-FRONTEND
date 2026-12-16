"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/atoms/Button";
import { TextField } from "@/components/molecules/TextField";
import { hrmsApi } from "@/lib/hrms-api";
import { UserRole, type EmployeeInvitation } from "@/lib/types/auth";
import type { EmployeeInviteDialogProps } from "./types";

type InviteTab = "compose" | "history";

const ROLE_OPTIONS: Array<{ value: UserRole; label: string; description: string }> = [
  { value: UserRole.EMPLOYEE, label: "Employee", description: "Standard attendance, leave, projects & self reports" },
  { value: UserRole.ADMIN, label: "Admin", description: "Manage staff, shifts, attendance, leave & projects" },
];

function formatShortDateTime(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(parsed);
}

export function EmployeeInviteDialog({
  canAssignRoles = false,
  onClose,
}: EmployeeInviteDialogProps) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<InviteTab>("compose");
  const [email, setEmail] = useState("");
  const [employeeCode, setEmployeeCode] = useState("");
  const [designation, setDesignation] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<UserRole[]>([UserRole.EMPLOYEE]);
  const [welcomeNote, setWelcomeNote] = useState("");
  const [invitation, setInvitation] = useState<EmployeeInvitation | null>(null);
  const [copyMessage, setCopyMessage] = useState("");
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const invitationsQuery = useQuery({
    queryKey: ["auth", "invitations"],
    queryFn: hrmsApi.employeeInvitations,
  });

  const createInvite = useMutation({
    mutationFn: () =>
      hrmsApi.createEmployeeInvitation({
        email: email.trim(),
        ...(employeeCode.trim() ? { employeeCode: employeeCode.trim() } : {}),
        ...(designation.trim() ? { designation: designation.trim() } : {}),
        ...(welcomeNote.trim() ? { welcomeNote: welcomeNote.trim() } : {}),
        ...(canAssignRoles ? { roles: selectedRoles } : {}),
      }),
    onSuccess: (result) => {
      setInvitation(result);
      setActionNotice(null);
      void queryClient.invalidateQueries({ queryKey: ["auth", "invitations"] });
    },
  });

  const resendInvite = useMutation({
    mutationFn: (id: string) => hrmsApi.resendEmployeeInvitation(id),
    onSuccess: (result) => {
      setActionNotice(`Fresh invitation email sent to ${result.email}.`);
      void queryClient.invalidateQueries({ queryKey: ["auth", "invitations"] });
    },
    onError: (error) => {
      setActionNotice(error instanceof Error ? error.message : "Unable to resend invitation.");
    },
  });

  const revokeInvite = useMutation({
    mutationFn: (id: string) => hrmsApi.revokeEmployeeInvitation(id),
    onSuccess: () => {
      setActionNotice("Pending invitation revoked.");
      void queryClient.invalidateQueries({ queryKey: ["auth", "invitations"] });
    },
    onError: (error) => {
      setActionNotice(error instanceof Error ? error.message : "Unable to revoke invitation.");
    },
  });

  function toggleRole(role: UserRole) {
    if (!canAssignRoles) return;
    setSelectedRoles((current) => {
      if (current.includes(role)) {
        if (current.length <= 1) return current;
        return current.filter((item) => item !== role);
      }
      return [...current, role];
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCopyMessage("");
    createInvite.mutate();
  }

  function resetComposer() {
    setInvitation(null);
    setEmail("");
    setEmployeeCode("");
    setDesignation("");
    setSelectedRoles([UserRole.EMPLOYEE]);
    setWelcomeNote("");
    setCopyMessage("");
    createInvite.reset();
  }

  async function copyInvitationLink() {
    if (!invitation) return;
    try {
      await navigator.clipboard.writeText(invitation.invitationUrl);
      setCopyMessage("Invitation link copied. Share it with the employee.");
    } catch {
      setCopyMessage("Copy was unavailable. Select and copy the invitation link above.");
    }
  }

  const directory = invitationsQuery.data;
  const invitations = directory?.invitations ?? [];
  const pendingCount = invitations.filter((item) => item.status === "pending").length;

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
        aria-labelledby="employee-invite-title"
        className="my-auto w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl shadow-slate-950/20 sm:p-8"
      >
        <header className="flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold tracking-[0.16em] text-emerald-700">
                EMAIL INVITATION
              </span>
              {directory && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                    directory.configured
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {directory.configured
                    ? `Nodemailer ready${directory.sender ? ` · ${directory.sender}` : ""}`
                    : "SMTP not configured"}
                </span>
              )}
            </div>
            <h2 id="employee-invite-title" className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
              {canAssignRoles ? "Invite user via email" : "Invite an employee via email"}
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-500">
              Send an email invitation via Nodemailer so your new teammate can set their password and join automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invitation dialog"
            className="grid size-10 place-items-center rounded-full text-xl text-slate-500 transition hover:bg-slate-100"
          >
            ×
          </button>
        </header>

        <div role="tablist" aria-label="Invitation sections" className="mt-5 flex gap-1.5 rounded-2xl bg-slate-100 p-1">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "compose"}
            onClick={() => setActiveTab("compose")}
            className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
              activeTab === "compose"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Send invitation
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "history"}
            onClick={() => setActiveTab("history")}
            className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
              activeTab === "history"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Sent &amp; pending ({pendingCount > 0 ? `${pendingCount} pending` : invitations.length})
          </button>
        </div>

        {activeTab === "compose" && (
          !invitation ? (
            <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
              <TextField
                label="Work email"
                name="invite-email"
                type="email"
                autoComplete="email"
                placeholder="employee@company.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  label="Designation (optional)"
                  name="invite-designation"
                  placeholder="e.g. Miniature Builder"
                  value={designation}
                  onChange={(event) => setDesignation(event.target.value)}
                />
                <TextField
                  label="Employee code (optional)"
                  name="invite-code"
                  placeholder="Auto-generated if blank"
                  value={employeeCode}
                  onChange={(event) => setEmployeeCode(event.target.value)}
                />
              </div>

              {canAssignRoles ? (
                <div className="rounded-2xl border border-slate-200 bg-[#f5f8f6] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">Assign workspace role(s)</p>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-800">
                      Elevated access
                    </span>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {ROLE_OPTIONS.map((option) => {
                      const active = selectedRoles.includes(option.value);
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => toggleRole(option.value)}
                          aria-pressed={active}
                          className={`rounded-xl border p-2.5 text-left transition ${
                            active
                              ? "border-emerald-500 bg-white text-emerald-950 shadow-xs ring-1 ring-emerald-500/20"
                              : "border-slate-200 bg-white/60 text-slate-600 hover:bg-white"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-semibold">{option.label}</span>
                            <span
                              className={`grid size-4 place-items-center rounded-full text-[10px] font-bold ${
                                active ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-500"
                              }`}
                            >
                              {active ? "✓" : ""}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] leading-4 text-slate-500">{option.description}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
                  <span>
                    Assigned role: <strong className="text-slate-900">Employee</strong>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Admins can only invite employee accounts
                  </span>
                </div>
              )}

              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-slate-700">Personal welcome note (optional)</span>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={welcomeNote}
                  onChange={(event) => setWelcomeNote(event.target.value)}
                  placeholder="Looking forward to having you on our studio team!"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </label>

              <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-600">
                Nodemailer sends a branded one-time invitation link valid for 7 days. You’ll also get a direct copyable link as backup.
              </p>

              {createInvite.isError && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                  {createInvite.error.message}
                </p>
              )}

              <footer className="flex justify-end gap-3 border-t border-slate-100 pt-5">
                <Button type="button" variant="secondary" onClick={onClose}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createInvite.isPending}>
                  {createInvite.isPending ? "Sending email…" : "Send email invitation"}
                </Button>
              </footer>
            </form>
          ) : (
            <div className="mt-6 space-y-5">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-sm font-semibold text-emerald-950">
                  {invitation.emailSent
                    ? `Invitation email sent to ${invitation.email}`
                    : `Invitation ready for ${invitation.email}`}
                </p>
                <p className="mt-1 text-xs leading-5 text-emerald-800">
                  Expires {formatShortDateTime(invitation.expiresAt)}.
                  {invitation.designation ? ` · Designation: ${invitation.designation}` : ""}
                </p>
                {invitation.roles && invitation.roles.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {invitation.roles
                      .filter((role) => role !== UserRole.SUPERADMIN)
                      .map((role) => (
                        <span
                          key={role}
                          className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-800"
                        >
                          {role}
                        </span>
                      ))}
                  </div>
                )}
              </div>
              <label className="block space-y-2 text-sm font-medium text-slate-700">
                <span>One-time invitation link (backup)</span>
                <input
                  aria-label="Invitation link"
                  readOnly
                  value={invitation.invitationUrl}
                  onFocus={(event) => event.currentTarget.select()}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-700 outline-none focus:ring-4 focus:ring-emerald-600/10"
                />
              </label>
              {copyMessage && (
                <p role="status" className="text-sm text-emerald-800">
                  {copyMessage}
                </p>
              )}
              <footer className="flex flex-wrap justify-between gap-3 border-t border-slate-100 pt-5">
                <Button type="button" variant="secondary" onClick={resetComposer}>
                  Invite another
                </Button>
                <div className="flex gap-2.5">
                  <Button type="button" variant="secondary" onClick={onClose}>
                    Done
                  </Button>
                  <Button type="button" onClick={copyInvitationLink}>
                    Copy invite link
                  </Button>
                </div>
              </footer>
            </div>
          )
        )}

        {activeTab === "history" && (
          <div className="mt-5 space-y-3">
            {actionNotice && (
              <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-900">
                {actionNotice}
              </p>
            )}

            {invitationsQuery.isLoading ? (
              <p className="py-10 text-center text-sm text-slate-500">Loading invitations…</p>
            ) : invitationsQuery.isError ? (
              <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700">
                {invitationsQuery.error instanceof Error
                  ? invitationsQuery.error.message
                  : "Unable to load invitations."}
              </p>
            ) : invitations.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center">
                <p className="text-sm font-medium text-slate-600">No invitations sent yet</p>
                <p className="mt-1 text-xs text-slate-400">
                  Switch to Send invitation to email your first team invite.
                </p>
              </div>
            ) : (
              <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                {invitations.map((item) => {
                  const statusStyle =
                    item.status === "accepted"
                      ? "bg-emerald-100 text-emerald-800"
                      : item.status === "expired"
                        ? "bg-rose-100 text-rose-700"
                        : "bg-amber-100 text-amber-800";
                  const hasElevatedRole = item.roles.some((role) => role !== UserRole.EMPLOYEE);
                  const canResend = canAssignRoles || !hasElevatedRole;

                  return (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-2 rounded-2xl border border-slate-200 p-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-sm font-semibold text-slate-900">{item.email}</p>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${statusStyle}`}>
                            {item.status}
                          </span>
                          {item.roles
                            .filter((role) => role !== UserRole.SUPERADMIN)
                            .map((role) => (
                              <span
                                key={role}
                                className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-slate-700"
                              >
                                {role}
                              </span>
                            ))}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {item.designation ? `${item.designation} · ` : ""}
                          {item.status === "accepted" && item.acceptedAt
                            ? `Joined ${formatShortDateTime(item.acceptedAt)}`
                            : `Expires ${formatShortDateTime(item.expiresAt)}`}
                        </p>
                      </div>

                      {item.status !== "accepted" && (
                        <div className="flex shrink-0 items-center gap-2">
                          {canResend && (
                            <button
                              type="button"
                              disabled={resendInvite.isPending}
                              onClick={() => resendInvite.mutate(item.id)}
                              className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                            >
                              {resendInvite.isPending && resendInvite.variables === item.id
                                ? "Sending…"
                                : "Resend"}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={revokeInvite.isPending}
                            onClick={() => revokeInvite.mutate(item.id)}
                            className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                          >
                            Revoke
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <footer className="flex justify-end border-t border-slate-100 pt-4">
              <Button type="button" variant="secondary" onClick={onClose}>
                Close
              </Button>
            </footer>
          </div>
        )}
      </section>
    </div>
  );
}
