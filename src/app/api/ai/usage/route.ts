import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDatabase } from "@/lib/database";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const total = getDatabase().prepare(`
    SELECT COUNT(*) AS count FROM ai_usage WHERE user_id = ?
  `).get(user.id) as { count: number };
  const successful = getDatabase().prepare(`
    SELECT COUNT(*) AS count FROM ai_usage WHERE user_id = ? AND success = 1
  `).get(user.id) as { count: number };
  const failed = getDatabase().prepare(`
    SELECT COUNT(*) AS count FROM ai_usage WHERE user_id = ? AND success = 0
  `).get(user.id) as { count: number };
  const recent = getDatabase().prepare(`
    SELECT provider, model, operation, tone, length, variations, success, error_code, created_at
    FROM ai_usage
    WHERE user_id = ?
    ORDER BY created_at DESC
    LIMIT 20
  `).all(user.id);

  return NextResponse.json({ total: total.count, successful: successful.count, failed: failed.count, recent });
}
