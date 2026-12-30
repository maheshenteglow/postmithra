import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PostMitra — Your Social Content Studio",
  description: "Plan social content for reels, posts, and promotional artwork in one workspace.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
