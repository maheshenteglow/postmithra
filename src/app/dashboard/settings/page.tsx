import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { SettingsForm } from "@/components/dashboard/settings-form";
import { PageHeader } from "@/components/ui/page-header";

export default function SettingsPage() {
  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Workspace account"
        title="Settings"
        description="Manage your profile and account password."
      />
      <SettingsForm />
    </DashboardShell>
  );
}
