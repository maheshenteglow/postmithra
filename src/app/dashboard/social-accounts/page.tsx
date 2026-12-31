import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { SocialAccountsManager } from "@/components/dashboard/social-accounts-manager";
import { PageHeader } from "@/components/ui/page-header";

export default function SocialAccountsPage() {
  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Connections"
        title="Social Accounts"
        description="Connect and manage authorized Meta and LinkedIn identities."
      />
      <SocialAccountsManager />
    </DashboardShell>
  );
}
