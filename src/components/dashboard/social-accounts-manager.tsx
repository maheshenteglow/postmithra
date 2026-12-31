"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type Account = {
  id: string;
  provider: "meta" | "linkedin";
  provider_account_id: string;
  account_name: string;
  account_type: string;
  token_expires_at: number | null;
  scopes: string;
  connection_status: "connected" | "expired" | "revoked" | "disconnected";
  connected_at: number;
  updated_at: number;
  permissions: string[];
};

const accountLabels: Record<string, string> = {
  facebook_page: "Facebook Page",
  instagram_professional: "Instagram Professional",
  linkedin_member: "LinkedIn Member",
  linkedin_organization: "LinkedIn Organization",
};

export function SocialAccountsManager() {
  const searchParams = useSearchParams();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/social/accounts", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load social accounts.");
      setAccounts(data.accounts || []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load social accounts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  useEffect(() => {
    const oauth = searchParams.get("oauth");
    const provider = searchParams.get("provider");
    if (oauth === "connected") {
      setMessage(`${provider === "linkedin" ? "LinkedIn" : "Meta"} account connection completed.`);
    } else if (oauth === "cancelled") {
      setMessage("Authorization was cancelled.");
    } else if (oauth === "no-accounts") {
      setError("No eligible account identities were returned. Check the provider permissions and account type.");
    } else if (oauth === "ownership-error") {
      setError("The authorization belonged to a different PostMitra account.");
    } else if (oauth === "error" || oauth === "missing-code") {
      setError("OAuth authorization could not be completed.");
    }
  }, [searchParams]);

  async function connect(provider: "meta" | "linkedin") {
    setBusy(provider);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/social/providers/${provider}/connect`, {
        method: "POST",
        credentials: "same-origin",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to start authorization.");
      window.location.assign(data.authorizationUrl);
    } catch (connectError) {
      setError(connectError instanceof Error ? connectError.message : "Unable to start authorization.");
      setBusy("");
    }
  }

  async function disconnect(id: string) {
    setBusy(id);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/social/accounts/${id}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to disconnect the account.");
      setMessage("Social account disconnected.");
      await loadAccounts();
    } catch (disconnectError) {
      setError(disconnectError instanceof Error ? disconnectError.message : "Unable to disconnect the account.");
    } finally {
      setBusy("");
    }
  }

  async function refresh(id: string) {
    setBusy(id);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/social/accounts/${id}/refresh`, {
        method: "POST",
        credentials: "same-origin",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to refresh the account.");
      setMessage("Social account refreshed.");
      await loadAccounts();
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : "Unable to refresh the account.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-6">
      {message ? (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</div>
      ) : null}
      {error ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <div className="space-y-4">
            <div>
              <p className="text-sm font-bold text-ink">Meta</p>
              <p className="mt-1 text-xs leading-5 text-muted">Facebook Pages and eligible Instagram Professional accounts.</p>
            </div>
            <Button type="button" onClick={() => connect("meta")} disabled={busy === "meta"}>
              {busy === "meta" ? "Opening Meta..." : "Connect Meta"}
            </Button>
          </div>
        </Card>
        <Card>
          <div className="space-y-4">
            <div>
              <p className="text-sm font-bold text-ink">LinkedIn</p>
              <p className="mt-1 text-xs leading-5 text-muted">LinkedIn member identity and organization identities where authorized.</p>
            </div>
            <Button type="button" variant="outline" onClick={() => connect("linkedin")} disabled={busy === "linkedin"}>
              {busy === "linkedin" ? "Opening LinkedIn..." : "Connect LinkedIn"}
            </Button>
          </div>
        </Card>
      </div>

      <section aria-labelledby="connected-accounts">
        <h2 id="connected-accounts" className="mb-3 text-lg font-bold text-ink">Connected accounts</h2>
        {loading ? (
          <Card><p className="text-sm text-muted">Loading social accounts...</p></Card>
        ) : accounts.length === 0 ? (
          <Card>
            <p className="text-sm font-semibold text-ink">No social accounts connected</p>
            <p className="mt-1 text-sm text-muted">Connect Meta or LinkedIn when provider credentials are configured.</p>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {accounts.map((account) => {
              const expiry = account.token_expires_at
                ? new Date(account.token_expires_at).toLocaleString()
                : "No expiry reported";
              return (
                <Card key={account.id}>
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-bold text-ink">{account.account_name}</p>
                        <p className="mt-1 text-xs text-muted">{accountLabels[account.account_type] || account.account_type}</p>
                      </div>
                      <Badge variant={account.connection_status === "connected" ? "success" : "warning"}>
                        {account.connection_status}
                      </Badge>
                    </div>
                    <div className="space-y-1 text-xs text-muted">
                      <p>Provider: {account.provider === "meta" ? "Meta" : "LinkedIn"}</p>
                      <p>Token expiry: {expiry}</p>
                      <p>Permissions: {account.permissions.length ? account.permissions.join(", ") : "Not reported"}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" variant="outline" onClick={() => refresh(account.id)} disabled={busy === account.id}>
                        Refresh
                      </Button>
                      <Button type="button" variant="ghost" onClick={() => disconnect(account.id)} disabled={busy === account.id}>
                        Disconnect
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
