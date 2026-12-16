import type { ButtonProps } from "./types";

export function Button({ children, variant = "primary", className = "", ...props }: ButtonProps) {
  const styles = variant === "primary"
    ? "bg-emerald-700 text-white shadow-lg shadow-emerald-900/10 hover:bg-emerald-800 focus-visible:ring-emerald-600"
    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus-visible:ring-slate-400";
  return (
    <button className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${styles} ${className}`} {...props}>
      {children}
    </button>
  );
}
