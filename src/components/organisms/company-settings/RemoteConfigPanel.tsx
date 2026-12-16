"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/atoms/Button";
import { ApiError, hrmsApi } from "@/lib/hrms-api";
import { UserRole } from "@/lib/types/auth";
import {
  RemoteConfigGroup,
  RemoteConfigValueType,
  type RemoteConfigCondition,
  type RemoteConfigParameter,
  type UpsertRemoteConfigParameterInput,
} from "@/lib/types/remote-config";

const ROLE_OPTIONS: Array<{ role: UserRole; label: string }> = [
  { role: UserRole.EMPLOYEE, label: "Employee" },
  { role: UserRole.ADMIN, label: "Admin" },
];

function formatRoleLabel(role: UserRole): string {
  return role === UserRole.EMPLOYEE ? "Employee" : "Admin";
}

function formatDefaultInput(value: unknown, valueType: RemoteConfigValueType): string {
  if (valueType === RemoteConfigValueType.BOOLEAN) return value === true ? "true" : "false";
  if (valueType === RemoteConfigValueType.JSON) {
    try {
      return JSON.stringify(value ?? {}, null, 2);
    } catch {
      return "{}";
    }
  }
  return value === null || value === undefined ? "" : String(value);
}

function parseValueInput(raw: string, valueType: RemoteConfigValueType): { ok: true; value: unknown } | { ok: false; error: string } {
  if (valueType === RemoteConfigValueType.BOOLEAN) {
    return { ok: true, value: raw === "true" };
  }
  if (valueType === RemoteConfigValueType.NUMBER) {
    const num = Number(raw);
    if (!Number.isFinite(num) || raw.trim() === "") {
      return { ok: false, error: "Enter a valid finite number." };
    }
    return { ok: true, value: num };
  }
  if (valueType === RemoteConfigValueType.JSON) {
    try {
      return { ok: true, value: JSON.parse(raw) };
    } catch {
      return { ok: false, error: "Enter valid JSON." };
    }
  }
  return { ok: true, value: raw };
}

function formatDisplayValue(value: unknown, valueType: RemoteConfigValueType): string {
  if (valueType === RemoteConfigValueType.BOOLEAN) return value === true ? "true" : "false";
  if (valueType === RemoteConfigValueType.JSON) {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value ?? "");
}

