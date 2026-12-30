"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Aperture, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type AuthFormProps = {
  mode: "login" | "signup";
};

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const isSignup = mode === "signup";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isSignup ? { name, email, password } : { email, password }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Unable to continue. Please try again.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Unable to reach the authentication service. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#F7F7FC] px-4 py-10 sm:px-6">
      <div className="pointer-events-none absolute -left-28 -top-28 h-80 w-80 rounded-full bg-brand-100/70 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-violet-100/70 blur-3xl" />
      <section className="relative w-full max-w-md rounded-[28px] border border-white bg-white/95 p-6 shadow-card sm:p-8">
        <div className="mb-7 text-center">
          <Link href="/" className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-brand">
            <Aperture size={23} aria-hidden="true" />
          </Link>
          <h1 className="mt-5 font-display text-2xl font-extrabold tracking-tight text-ink">
            {isSignup ? "Create your workspace" : "Welcome back"}
          </h1>
          <p className="mt-2 text-sm text-muted">
            {isSignup ? "Set up your PostMitra account." : "Sign in to continue creating."}
          </p>
        </div>
        <form className="space-y-4" onSubmit={submit} noValidate>
          {isSignup && (
            <label className="block text-sm font-semibold text-ink">
              Name
              <div className="relative mt-2">
                <UserRound className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" size={17} aria-hidden="true" />
                <Input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="pl-10"
                  placeholder="Your name"
                  autoComplete="name"
                  maxLength={80}
                  required
                />
              </div>
            </label>
          )}
          <label className="block text-sm font-semibold text-ink">
            {isSignup ? "Email" : "Email or username"}
            <div className="relative mt-2">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" size={17} aria-hidden="true" />
              <Input
                type={isSignup ? "email" : "text"}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="pl-10"
                placeholder={isSignup ? "you@example.com" : "Email or username"}
                autoComplete="email"
                maxLength={254}
                required
              />
            </div>
          </label>
          <label className="block text-sm font-semibold text-ink">
            Password
            <div className="relative mt-2">
              <LockKeyhole className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" size={17} aria-hidden="true" />
              <Input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="pl-10 pr-11"
                placeholder="At least 8 characters"
                autoComplete={isSignup ? "new-password" : "current-password"}
                maxLength={128}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:bg-brand-50 hover:text-brand-700"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>
          {error && (
            <div role="alert" className="rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? (isSignup ? "Creating account..." : "Signing in...") : (isSignup ? "Create account" : "Sign in")}
            {!loading && <ArrowRight size={15} aria-hidden="true" />}
          </Button>
        </form>
        <p className="mt-6 text-center text-xs text-muted">
          {isSignup ? "Already have an account?" : "New to PostMitra?"}{" "}
          <Link href={isSignup ? "/login" : "/signup"} className="font-bold text-brand-700 hover:text-brand-800">
            {isSignup ? "Sign in" : "Create account"}
          </Link>
        </p>
      </section>
    </main>
  );
}
