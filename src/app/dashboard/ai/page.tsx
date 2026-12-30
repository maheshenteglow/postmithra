import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { AIStudio } from "@/components/dashboard/ai-studio";
import { PageHeader } from "@/components/ui/page-header";

export default function AIStudioPage() {
  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Create with AI"
        title="AI Content Studio"
        description="Generate, review, edit, and save social content variations."
      />
      <AIStudio />
    </DashboardShell>
  );
}
