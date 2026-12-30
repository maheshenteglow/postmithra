import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { aiProviderConfig } from "@/lib/ai-provider";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const config = aiProviderConfig();
  return NextResponse.json({
    configured: config.configured,
    provider: config.provider,
    model: config.configured ? config.model : null,
  });
}
