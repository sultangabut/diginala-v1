import type { ButtonHTMLAttributes } from "react";
import { cn } from "./cn";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?:
    | "primary"
    | "secondary"
    | "outline"
    | "ghost"
    | "danger"
    | "danger-ghost";
  size?: "sm" | "md" | "lg" | "icon";
};

const variants = {
  primary: "bg-brand text-white shadow-sm hover:bg-brand-hover",
  secondary: "bg-slate-100 text-slate-800 hover:bg-slate-200",
  outline:
    "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
  ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-950",
  danger: "bg-rose-600 text-white shadow-sm hover:bg-rose-700",
  "danger-ghost":
    "border-0 bg-transparent text-rose-600 shadow-none hover:border-0 hover:bg-transparent hover:text-rose-700 hover:shadow-none",
};

const sizes = {
  sm: "h-8 rounded-lg px-2.5 text-xs",
  md: "h-[34px] rounded-lg px-3 text-sm",
  lg: "h-[34px] rounded-lg px-4 text-sm",
  icon: "size-[34px] rounded-lg",
};

export function Button({
  className,
  variant = "primary",
  size = "md",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}
