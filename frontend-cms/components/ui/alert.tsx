import type { HTMLAttributes } from "react";
import { cn } from "./cn";

type AlertProps = HTMLAttributes<HTMLDivElement> & {
  variant?: "info" | "success" | "warning" | "danger";
};

const variants = {
  info: "border-sky-200 bg-sky-50 text-sky-900",
  success: "border-[#d4d4d4] bg-[#fafafa] text-[#111111]",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  danger: "border-rose-200 bg-rose-50 text-rose-900",
};

export function Alert({
  className,
  variant = "info",
  ...props
}: AlertProps) {
  return (
    <div
      role="status"
      className={cn("rounded-lg border px-3.5 py-3 text-sm", variants[variant], className)}
      {...props}
    />
  );
}
