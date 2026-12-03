import { Clapperboard, FileText, ImagePlus, LayoutDashboard } from "lucide-react";

export const dashboardLinks = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Reel ideas", href: "/dashboard/reels", icon: Clapperboard },
  { label: "Post assistant", href: "/dashboard/posts", icon: FileText },
  { label: "AI poster", href: "/dashboard/poster", icon: ImagePlus },
];
