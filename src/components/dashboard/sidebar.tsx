"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Aperture,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { dashboardLinks } from "./navigation-links";

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden min-h-screen w-[252px] shrink-0 flex-col border-r border-line bg-white px-4 py-5 lg:flex">
      <Link href="/dashboard" className="mb-9 flex items-center gap-3 px-2">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-200">
          <Aperture size={22} strokeWidth={2.4} />
        </span>
        <span>
          <span className="block font-display text-xl font-extrabold tracking-tight text-ink">PostMitra</span>
          <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">AI content studio</span>
        </span>
      </Link>

      <div className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Workspace</div>
      <nav aria-label="Dashboard navigation" className="space-y-1">
        {dashboardLinks.map(({ label, href, icon: Icon }) => {
          const active = pathname === href || (href !== "/dashboard" && pathname.startsWith(href));
          return (
            <Link key={href} href={href} className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition",
              active ? "bg-brand-50 text-brand-700" : "text-slate-500 hover:bg-slate-50 hover:text-ink"
            )} aria-current={active ? "page" : undefined}>
              <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto rounded-2xl border border-brand-100 bg-brand-50/70 p-4">
        <p className="text-xs font-bold text-ink">Your creative workspace</p>
        <p className="mt-1 text-xs leading-5 text-muted">Generate copy, manage private images, and keep drafts ready to edit.</p>
      </div>
    </aside>
  );
}
