import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { PosterDesigner } from "@/components/dashboard/poster-designer";
import { PageHeader } from "@/components/ui/page-header";

export default async function PosterDesignerPage({
  searchParams,
}: {
  searchParams: Promise<{ creationId?: string }>;
}) {
  const { creationId } = await searchParams;
  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Design and export"
        title="Poster Designer"
        description="Build a social poster from your private images, preview it, export it, and save it with a draft."
      />
      <PosterDesigner initialCreationId={creationId} />
    </DashboardShell>
  );
}
