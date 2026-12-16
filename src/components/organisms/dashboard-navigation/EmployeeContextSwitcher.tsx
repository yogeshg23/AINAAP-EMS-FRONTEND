"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Avatar } from "@/components/atoms/Avatar";
import { hrmsApi } from "@/lib/hrms-api";
import type { Employee } from "@/lib/types/employee";

export type EmployeeContextSwitcherProps = {
  onSwitched?: (employee: Employee) => void;
};

export function EmployeeContextSwitcher({ onSwitched }: EmployeeContextSwitcherProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedDesignation, setSelectedDesignation] = useState<string>("all");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const switcherRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const router = useRouter();

  const employees = useQuery({
    queryKey: ["employees", "switcher"],
    queryFn: hrmsApi.activeEmployees,
    enabled: isOpen,
  });

  const switchContext = useMutation({
    mutationFn: (employee: Employee) => hrmsApi.impersonate(employee.uid),
    onSuccess: (employee) => {
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== "session" });
      queryClient.setQueryData(["session", "me"], employee);
      setIsOpen(false);
      onSwitched?.(employee);
      router.replace("/dashboard");
    },
  });

  const designations = useMemo(() => {
    const counts = new Map<string, number>();
    for (const emp of employees.data ?? []) {
      const title = emp.designation?.trim();
      if (title) {
        counts.set(title, (counts.get(title) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 4)
      .map(([title]) => title);
  }, [employees.data]);

  const filteredEmployees = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = employees.data ?? [];
    return list.filter((employee) => {
      if (
        selectedDesignation !== "all" &&
        (employee.designation?.trim() ?? "") !== selectedDesignation
      ) {
        return false;
      }
      if (!query) return true;
      return [employee.name, employee.email, employee.employeeCode, employee.designation]
        .some((value) => value?.toLowerCase().includes(query));
    });
  }, [employees.data, search, selectedDesignation]);

  const safeHighlightIndex =
    filteredEmployees.length > 0
      ? Math.min(highlightedIndex, filteredEmployees.length - 1)
      : 0;

  useEffect(() => {
    if (!isOpen) return;
    searchRef.current?.focus();

    function handlePointerDown(event: PointerEvent) {
      if (switcherRef.current && !switcherRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  function toggleMenu() {
    setSearch("");
    setSelectedDesignation("all");
    setHighlightedIndex(0);
    setIsOpen((open) => !open);
  }

  function handleSearchKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (filteredEmployees.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % filteredEmployees.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + filteredEmployees.length) % filteredEmployees.length);
    } else if (event.key === "Enter" && !switchContext.isPending) {
      const target = filteredEmployees[safeHighlightIndex];
      if (target) {
        event.preventDefault();
        switchContext.mutate(target);
      }
    }
  }

  const switchingUid = switchContext.isPending ? switchContext.variables?.uid : null;
  const totalCount = employees.data?.length ?? 0;

  return (
    <div ref={switcherRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        className="inline-flex min-h-10 items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 shadow-xs transition hover:border-emerald-200 hover:bg-emerald-50/40 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 sm:px-3.5"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={toggleMenu}
      >
        <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-700" aria-hidden="true">
          <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </span>
        <span className="hidden xs:inline sm:inline">View as employee</span>
        <span className="sm:hidden">View as</span>
        <span className={`inline-block text-xs text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true">
          ⌄
        </span>
      </button>

      {isOpen && (
        <section
          role="dialog"
          aria-labelledby="switch-employee-title"
          className="absolute right-0 top-[calc(100%+0.65rem)] z-50 w-[min(26rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/15"
        >
          <header className="border-b border-slate-100 bg-gradient-to-b from-[#f5f8f6] to-white px-4 pb-3.5 pt-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700" aria-hidden="true">
                  <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 id="switch-employee-title" className="text-sm font-semibold text-slate-900">
                      View as employee
                    </h2>
                    {employees.isSuccess && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                        {totalCount} active
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Preview an employee workspace in safe read-only mode
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void employees.refetch()}
                  disabled={employees.isFetching}
                  title="Refresh employee list"
                  aria-label="Refresh employee list"
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-sm text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                >
                  <span className={employees.isFetching ? "inline-block animate-spin" : ""} aria-hidden="true">
                    ↻
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close employee menu"
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  ×
                </button>
              </div>
            </div>

            <label className="relative mt-3 block">
              <span className="sr-only">Search employees</span>
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true">
                ⌕
              </span>
              <input
                ref={searchRef}
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setHighlightedIndex(0);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search by name, email, code, or role…"
                className="min-h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-9 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setHighlightedIndex(0);
                    searchRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded-full bg-slate-200/70 text-xs text-slate-600 hover:bg-slate-300"
                >
                  ×
                </button>
              )}
            </label>

            {designations.length > 0 && (
              <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDesignation("all");
                    setHighlightedIndex(0);
                  }}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    selectedDesignation === "all"
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  All
                </button>
                {designations.map((title) => (
                  <button
                    key={title}
                    type="button"
                    onClick={() => {
                      setSelectedDesignation(title);
                      setHighlightedIndex(0);
                    }}
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      selectedDesignation === title
                        ? "bg-emerald-700 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {title}
                  </button>
                ))}
              </div>
            )}
          </header>

          <div className="max-h-80 space-y-1 overflow-y-auto p-2">
            {employees.isLoading && (
              <div className="space-y-1.5 p-1" aria-label="Loading employees">
                {[1, 2, 3].map((row) => (
                  <div key={row} className="flex animate-pulse items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
                    <div className="size-10 rounded-full bg-slate-200" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3.5 w-32 rounded bg-slate-200" />
                      <div className="h-2.5 w-44 rounded bg-slate-100" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {employees.isError && (
              <div role="alert" className="m-1 flex items-center justify-between gap-3 rounded-xl bg-rose-50 p-3 text-xs leading-5 text-rose-700">
                <span>{employees.error instanceof Error ? employees.error.message : "Unable to load employees."}</span>
                <button
                  type="button"
                  onClick={() => void employees.refetch()}
                  className="shrink-0 rounded-lg bg-white px-2.5 py-1 font-semibold text-rose-700 shadow-xs hover:bg-rose-100"
                >
                  Retry
                </button>
              </div>
            )}

            {!employees.isLoading && !employees.isError && filteredEmployees.length === 0 && (
              <div className="px-3 py-8 text-center">
                <p className="text-sm font-medium text-slate-600">
                  {search || selectedDesignation !== "all"
                    ? "No employees match the current filters."
                    : "No active employee accounts found."}
                </p>
                {(search || selectedDesignation !== "all") && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setSelectedDesignation("all");
                      setHighlightedIndex(0);
                    }}
                    className="mt-2 text-xs font-semibold text-emerald-700 hover:text-emerald-900"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            )}

            {filteredEmployees.map((employee, index) => {
              const isSwitchingThis = switchingUid === employee.uid;
              const isHighlighted = index === safeHighlightIndex;
              return (
                <button
                  key={employee.uid}
                  type="button"
                  onMouseEnter={() => setHighlightedIndex(index)}
                  onClick={() => switchContext.mutate(employee)}
                  disabled={switchContext.isPending}
                  className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:cursor-wait disabled:opacity-60 ${
                    isHighlighted ? "bg-emerald-50/90" : "hover:bg-emerald-50/70"
                  }`}
                >
                  <Avatar name={employee.name} photoUrl={employee.photoUrl} className="size-10 shrink-0 ring-slate-100" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-slate-900">{employee.name}</span>
                      {employee.employeeCode && (
                        <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          {employee.employeeCode}
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-slate-500">
                      {employee.designation || "Employee"} · {employee.email}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      isSwitchingThis
                        ? "bg-emerald-700 text-white"
                        : isHighlighted
                          ? "bg-white text-emerald-700 shadow-xs"
                          : "text-emerald-700 group-hover:bg-white group-hover:shadow-xs"
                    }`}
                  >
                    {isSwitchingThis ? "Switching…" : "Preview →"}
                  </span>
                </button>
              );
            })}
          </div>

          <footer className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/80 px-4 py-2.5">
            <p className="text-[11px] leading-4 text-slate-500">
              15-min read-only preview · Your session is saved
            </p>
            <span className="hidden rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 ring-1 ring-slate-200/80 sm:inline">
              ↑↓ Enter
            </span>
          </footer>

          {switchContext.isError && (
            <p role="alert" className="border-t border-rose-100 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
              {switchContext.error instanceof Error ? switchContext.error.message : "Unable to switch employee context."}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
