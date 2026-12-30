"use client";

import { FormEvent, useEffect, useState } from "react";
import { Eye, EyeOff, LockKeyhole, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type User = { id: string; name: string; email: string };

export function SettingsForm() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [name, setName] = useState("");
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);

  useEffect(() => {
    async function loadProfile() {
      setProfileLoading(true);
      setProfileError("");
      try {
        const response = await fetch("/api/account/profile", { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) {
          setProfileError(data.error || "Unable to load profile.");
          return;
        }
        setUser(data.user);
        setName(data.user.name);
      } catch {
        setProfileError("Unable to reach the server. Please try again.");
      } finally {
        setProfileLoading(false);
      }
    }
    loadProfile();
  }, []);

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    setProfileSaving(true);
    setProfileMessage("");
    setProfileError("");
    try {
      const response = await fetch("/api/account/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await response.json();
      if (!response.ok) {
        setProfileError(data.error || "Unable to update the profile.");
        return;
      }
      setUser(data.user);
      setName(data.user.name);
      setProfileMessage("Profile updated successfully.");
      router.refresh();
    } catch {
      setProfileError("Unable to reach the server. Please try again.");
    } finally {
      setProfileSaving(false);
    }
  }

  async function changePassword(event: FormEvent) {
    event.preventDefault();
    setPasswordSaving(true);
    setPasswordMessage("");
    setPasswordError("");
    try {
      const response = await fetch("/api/account/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmation }),
      });
      const data = await response.json();
      if (!response.ok) {
        setPasswordError(data.error || "Unable to change the password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmation("");
      setPasswordMessage("Password changed successfully.");
    } catch {
      setPasswordError("Unable to reach the server. Please try again.");
    } finally {
      setPasswordSaving(false);
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Card className="p-5 sm:p-7">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <UserRound size={19} aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display font-bold text-ink">Profile</h2>
            <p className="text-xs text-muted">Update your workspace identity.</p>
          </div>
        </div>
        {profileLoading ? (
          <div role="status" className="py-8 text-center text-sm text-muted">Loading profile...</div>
        ) : (
          <form className="space-y-4" onSubmit={saveProfile}>
            <label className="block text-sm font-semibold text-ink">
              Display name
              <Input className="mt-2" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required />
            </label>
            <label className="block text-sm font-semibold text-ink">
              Email
              <Input className="mt-2" value={user?.email || ""} readOnly aria-describedby="email-readonly" />
              <span id="email-readonly" className="mt-1 block text-[11px] font-normal text-muted">Email changes are not included in this phase.</span>
            </label>
            {profileMessage && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-700">{profileMessage}</p>}
            {profileError && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700">{profileError}</p>}
            <Button type="submit" className="w-full" disabled={profileSaving}>{profileSaving ? "Saving..." : "Save profile"}</Button>
          </form>
        )}
      </Card>

      <Card className="p-5 sm:p-7">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <LockKeyhole size={19} aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display font-bold text-ink">Password</h2>
            <p className="text-xs text-muted">Keep your account secure.</p>
          </div>
        </div>
        <form className="space-y-4" onSubmit={changePassword}>
          {([
            ["Current password", currentPassword, setCurrentPassword, "current-password"],
            ["New password", newPassword, setNewPassword, "new-password"],
            ["Confirm new password", confirmation, setConfirmation, "new-password"],
          ] as const).map(([label, value, setValue, autocomplete]) => (
            <label key={label} className="block text-sm font-semibold text-ink">
              {label}
              <div className="relative mt-2">
                <Input
                  type={showPasswords ? "text" : "password"}
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  className="pr-11"
                  autoComplete={autocomplete}
                  maxLength={128}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPasswords((current) => !current)}
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:bg-brand-50"
                  aria-label={showPasswords ? "Hide passwords" : "Show passwords"}
                >
                  {showPasswords ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>
          ))}
          {passwordMessage && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-700">{passwordMessage}</p>}
          {passwordError && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700">{passwordError}</p>}
          <Button type="submit" className="w-full" disabled={passwordSaving}>{passwordSaving ? "Changing password..." : "Change password"}</Button>
        </form>
      </Card>
    </div>
  );
}
