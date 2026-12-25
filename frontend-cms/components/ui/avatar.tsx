import type { HTMLAttributes } from "react";
import { cn } from "./cn";

type AvatarProps = HTMLAttributes<HTMLSpanElement> & {
  initials: string;
  size?: "sm" | "md" | "lg";
};

const sizes = {
  sm: "size-8 text-[10px]",
  md: "size-10 text-xs",
  lg: "size-12 text-sm",
};

export function Avatar({
  className,
  initials,
  size = "md",
  ...props
}: AvatarProps) {
  return (
    <span
      aria-label={`Avatar ${initials}`}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-brand-soft font-semibold text-brand-hover ring-2 ring-white",
        sizes[size],
        className,
      )}
      {...props}
    >
      {initials}
    </span>
  );
}
