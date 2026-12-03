import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "pm-input",
        "min-h-11 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100",
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "pm-input min-h-28 resize-y focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100",
        className,
      )}
      {...props}
    />
  );
}
