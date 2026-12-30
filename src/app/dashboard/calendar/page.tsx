import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { PageHeader } from "@/components/ui/page-header";
import { ContentCalendar } from "@/components/dashboard/content-calendar";

export default function CalendarPage() {
  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Plan with PostMitra"
        title="Content calendar"
        description="View and reschedule user-created planning items. Scheduling does not publish content."
      />
      <ContentCalendar />
    </DashboardShell>
  );
}
