import type { TextFieldProps } from "./types";

export function TextField({ label, hint, id, className = "", ...props }: TextFieldProps) {
  const inputId = id ?? props.name;
  return (
    <label htmlFor={inputId} className="block space-y-2 text-sm font-medium text-slate-700">
      <span>{label}</span>
      <input
        id={inputId}
        className={`h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-[15px] text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 ${className}`}
        {...props}
      />
      {hint && <span className="block text-xs font-normal text-slate-500">{hint}</span>}
    </label>
  );
}
