import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: ButtonVariant;
};

export type AvatarProps = {
  name: string;
  photoUrl?: string | null | undefined;
  className?: string;
};

export type BrandProps = {
  inverse?: boolean;
  showSubtext?: boolean;
  size?: "sm" | "md" | "lg";
  logoUrl?: string | null;
};
