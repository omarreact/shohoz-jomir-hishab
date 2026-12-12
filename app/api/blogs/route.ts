import { resyncToD1 } from "@/src/modules/database/d1Resync";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { verifyStaffAuth } from "@/src/modules/auth/serverAuth";
import { resolveBlogCover } from "@/src/features/blog/blogCovers";
import { STATIC_BLOG_POSTS, getStaticBlogBySlug } from "@/src/features/blog/content/static-posts";
import { blogWriteSchema } from "@/src/features/blog/adminBlogSchema";
import { adminErrorStatus, protectAdminMutation, recordAdminAudit } from "@/src/modules/security/adminSecurity";
import {
  makeExcerpt,
  sanitizeBlogHtml,
  toPlainText,
} from "@/src/features/blog/sanitizeBlogText";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s\u0980-\u09FF-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function json(data: unknown, status = 200, requestId?: string) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "Content-Type": "application/json; charset=utf-8",
      ...(requestId ? { "X-Request-Id": requestId } : {}),
    },
  });
}

function jsonError(message: string, status = 500, requestId?: string) {
  return json(
    {
      success: false,
      message: message || "Internal server error",
      ...(requestId ? { requestId } : {}),
    },
    status,
    requestId,
  );
}

function cleanListItem(b: {
  id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  content?: string;
  coverImage?: string | null;
  author?: string;
  category?: string;
  categorySlug?: string;
  status?: string;
  readingTime?: string | null;
  createdAt?: string;
  updatedAt?: string;
  tags?: string[];
  comments?: unknown[];
}) {
  return {
    ...b,
    coverImage: resolveBlogCover(b.coverImage),
    excerpt: toPlainText(b.excerpt || ""),
    content: b.content !== undefined ? sanitizeBlogHtml(b.content) : undefined,
  };
}

function staticAsListItem(p: (typeof STATIC_BLOG_POSTS)[number]) {
  return cleanListItem({
    id: p.id,
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt,
    coverImage: p.coverImage,
    author: p.author,
    category: p.category,
    categorySlug: p.categorySlug,
    status: p.status,
    readingTime: p.readingTime,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  });
}

