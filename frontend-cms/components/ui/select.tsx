import type { SelectHTMLAttributes } from "react";
import { cn } from "./cn";

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  controlSize?: "sm" | "md";
  fullWidth?: boolean;
};

const sizes = {
  sm: "h-8 rounded-lg px-2.5 pr-8 text-xs",
  md: "h-[34px] rounded-lg px-3 pr-9 text-sm",
};

export function Select({
  className,
  controlSize = "md",
  fullWidth = true,
  ...props
}: SelectProps) {
  return (
    <select
      className={cn(
        "select-control block appearance-none border border-slate-200 bg-white text-slate-700 outline-none transition-colors hover:border-slate-300 focus:border-brand focus:ring-4 focus:ring-brand/10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400",
        sizes[controlSize],
        fullWidth && "w-full",
        className,
      )}
      {...props}
    />
  );
}
