import Image from "next/image";
import { useId } from "react";
import type { BrandProps } from "./types";

const SIZE_CLASSES: Record<
  NonNullable<BrandProps["size"]>,
  { box: string; px: number; wordmark: string; dot: string }
> = {
  sm: { box: "size-8 rounded-xl", px: 32, wordmark: "text-lg", dot: "text-lg" },
  md: { box: "size-10 rounded-xl", px: 40, wordmark: "text-xl", dot: "text-xl" },
  lg: { box: "size-12 rounded-2xl", px: 48, wordmark: "text-2xl", dot: "text-2xl" },
};

export function resolveCompanyLogoSrc(logoUrl?: string | null): string | null {
  if (!logoUrl) return null;
  if (logoUrl.startsWith("/uploads/company-logos/")) {
    return `/api/company-logo/${encodeURIComponent(logoUrl.split("/").at(-1) ?? "")}`;
  }
  return logoUrl;
}

export function Brand({
  inverse = false,
  showSubtext = false,
  size = "md",
  logoUrl = null,
}: BrandProps) {
  const uid = useId().replace(/:/g, "");
  const bgGradientId = `ainaap-bg-${uid}`;
  const pillarGradientId = `ainaap-pillar-${uid}`;
  const beamGradientId = `ainaap-beam-${uid}`;
  const metrics = SIZE_CLASSES[size];
  const resolvedLogoSrc = resolveCompanyLogoSrc(logoUrl);

  return (
    <div
      className={`group inline-flex items-center gap-3 select-none ${
        inverse ? "text-white" : "text-slate-950"
      }`}
    >
      {resolvedLogoSrc ? (
        <span
          className={`relative grid shrink-0 place-items-center overflow-hidden bg-white shadow-md transition-transform duration-200 group-hover:-translate-y-0.5 ${metrics.box} ${
            inverse ? "ring-1 ring-white/25" : "ring-1 ring-slate-200"
          }`}
        >
          <Image
            src={resolvedLogoSrc}
            alt="Company logo"
            width={metrics.px}
            height={metrics.px}
            unoptimized
            className="size-full object-contain p-1"
          />
        </span>
      ) : (
        <span
          className={`relative grid shrink-0 place-items-center overflow-hidden shadow-lg transition-transform duration-200 group-hover:-translate-y-0.5 ${metrics.box} ${
            inverse
              ? "shadow-emerald-950/50 ring-1 ring-white/20"
              : "shadow-emerald-700/20 ring-1 ring-emerald-900/10"
          }`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 40 40" className="size-full" fill="none">
            <defs>
              <linearGradient id={bgGradientId} x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor={inverse ? "#14423a" : "#0f352e"} />
                <stop offset="55%" stopColor="#059669" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
              <linearGradient id={pillarGradientId} x1="20" y1="10" x2="20" y2="30" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#d1fae5" />
              </linearGradient>
              <linearGradient id={beamGradientId} x1="6" y1="8" x2="34" y2="34" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#a7f3d0" />
                <stop offset="50%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#6ee7b7" />
              </linearGradient>
            </defs>

            <rect width="40" height="40" rx="11" fill={`url(#${bgGradientId})`} />
            <circle cx="33" cy="7" r="9" fill="#ffffff" fillOpacity="0.08" />
            <rect x="1" y="1" width="38" height="38" rx="10" stroke="#ffffff" strokeOpacity="0.16" />

            <path
              d="M7.5 13.5L20 7.5L32.5 13.5"
              stroke={`url(#${beamGradientId})`}
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect x="7.5" y="14.2" width="25" height="1.9" rx="0.95" fill="#ffffff" fillOpacity="0.92" />

            <rect x="8.5" y="17.2" width="3.1" height="11.8" rx="1.1" fill={`url(#${pillarGradientId})`} fillOpacity="0.86" />
            <rect x="13.45" y="16.8" width="3.1" height="12.2" rx="1.1" fill={`url(#${pillarGradientId})`} fillOpacity="0.94" />
            <rect x="18.45" y="16.2" width="3.1" height="12.8" rx="1.1" fill="#ffffff" />
            <rect x="23.45" y="16.8" width="3.1" height="12.2" rx="1.1" fill={`url(#${pillarGradientId})`} fillOpacity="0.94" />
            <rect x="28.4" y="17.2" width="3.1" height="11.8" rx="1.1" fill={`url(#${pillarGradientId})`} fillOpacity="0.86" />

            <rect x="6.5" y="29.8" width="27" height="2.2" rx="1.1" fill="#ffffff" fillOpacity="0.95" />
            <rect x="9" y="32.7" width="22" height="1.6" rx="0.8" fill="#a7f3d0" fillOpacity="0.85" />
          </svg>
        </span>
      )}

      <span className="flex flex-col leading-none">
        <span className={`inline-flex items-baseline font-bold tracking-[-0.03em] ${metrics.wordmark}`}>
          <span>ainaap</span>
          <span className={`ml-0.5 font-extrabold ${inverse ? "text-emerald-300" : "text-emerald-600"} ${metrics.dot}`}>
            .
          </span>
        </span>
        {showSubtext && (
          <span
            className={`mt-1 text-[9px] font-bold uppercase tracking-[0.22em] ${
              inverse ? "text-emerald-200/80" : "text-slate-400"
            }`}
          >
            Five Pillars
          </span>
        )}
      </span>
    </div>
  );
}
