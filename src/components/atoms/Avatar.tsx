import Image from "next/image";
import type { AvatarProps } from "./types";

export function Avatar({ name, photoUrl, className = "" }: AvatarProps) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "A";
  if (photoUrl) {
    const photoPath = photoUrl.startsWith("/uploads/profile-photos/")
      ? `/api/profile-photo/${encodeURIComponent(photoUrl.split("/").at(-1) ?? "")}`
      : photoUrl;
    return (
      <Image
        src={photoPath}
        alt={`${name} profile`}
        width={64}
        height={64}
        unoptimized
        className={`inline-flex size-10 shrink-0 rounded-full bg-slate-100 object-cover ring-4 ring-white ${className}`}
      />
    );
  }
  return (
    <span className={`inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-semibold text-emerald-800 ring-4 ring-white ${className}`} aria-label={name}>
      {initials}
    </span>
  );
}
