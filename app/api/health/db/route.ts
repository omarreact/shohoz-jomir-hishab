import { NextResponse } from "next/server";
import { d1Status } from "@/src/modules/database/d1Mirror";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Data-backend probe for the Firestore -> D1 migration. No document data is returned. */
export async function GET() {
  const status = await d1Status();
  return NextResponse.json(
    { success: true, ...status },
    { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
