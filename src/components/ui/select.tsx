import type { SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "pm-input min-h-11 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100",
        className,
      )}
      {...props}
    />
  );
}
