import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { PageHeader } from "@/components/ui/page-header";
import { EditCreation } from "@/components/dashboard/edit-creation";

export default async function EditCreationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <DashboardShell>
      <PageHeader eyebrow="Saved draft" title="Edit creation" description="Update this saved brief and keep the original creation record." />
      <EditCreation id={id} />
    </DashboardShell>
  );
}
