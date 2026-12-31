import { CalendarDays, Clapperboard, FileText, LayoutDashboard, Library, Settings, Sparkles, Images, Palette, Link2 } from "lucide-react";

export const dashboardLinks = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "AI Content Studio", href: "/dashboard/ai", icon: Sparkles },
  { label: "Reel ideas", href: "/dashboard/reels", icon: Clapperboard },
  { label: "Post assistant", href: "/dashboard/posts", icon: FileText },
  { label: "Poster Designer", href: "/dashboard/poster-designer", icon: Palette },
  { label: "My creations", href: "/dashboard/creations", icon: Library },
  { label: "Media Library", href: "/dashboard/media", icon: Images },
  { label: "Content Calendar", href: "/dashboard/calendar", icon: CalendarDays },
  { label: "Social Accounts", href: "/dashboard/social-accounts", icon: Link2 },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
];
