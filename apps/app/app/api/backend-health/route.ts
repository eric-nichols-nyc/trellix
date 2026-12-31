import { NextResponse } from "next/server";
import { z } from "zod";
import { fetchNest } from "@/lib/api/fetch-nest";

const health = z.object({ status: z.literal("ok") });

export async function GET() {
  try {
    const response = await fetchNest("/api/health", {
      signal: AbortSignal.timeout(10_000),
    });
    const payload = response.ok
      ? health.safeParse(await response.json().catch(() => null))
      : null;
    if (!payload?.success) {
      return NextResponse.json(
        { ok: false, error: "Unexpected response from the API health check." },
        { status: 502 }
      );
    }
    return NextResponse.json({ ok: true, backend: payload.data });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not reach the API health endpoint." },
      { status: 503 }
    );
  }
}
