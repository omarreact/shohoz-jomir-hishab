import { NextRequest, NextResponse } from "next/server";
import { allowRateLimit } from "@/src/modules/security/redisRateLimit";
import { createDocumentWithId, queryAllByEquality } from "@/src/modules/database/serverRead";
import { z } from "zod";

const COLLECTION = "blogComments";

const CommentSchema = z.object({
  blogId: z.string().trim().min(1).max(128),
  name: z.string().trim().min(1).max(80),
  text: z.string().trim().min(1).max(2_000),
});

function clientIp(req: NextRequest): string {
  return req.headers.get("cf-connecting-ip")
    || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || req.headers.get("x-real-ip")
    || "unknown";
}

function toIso(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === "string") return value;
  if (value instanceof Date) return value.toISOString();
  const v = value as { toDate?: () => Date };
  if (typeof v.toDate === "function") return v.toDate().toISOString();
  return null;
}

// GET /api/comments?blogId=xxx — works on Node (Admin SDK) and Workers (REST).
export async function GET(req: NextRequest) {
  const blogId = req.nextUrl.searchParams.get("blogId")?.trim();
  if (!blogId || blogId.length > 128) {
    return NextResponse.json({ error: "blogId is required" }, { status: 400 });
  }
  try {
    const result = await queryAllByEquality(COLLECTION, [{ field: "blogId", value: blogId }]);
    const comments = result.rows.map(({ id, data }) => ({
      id,
      blogId: String(data.blogId ?? blogId),
      name: String(data.name ?? ""),
      text: String(data.text ?? ""),
      createdAt: toIso(data.createdAt),
    }));
    comments.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    return NextResponse.json({ comments }, { status: 200 });
  } catch (error: unknown) {
    console.error("[comments] GET failed", error);
    // Comments are non-essential: degrade to an empty list instead of a 500.
    return NextResponse.json({ comments: [], degraded: true }, { status: 200 });
  }
}

// POST /api/comments — public submit
export async function POST(req: NextRequest) {
  try {
    const ip = clientIp(req).slice(0, 64);
    if (!(await allowRateLimit(`comments:${ip}`, 5, 10 * 60))) {
      return NextResponse.json({ error: "অল্প সময়ে অনেক মন্তব্য পাঠানো হয়েছে।" }, { status: 429 });
    }

    const parsed = CommentSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "মন্তব্যের তথ্য সঠিক নয়।" }, { status: 400 });
    }
    const { blogId, name, text } = parsed.data;
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    // createdAt stays an ISO string, matching existing blogComments documents.
    const status = await createDocumentWithId(COLLECTION, id, { blogId, name, text }, createdAt);
    if (status !== "ok") {
      return NextResponse.json({ error: "মন্তব্য এখন সংরক্ষণ করা যাচ্ছে না।" }, { status: 503 });
    }
    const comment = { id, blogId, name, text, createdAt };
    return NextResponse.json({ comment }, { status: 201 });
  } catch (error: unknown) {
    console.error("[comments] POST failed", error);
    return NextResponse.json({ error: "মন্তব্য সংরক্ষণ করা যায়নি।" }, { status: 500 });
  }
}
