import { Sidebar } from "./sidebar";
import Link from "next/link";
import { Aperture } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { MobileNavigation } from "./mobile-navigation";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen lg:flex">
      <Sidebar />
      <main className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 border-b border-line bg-white/95 px-4 py-3 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-h-11 items-center justify-between gap-4">
            <Link href="/dashboard" className="flex items-center gap-2.5 lg:hidden">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
                <Aperture size={19} aria-hidden="true" />
              </span>
              <span className="font-display text-base font-extrabold tracking-tight text-ink">PostMitra</span>
            </Link>
            <div className="hidden lg:block">
              <p className="text-xs font-medium text-muted">Your creative workspace</p>
              <p className="font-display text-sm font-bold text-ink">Make something worth sharing.</p>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <Badge variant="muted">Demo workspace</Badge>
              <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">PM</span>
            </div>
          </div>
          <MobileNavigation />
        </header>
        <div className="mx-auto max-w-[1440px] p-4 sm:p-6 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
