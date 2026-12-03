"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { dashboardLinks } from "./navigation-links";

export function MobileNavigation() {
  const pathname = usePathname();

  return (
    <nav aria-label="Dashboard navigation" className="mt-3 flex gap-1 overflow-x-auto pb-0.5 lg:hidden">
      {dashboardLinks.map(({ label, href }) => {
        const active = pathname === href || (href !== "/dashboard" && pathname.startsWith(href));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition",
              active ? "bg-brand-50 text-brand-700" : "text-slate-500 hover:bg-slate-50 hover:text-ink",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
