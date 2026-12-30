import { CalendarDays, Clapperboard, FileText, ImagePlus, LayoutDashboard, Library, Settings } from "lucide-react";

export const dashboardLinks = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Reel ideas", href: "/dashboard/reels", icon: Clapperboard },
  { label: "Post assistant", href: "/dashboard/posts", icon: FileText },
  { label: "AI poster", href: "/dashboard/poster", icon: ImagePlus },
  { label: "My creations", href: "/dashboard/creations", icon: Library },
  { label: "Calendar", href: "/dashboard/calendar", icon: CalendarDays },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
];
