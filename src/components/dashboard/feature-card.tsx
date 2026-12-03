import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";

type Props = {
  title: string;
  description: string;
  href: string;
  icon: LucideIcon;
  iconClass: string;
  iconBg: string;
  tag?: string;
};

export function FeatureCard({ title, description, href, icon: Icon, iconClass, iconBg, tag }: Props) {
  return (
    <Link href={href} className="group pm-card relative flex min-h-[190px] flex-col p-5 transition duration-200 hover:-translate-y-1 hover:shadow-soft focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100">
      {tag && <Badge variant="warning" className="absolute right-4 top-4">{tag}</Badge>}
      <span className={`mb-5 flex h-11 w-11 items-center justify-center rounded-2xl ${iconBg} ${iconClass}`}><Icon size={21}/></span>
      <h3 className="font-display text-base font-bold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-[260px] text-xs leading-relaxed text-muted">{description}</p>
      <span className="mt-auto flex items-center gap-1 pt-5 text-xs font-bold text-brand-600">Create now <ArrowUpRight size={14} className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5"/></span>
    </Link>
  );
}
