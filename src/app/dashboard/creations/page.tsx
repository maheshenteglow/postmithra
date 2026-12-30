import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { PageHeader } from "@/components/ui/page-header";
import { CreationLibrary } from "@/components/dashboard/creation-library";

export default function CreationsPage() {
  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Saved with PostMitra"
        title="My creations"
        description="Review and manage the content drafts saved in your workspace."
      />
      <CreationLibrary />
    </DashboardShell>
  );
}