// GET /api/blogs — public list, or a published blog by ?slug=xxx
export async function GET(req: NextRequest) {
  const requestId = req.headers.get("x-request-id") || crypto.randomUUID();
  try {
    const { searchParams } = req.nextUrl;
    const slug = searchParams.get("slug");

    if (slug) {
      const staticPost = getStaticBlogBySlug(slug);
      if (staticPost) {
        return json(
          {
            success: true,
            data: { blog: cleanListItem({ ...staticPost, comments: [] }) },
          },
          200,
          requestId,
        );
      }

      if (process.env.LANDBD_PLATFORM === "cloudflare-workers") {
        const { adminQueryFirestore, hasFirebaseRestAdminCredentials } = await import(
          "@/src/modules/database/firebaseRest"
        );
        if (!hasFirebaseRestAdminCredentials()) return jsonError("Not found", 404, requestId);
        const blogs = await adminQueryFirestore(
          "blogs",
          [
            { field: "slug", op: "EQUAL", value: slug },
            { field: "status", op: "EQUAL", value: "Published" },
          ],
          1,
        );
        const blogData = blogs[0];
        if (!blogData) return jsonError("Not found", 404, requestId);
        const comments = await adminQueryFirestore("blogComments", [
          { field: "blogId", op: "EQUAL", value: blogData.id },
        ]);
        comments.sort(
          (a, b) =>
            new Date(String(b.createdAt || 0)).getTime() -
            new Date(String(a.createdAt || 0)).getTime(),
        );
        return json(
          {
            success: true,
            data: {
              blog: cleanListItem({
                ...(blogData as any),
                comments,
              }),
            },
          },
          200,
          requestId,
        );
      }

      const { collections } = await import("@/src/modules/database/firebaseAdmin");
      const snapshot = await collections.blogs
        .where("slug", "==", slug)
        .where("status", "==", "Published")
        .limit(1)
        .get();
      if (snapshot.empty) return jsonError("Not found", 404, requestId);
      const doc = snapshot.docs[0];
      const blogData = doc.data();
      const commentsSnapshot = await collections.comments.where("blogId", "==", doc.id).get();
      const comments = commentsSnapshot.docs
        .map((c: any) => ({ id: c.id, ...c.data() }))
        .sort(
          (a: any, b: any) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
      return json(
        {
          success: true,
          data: {
            blog: cleanListItem({
              id: doc.id,
              ...blogData,
              comments,
            } as any),
          },
        },
        200,
        requestId,
      );
    }

    let firestoreBlogs: ReturnType<typeof staticAsListItem>[] = [];
    try {
      if (process.env.LANDBD_PLATFORM === "cloudflare-workers") {
        const { adminQueryFirestore, hasFirebaseRestAdminCredentials } = await import(
          "@/src/modules/database/firebaseRest"
        );
        if (hasFirebaseRestAdminCredentials()) {
          const docs = await adminQueryFirestore("blogs", [
            { field: "status", op: "EQUAL", value: "Published" },
          ]);
          firestoreBlogs = docs.map((data: any) =>
            cleanListItem({
              id: String(data.id || ""),
              title: String(data.title || ""),
              slug: String(data.slug || ""),
              excerpt: typeof data.excerpt === "string" ? data.excerpt : "",
              coverImage: typeof data.coverImage === "string" ? data.coverImage : null,
              author: typeof data.author === "string" ? data.author : "",
              category: typeof data.category === "string" ? data.category : "",
              categorySlug: typeof data.categorySlug === "string" ? data.categorySlug : "",
              status: typeof data.status === "string" ? data.status : "Published",
              readingTime: typeof data.readingTime === "string" ? data.readingTime : null,
              createdAt: typeof data.createdAt === "string" ? data.createdAt : "",
              updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : "",
            }),
          );
        }
      } else {
        const { collections } = await import("@/src/modules/database/firebaseAdmin");
        const snapshot = await collections.blogs.where("status", "==", "Published").get();
        firestoreBlogs = snapshot.docs.map((doc: any) => {
          const data = doc.data();
          return cleanListItem({
            id: doc.id,
            title: data.title,
            slug: data.slug,
            excerpt: data.excerpt,
            coverImage: data.coverImage,
            author: data.author,
            category: data.category,
            categorySlug: data.categorySlug,
            status: data.status,
            readingTime: data.readingTime,
            createdAt:
              typeof data.createdAt?.toDate === "function"
                ? data.createdAt.toDate().toISOString()
                : data.createdAt,
            updatedAt:
              typeof data.updatedAt?.toDate === "function"
                ? data.updatedAt.toDate().toISOString()
                : data.updatedAt,
          });
        });
      }
    } catch (fbError) {
      console.warn("Firestore blogs unavailable, serving static only:", fbError);
    }

    const staticList = STATIC_BLOG_POSTS
      .filter((p) => p.status === "Published")
      .map(staticAsListItem);

    const firestoreSlugs = new Set(firestoreBlogs.map((b) => b.slug));
    const merged = [
      ...staticList.filter((item) => !firestoreSlugs.has(item.slug)),
      ...firestoreBlogs,
    ].sort(
      (a, b) =>
        new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime(),
    );

    return json({ success: true, data: { blogs: merged } }, 200, requestId);
  } catch (error: any) {
    console.error("GET /api/blogs failed:", { requestId, error });
    const staticList = STATIC_BLOG_POSTS
      .filter((p) => p.status === "Published")
      .map(staticAsListItem);
    return json({ success: true, data: { blogs: staticList } }, 200, requestId);
  }
}

// POST /api/blogs — admin create
export async function POST(req: NextRequest) {
  const requestId = req.headers.get("x-request-id") || crypto.randomUUID();
  try {
    await protectAdminMutation(req, "blog-create", {
      max: 20,
      windowSeconds: 60,
      maxBodyBytes: 1_500_000,
    });
    const actor = await verifyStaffAuth(req);
    const { collections } = await import("@/src/modules/database/firebaseAdmin");

    let body: any;
    try {
      body = await req.json();
    } catch {
      return jsonError("Request body must be valid JSON", 400, requestId);
    }

    const parsed = blogWriteSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Invalid blog data", 400, requestId);
    }

    const { title, coverImage, category, author, content } = parsed.data;
    const cleanedContent = sanitizeBlogHtml(content);
    const slug = generateSlug(title) || `post-${Date.now()}`;
    if (!slug) return jsonError("A valid title is required to generate the blog slug", 400, requestId);

    const existingSnapshot = await collections.blogs.where("slug", "==", slug).limit(1).get();
    if (!existingSnapshot.empty) return jsonError("A blog with this title already exists", 409, requestId);

    const categoryValue = category;
    const authorValue = author;
    const excerpt = makeExcerpt(cleanedContent, 150);
    const now = new Date().toISOString();
    const data = {
      title,
      slug,
      excerpt,
      content: cleanedContent,
      coverImage: coverImage || null,
      author: authorValue,
      category: categoryValue,
      categorySlug: generateSlug(categoryValue || "general") || "general",
      status: "Published",
      createdAt: now,
      updatedAt: now,
    };

    const ref = await collections.blogs.add(data);
    const doc = await ref.get();
    await resyncToD1("blogs/" + ref.id);
    const blogData = doc.data() as any;
    const blog = cleanListItem({
      id: doc.id,
      ...blogData,
      createdAt:
        typeof blogData.createdAt?.toDate === "function"
          ? blogData.createdAt.toDate().toISOString()
          : blogData.createdAt,
      updatedAt:
        typeof blogData.updatedAt?.toDate === "function"
          ? blogData.updatedAt.toDate().toISOString()
          : blogData.updatedAt,
    });
    revalidatePath("/", "layout");
    revalidatePath("/blog", "page");
    await recordAdminAudit(req, actor, "blog.create", "blog", ref.id, {
      title: data.title,
      slug: data.slug,
    });
    return json({ success: true, data: { blog } }, 201, requestId);
  } catch (error: any) {
    console.error("POST /api/blogs failed:", { requestId, error });
    const status = adminErrorStatus(error);
    return jsonError(
      status < 500 && error instanceof Error ? error.message : "Failed to create blog",
      status,
      requestId,
    );
  }
}
