"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Settings, UserRound } from "lucide-react";

type AccountMenuProps = {
  name: string;
  email: string;
};

export function AccountMenu({ name, email }: AccountMenuProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  async function logout() {
    setLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoading(false);
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setOpen(false);
          router.push("/dashboard/settings");
        }}
        className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold text-ink hover:bg-brand-50"
      >
        <Settings size={15} aria-hidden="true" />
        Account settings
      </button>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex min-h-11 items-center gap-2 rounded-xl px-1 text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100"
      >
        <span className="hidden max-w-36 text-right sm:block">
          <span className="block truncate text-xs font-bold text-ink">{name}</span>
          <span className="block truncate text-[10px] text-muted">{email}</span>
        </span>
        <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
          {initials || <UserRound size={16} />}
        </span>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] w-56 rounded-2xl border border-line bg-white p-2 shadow-card"
        >
          <div className="border-b border-line px-3 py-2">
            <p className="truncate text-xs font-bold text-ink">{name}</p>
            <p className="mt-0.5 truncate text-[10px] text-muted">{email}</p>
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={logout}
            disabled={loading}
            className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold text-ink hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <LogOut size={15} aria-hidden="true" />
            {loading ? "Signing out..." : "Sign out"}
          </button>
        </div>
      )}
    </div>
  );
}
