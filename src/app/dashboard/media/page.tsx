import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { MediaBrowser } from "@/components/dashboard/media-browser";
import { PageHeader } from "@/components/ui/page-header";

export default function MediaLibraryPage() {
  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Your private assets"
        title="Media Library"
        description="Upload, preview, search, and manage images for your social drafts."
      />
      <MediaBrowser showDelete />
    </DashboardShell>
  );
}