function formatTimestamp(iso: string | null): string {
  if (!iso) return "Never";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface ParameterModalProps {
  existing: RemoteConfigParameter | null;
  isSaving: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (input: UpsertRemoteConfigParameterInput, existingKey?: string) => void;
}

function ParameterEditorModal({ existing, isSaving, error, onClose, onSubmit }: ParameterModalProps) {
  const initialType: RemoteConfigValueType = existing?.valueType ?? RemoteConfigValueType.BOOLEAN;
  const [key, setKey] = useState(existing?.key ?? "");
  const [valueType, setValueType] = useState<RemoteConfigValueType>(initialType);
  const [defaultRaw, setDefaultRaw] = useState(
    existing ? formatDefaultInput(existing.defaultValue, existing.valueType) : "false",
  );
  const [group, setGroup] = useState(existing?.group ?? RemoteConfigGroup.MODULES);
  const [description, setDescription] = useState(existing?.description ?? "");
  const [isActive, setIsActive] = useState(existing?.isActive ?? true);
  const [conditions, setConditions] = useState<Array<{ role: UserRole; raw: string }>>(
    (existing?.conditions ?? [])
      .filter((cond) => cond.role === UserRole.EMPLOYEE || cond.role === UserRole.ADMIN)
      .map((cond) => ({
        role: cond.role,
        raw: formatDefaultInput(cond.value, initialType),
      })),
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleTypeChange = (nextType: RemoteConfigValueType) => {
    setValueType(nextType);
    setValidationError(null);
    if (nextType === RemoteConfigValueType.BOOLEAN) setDefaultRaw("false");
    else if (nextType === RemoteConfigValueType.NUMBER) setDefaultRaw("0");
    else if (nextType === RemoteConfigValueType.JSON) setDefaultRaw("{}");
    else setDefaultRaw("");
    setConditions([]);
  };

  const handleAddCondition = () => {
    const used = new Set(conditions.map((c) => c.role));
    const available = ROLE_OPTIONS.find((opt) => !used.has(opt.role));
    if (!available) return;
    const starter =
      valueType === RemoteConfigValueType.BOOLEAN
        ? "true"
        : valueType === RemoteConfigValueType.NUMBER
          ? "0"
          : valueType === RemoteConfigValueType.JSON
            ? "{}"
            : "";
    setConditions((prev) => [...prev, { role: available.role, raw: starter }]);
  };

  const submitWithPublish = (publishNow: boolean, event?: FormEvent) => {
    event?.preventDefault();
    setValidationError(null);

    const parsedDefault = parseValueInput(defaultRaw, valueType);
    if (!parsedDefault.ok) {
      setValidationError(`Default value: ${parsedDefault.error}`);
      return;
    }

    const parsedConditions: RemoteConfigCondition[] = [];
    for (const cond of conditions) {
      const parsed = parseValueInput(cond.raw, valueType);
      if (!parsed.ok) {
        setValidationError(`${formatRoleLabel(cond.role)} override: ${parsed.error}`);
        return;
      }
      parsedConditions.push({ role: cond.role, value: parsed.value });
    }

    onSubmit(
      {
        key: key.trim(),
        valueType,
        defaultValue: parsedDefault.value,
        conditions: parsedConditions,
        description: description.trim(),
        group: group.trim() || RemoteConfigGroup.GENERAL,
        isActive,
        publishNow,
      },
      existing?.key,
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
      <form
        onSubmit={(event) => submitWithPublish(false, event)}
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.16em] text-emerald-700">
              {existing ? "EDIT PARAMETER" : "NEW PARAMETER"}
            </p>
            <h3 className="mt-1 text-lg font-semibold text-slate-950">
              {existing ? existing.key : "Add remote config parameter"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            ✕
          </button>
        </div>

        {(validationError || error) && (
          <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {validationError ?? error}
          </p>
        )}

        <div className="mt-5 grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-xs font-medium text-slate-700">
              Parameter key
              <input
                type="text"
                required
                disabled={Boolean(existing)}
                value={key}
                onChange={(event) => setKey(event.target.value)}
                placeholder="e.g. holiday_mode_enabled"
                pattern="[a-z][a-z0-9_]{1,63}"
                title="Lowercase letters, numbers, and underscores starting with a letter"
                className="min-h-10 rounded-xl border border-slate-200 px-3 font-mono text-xs disabled:bg-slate-50"
              />
            </label>
            <label className="grid gap-1.5 text-xs font-medium text-slate-700">
              Data type
              <select
                value={valueType}
                onChange={(event) => handleTypeChange(event.target.value as RemoteConfigValueType)}
                className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs"
              >
                <option value={RemoteConfigValueType.BOOLEAN}>Boolean (true / false)</option>
                <option value={RemoteConfigValueType.STRING}>String</option>
                <option value={RemoteConfigValueType.NUMBER}>Number</option>
                <option value={RemoteConfigValueType.JSON}>JSON</option>
              </select>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-xs font-medium text-slate-700">
              Group
              <select
                value={group}
                onChange={(event) => setGroup(event.target.value)}
                className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs"
              >
                <option value={RemoteConfigGroup.MODULES}>Modules</option>
                <option value={RemoteConfigGroup.FEATURES}>Features</option>
                <option value={RemoteConfigGroup.UI}>UI</option>
                <option value={RemoteConfigGroup.AUTH}>Auth</option>
                <option value={RemoteConfigGroup.REPORTS}>Reports</option>
                <option value={RemoteConfigGroup.PROJECTS}>Projects</option>
                <option value={RemoteConfigGroup.ANNOUNCEMENTS}>Announcements</option>
                <option value={RemoteConfigGroup.LIMITS}>Limits</option>
                <option value={RemoteConfigGroup.GENERAL}>General</option>
              </select>
            </label>
            <label className="flex items-center gap-2.5 self-end rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(event) => setIsActive(event.target.checked)}
                className="size-4 accent-emerald-700"
              />
              Parameter active
            </label>
          </div>

          <label className="grid gap-1.5 text-xs font-medium text-slate-700">
            Description
            <input
              type="text"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Explain what this flag controls in the workspace"
              className="min-h-10 rounded-xl border border-slate-200 px-3 text-xs"
            />
          </label>

          <div className="grid gap-1.5 text-xs font-medium text-slate-700">
            <span>Default value</span>
            {valueType === RemoteConfigValueType.BOOLEAN ? (
              <div className="inline-flex w-fit rounded-xl border border-slate-200 bg-slate-50 p-1">
                {["true", "false"].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setDefaultRaw(opt)}
                    className={`rounded-lg px-3.5 py-1.5 font-mono text-xs font-semibold transition ${
                      defaultRaw === opt
                        ? "bg-emerald-700 text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            ) : valueType === RemoteConfigValueType.JSON ? (
              <textarea
                rows={4}
                value={defaultRaw}
                onChange={(event) => setDefaultRaw(event.target.value)}
                className="rounded-xl border border-slate-200 p-3 font-mono text-xs"
              />
            ) : (
              <input
                type={valueType === RemoteConfigValueType.NUMBER ? "number" : "text"}
                step="any"
                value={defaultRaw}
                onChange={(event) => setDefaultRaw(event.target.value)}
                className="min-h-10 rounded-xl border border-slate-200 px-3 font-mono text-xs"
              />
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-800">Role conditional values</p>
                <p className="text-[11px] text-slate-500">
                  Override the default value for specific workspace roles.
                </p>
              </div>
              {conditions.length < ROLE_OPTIONS.length && (
                <button
                  type="button"
                  onClick={handleAddCondition}
                  className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                >
                  + Add condition
                </button>
              )}
            </div>

            {conditions.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                No conditional overrides configured. All roles use the default value.
              </p>
            ) : (
              <div className="mt-3 grid gap-2.5">
                {conditions.map((cond, index) => (
                  <div key={`${cond.role}-${index}`} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5">
                    <select
                      value={cond.role}
                      onChange={(event) => {
                        const nextRole = event.target.value as UserRole;
                        setConditions((prev) =>
                          prev.map((item, i) => (i === index ? { ...item, role: nextRole } : item)),
                        );
                      }}
                      className="min-h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
                    >
                      {ROLE_OPTIONS.map((opt) => (
                        <option
                          key={opt.role}
                          value={opt.role}
                          disabled={conditions.some((other, i) => i !== index && other.role === opt.role)}
                        >
                          If role is {opt.label}
                        </option>
                      ))}
                    </select>

                    {valueType === RemoteConfigValueType.BOOLEAN ? (
                      <select
                        value={cond.raw}
                        onChange={(event) => {
                          const nextVal = event.target.value;
                          setConditions((prev) =>
                            prev.map((item, i) => (i === index ? { ...item, raw: nextVal } : item)),
                          );
                        }}
                        className="min-h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs"
                      >
                        <option value="true">true</option>
                        <option value="false">false</option>
                      </select>
                    ) : (
                      <input
                        type={valueType === RemoteConfigValueType.NUMBER ? "number" : "text"}
                        step="any"
                        value={cond.raw}
                        onChange={(event) => {
                          const nextVal = event.target.value;
                          setConditions((prev) =>
                            prev.map((item, i) => (i === index ? { ...item, raw: nextVal } : item)),
                          );
                        }}
                        className="min-h-9 flex-1 rounded-lg border border-slate-200 px-2.5 font-mono text-xs"
                      />
                    )}

                    <button
                      type="button"
                      onClick={() => setConditions((prev) => prev.filter((_, i) => i !== index))}
                      className="rounded-lg px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button type="button" variant="secondary" disabled={isSaving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="secondary" disabled={isSaving}>
            {isSaving ? "Saving…" : "Save draft"}
          </Button>
          <Button
            type="button"
            disabled={isSaving}
            onClick={() => submitWithPublish(true)}
          >
            {isSaving ? "Publishing…" : "Save & publish"}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function RemoteConfigPanel({ canEdit }: { canEdit: boolean }) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [showPreview, setShowPreview] = useState(false);
  const [previewRole, setPreviewRole] = useState<UserRole>(UserRole.EMPLOYEE);
  const [showHistory, setShowHistory] = useState(false);
  const [changeSummary, setChangeSummary] = useState("");
  const [editingParam, setEditingParam] = useState<RemoteConfigParameter | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const dashboardQuery = useQuery({
    queryKey: ["remote-config", "admin"],
    queryFn: hrmsApi.remoteConfigDashboard,
  });

  const previewQuery = useQuery({
    queryKey: ["remote-config", "preview", previewRole],
    queryFn: () => hrmsApi.clientRemoteConfig(previewRole),
    enabled: showPreview,
  });

  const refreshAllRemoteConfig = async () => {
    await queryClient.invalidateQueries({ queryKey: ["remote-config"] });
  };

  const upsertMutation = useMutation({
    mutationFn: ({
      input,
      existingKey,
    }: {
      input: UpsertRemoteConfigParameterInput;
      existingKey?: string | undefined;
    }) => hrmsApi.upsertRemoteConfigParameter(input, existingKey),
    onSuccess: async (updated, variables) => {
      queryClient.setQueryData(["remote-config", "admin"], updated);
      setIsAddOpen(false);
      setEditingParam(null);
      setFeedback(
        variables.input.publishNow
          ? `Saved "${variables.input.key}" and published v${updated.currentVersion}.`
          : `Saved draft change for "${variables.input.key}". Click Publish changes when ready.`,
      );
      await refreshAllRemoteConfig();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (key: string) => hrmsApi.deleteRemoteConfigParameter(key),
    onSuccess: async (updated, key) => {
      queryClient.setQueryData(["remote-config", "admin"], updated);
      setFeedback(`Deleted parameter "${key}".`);
      await refreshAllRemoteConfig();
    },
  });

  const publishMutation = useMutation({
    mutationFn: (summary?: string) => hrmsApi.publishRemoteConfig(summary),
    onSuccess: async (updated) => {
      queryClient.setQueryData(["remote-config", "admin"], updated);
      setChangeSummary("");
      setFeedback(`Published Remote Config v${updated.currentVersion} live to all clients.`);
      await refreshAllRemoteConfig();
    },
  });

  const rollbackMutation = useMutation({
    mutationFn: (version: number) => hrmsApi.rollbackRemoteConfig(version),
    onSuccess: async (updated, targetVersion) => {
      queryClient.setQueryData(["remote-config", "admin"], updated);
      setFeedback(`Rolled back to snapshot v${targetVersion} (live now as v${updated.currentVersion}).`);
      await refreshAllRemoteConfig();
    },
  });

  if (dashboardQuery.isLoading) {
    return (
      <div className="mt-6 grid min-h-56 place-items-center rounded-2xl border border-slate-200/80 bg-white text-sm text-slate-500">
        Loading remote configuration…
      </div>
    );
  }

  if (dashboardQuery.isError || !dashboardQuery.data) {
    return (
      <p role="alert" className="mt-6 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
        {dashboardQuery.error instanceof ApiError
          ? dashboardQuery.error.message
          : "Unable to load remote configuration."}
      </p>
    );
  }

  const data = dashboardQuery.data;
  const groups = ["all", ...Array.from(new Set(data.parameters.map((p) => p.group)))];
  const filteredParams = data.parameters.filter((param) => {
    if (groupFilter !== "all" && param.group !== groupFilter) return false;
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return (
      param.key.toLowerCase().includes(term) ||
      param.description.toLowerCase().includes(term) ||
      param.group.toLowerCase().includes(term)
    );
  });

  const handleQuickBooleanToggle = (param: RemoteConfigParameter) => {
    if (!canEdit || param.valueType !== RemoteConfigValueType.BOOLEAN) return;
    const effectiveCurrent = param.isActive && param.defaultValue === true;
    const nextValue = !effectiveCurrent;
    upsertMutation.mutate({
      existingKey: param.key,
      input: {
        key: param.key,
        valueType: param.valueType,
        defaultValue: nextValue,
        conditions: param.conditions,
        description: param.description,
        group: param.group,
        isActive: true,
        publishNow: true,
      },
    });
  };

  return (
    <div className="mt-6 grid gap-6">
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                Live v{data.currentVersion}
              </span>
              {data.hasUnpublishedChanges && (
                <span className="inline-flex items-center rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                  Unpublished draft changes
                </span>
              )}
              <span className="text-xs text-slate-500">
                Last published: {formatTimestamp(data.lastPublishedAt)}
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Toggle workspace features, announcements, and role-based overrides dynamically without redeploying.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowPreview((prev) => !prev)}
            >
              {showPreview ? "Hide resolved JSON" : "Preview by role"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowHistory((prev) => !prev)}
            >
              {showHistory ? "Hide history" : `Version history (${data.versions.length})`}
            </Button>
            {canEdit && (
              <Button
                type="button"
                onClick={() => {
                  setEditingParam(null);
                  setIsAddOpen(true);
                }}
              >
                + Add parameter
              </Button>
            )}
          </div>
        </div>

        {canEdit && data.hasUnpublishedChanges && (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 sm:flex-row sm:items-center">
            <input
              type="text"
              value={changeSummary}
              onChange={(event) => setChangeSummary(event.target.value)}
              placeholder="Optional release note (e.g. Enable scheduled maintenance banner)"
              className="min-h-10 flex-1 rounded-xl border border-amber-200 bg-white px-3 text-xs text-slate-800"
            />
            <Button
              type="button"
              disabled={publishMutation.isPending}
              onClick={() => publishMutation.mutate(changeSummary.trim() || undefined)}
            >
              {publishMutation.isPending ? "Publishing…" : "Publish changes"}
            </Button>
          </div>
        )}

        {feedback && (
          <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
            {feedback}
          </p>
        )}

        {(deleteMutation.error || publishMutation.error || rollbackMutation.error) && (
          <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
            {((deleteMutation.error ?? publishMutation.error ?? rollbackMutation.error) instanceof ApiError
              ? ((deleteMutation.error ?? publishMutation.error ?? rollbackMutation.error) as ApiError).message
              : "Remote Config action failed.")}
          </p>
        )}
      </section>

      {showPreview && (
        <section className="rounded-2xl border border-slate-200/80 bg-slate-950 p-5 text-slate-100 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-400">
                Published client snapshot preview
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Inspect exact values delivered to signed-in users for a selected role.
              </p>
            </div>
            <div className="inline-flex rounded-xl bg-slate-900 p-1">
              {ROLE_OPTIONS.map((opt) => (
                <button
                  key={opt.role}
                  type="button"
                  onClick={() => setPreviewRole(opt.role)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    previewRole === opt.role
                      ? "bg-emerald-600 text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <pre className="mt-4 max-h-72 overflow-auto rounded-xl bg-slate-900/90 p-4 font-mono text-xs leading-relaxed text-emerald-200">
            {previewQuery.isLoading
              ? "Loading snapshot…"
              : JSON.stringify(previewQuery.data ?? {}, null, 2)}
          </pre>
        </section>
      )}

      {showHistory && (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <h3 className="text-sm font-semibold text-slate-950">Published version history</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Restore any immutable configuration snapshot cleanly if a rollout needs to be reverted.
          </p>
          <div className="mt-4 grid gap-2.5">
            {data.versions.length === 0 ? (
              <p className="text-xs text-slate-500">No published versions yet.</p>
            ) : (
              data.versions.map((ver, idx) => (
                <div
                  key={ver.version}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 px-4 py-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800">
                        v{ver.version}
                      </span>
                      {idx === 0 && (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                          Latest published
                        </span>
                      )}
                      <span className="text-xs font-medium text-slate-800">{ver.changeSummary}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {ver.publishedByName} · {formatTimestamp(ver.publishedAt)} · {ver.parameterCount} parameters
                    </p>
                  </div>
                  {canEdit && idx > 0 && (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={rollbackMutation.isPending}
                      onClick={() => rollbackMutation.mutate(ver.version)}
                    >
                      Rollback to v{ver.version}
                    </Button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {groups.map((grp) => (
              <button
                key={grp}
                type="button"
                onClick={() => setGroupFilter(grp)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium capitalize transition ${
                  groupFilter === grp
                    ? "bg-emerald-700 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {grp}
              </button>
            ))}
          </div>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search parameter keys…"
            className="min-h-10 w-full rounded-xl border border-slate-200 px-3 text-xs sm:w-64"
          />
        </div>

        <div className="mt-5 grid gap-3">
          {filteredParams.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-500">
              No parameters match your current filter.
            </p>
          ) : (
            filteredParams.map((param) => (
              <div
                key={param.id}
                className={`flex flex-col gap-3 rounded-xl border p-4 transition lg:flex-row lg:items-center lg:justify-between ${
                  param.isActive
                    ? "border-slate-200/90 bg-white"
                    : "border-slate-200/60 bg-slate-50/70 opacity-75"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-900">
                      {param.key}
                    </code>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {param.valueType}
                    </span>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium capitalize text-emerald-700">
                      {param.group}
                    </span>
                    {!param.isActive && (
                      <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">
                        Inactive
                      </span>
                    )}
                  </div>
                  {param.description && (
                    <p className="mt-1.5 text-xs text-slate-600">{param.description}</p>
                  )}
                  {param.conditions.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {param.conditions
                        .filter((cond) => cond.role === UserRole.EMPLOYEE || cond.role === UserRole.ADMIN)
                        .map((cond) => (
                          <span
                            key={cond.role}
                            className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50/70 px-2 py-0.5 font-mono text-[11px] text-indigo-800"
                          >
                            {formatRoleLabel(cond.role)} -&gt; {formatDisplayValue(cond.value, param.valueType)}
                          </span>
                        ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {param.valueType === RemoteConfigValueType.BOOLEAN && canEdit ? (
                    <button
                      type="button"
                      onClick={() => handleQuickBooleanToggle(param)}
                      disabled={upsertMutation.isPending}
                      title={
                        param.isActive && param.defaultValue === true
                          ? "Click to toggle false and publish live"
                          : "Click to toggle true and publish live"
                      }
                      className={`inline-flex min-w-20 items-center justify-center rounded-xl px-3 py-1.5 font-mono text-xs font-semibold transition ${
                        param.isActive && param.defaultValue === true
                          ? "bg-emerald-700 text-white hover:bg-emerald-800"
                          : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                      }`}
                    >
                      {param.isActive && param.defaultValue === true ? "true" : "false"}
                    </button>
                  ) : (
                    <span className="max-w-xs truncate rounded-xl bg-slate-100 px-3 py-1.5 font-mono text-xs text-slate-800">
                      {formatDisplayValue(param.defaultValue, param.valueType)}
                    </span>
                  )}

                  {canEdit && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddOpen(false);
                          setEditingParam(param);
                        }}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={deleteMutation.isPending}
                        onClick={() => deleteMutation.mutate(param.key)}
                        className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {(isAddOpen || editingParam) && (
        <ParameterEditorModal
          key={editingParam?.id ?? "new-parameter"}
          existing={editingParam}
          isSaving={upsertMutation.isPending}
          error={
            upsertMutation.error instanceof ApiError
              ? upsertMutation.error.message
              : upsertMutation.error
                ? "Unable to save parameter."
                : null
          }
          onClose={() => {
            setIsAddOpen(false);
            setEditingParam(null);
          }}
          onSubmit={(input, existingKey) => upsertMutation.mutate({ input, existingKey })}
        />
      )}
    </div>
  );
}
