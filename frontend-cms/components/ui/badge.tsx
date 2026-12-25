import type { HTMLAttributes } from "react";
import { cn } from "./cn";

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  variant?: "default" | "success" | "warning" | "danger" | "neutral";
};

const variants = {
  default: "bg-brand-soft text-brand-hover ring-brand/10",
  success: "bg-[#f2f2f2] text-[#171717] ring-black/10",
  warning: "bg-amber-50 text-amber-700 ring-amber-600/10",
  danger: "bg-rose-50 text-rose-700 ring-rose-600/10",
  neutral: "bg-slate-100 text-slate-600 ring-slate-500/10",
};

export function Badge({
  className,
  variant = "neutral",
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}
