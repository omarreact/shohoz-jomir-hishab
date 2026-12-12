import { resyncToD1 } from "@/src/modules/database/d1Resync";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { verifyAdminAuth, verifyStaffAuth } from "@/src/modules/auth/serverAuth";
import { resolveBlogCover } from "@/src/features/blog/blogCovers";
import { getStaticBlogBySlug } from "@/src/features/blog/content/static-posts";
import { blogUpdateSchema } from "@/src/features/blog/adminBlogSchema";
import { adminErrorStatus, protectAdminMutation, recordAdminAudit } from "@/src/modules/security/adminSecurity";
import {
  makeExcerpt,
  sanitizeBlogHtml,
  toPlainText,
} from "@/src/features/blog/sanitizeBlogText";

function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s\u0980-\u09FF-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function cleanBlog(blog: Record<string, unknown>) {
  return {
    ...blog,
    coverImage: resolveBlogCover(typeof blog.coverImage === "string" ? blog.coverImage : null),
    excerpt: toPlainText(String(blog.excerpt ?? "")),
    content: sanitizeBlogHtml(String(blog.content ?? "")),
  };
}

function authError(error: unknown) {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status =
    message === "Unauthorized" ? 401 :
    message === "Account locked" || message === "Account disabled" ? 403 :
    message.startsWith("Forbidden") ? 403 : 500;
  return { message, status };
}

// GET /api/blogs/[id] — published content is public; staff may preview private content
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: rawId } = await params;
  let id = rawId;
  try {
    id = decodeURIComponent(rawId);
  } catch {
    /* keep raw */
  }

  try {
    const staticPost = getStaticBlogBySlug(id);
    if (staticPost) {
      return NextResponse.json({
        success: true,
        data: { blog: cleanBlog({ ...staticPost, comments: [] }) },
      });
    }

    // Cloudflare Workers cannot run the firebase-admin SDK ("Code generation from
    // strings disallowed"), which made /api/blogs/<firestoreId> return 500 and the
    // post page show an error. Use the REST admin client there, like /api/blogs.
    if (process.env.LANDBD_PLATFORM === "cloudflare-workers") {
      const { adminGetFirestoreDocument, adminQueryFirestore, hasFirebaseRestAdminCredentials } =
        await import("@/src/modules/database/firebaseRest");
      if (!hasFirebaseRestAdminCredentials()) {
        return NextResponse.json({ success: false, message: "Not found" }, { status: 404 });
      }
      const restDoc = await adminGetFirestoreDocument(`blogs/${id}`);
      if (!restDoc) {
        return NextResponse.json({ success: false, message: "Not found" }, { status: 404 });
      }
      if (restDoc.status !== "Published") {
        try {
          await verifyStaffAuth(req);
        } catch {
          return NextResponse.json({ success: false, message: "Not found" }, { status: 404 });
        }
      }
      let restComments: Record<string, unknown>[] = [];
      try {
        restComments = await adminQueryFirestore("blogComments", [
          { field: "blogId", op: "EQUAL", value: String(restDoc.id || id) },
        ]);
        restComments.sort(
          (a, b) =>
            new Date(String(b.createdAt || 0)).getTime() -
            new Date(String(a.createdAt || 0)).getTime(),
        );
      } catch {
        restComments = [];
      }
      const blog = cleanBlog({
        ...restDoc,
        id: String(restDoc.id || id),
        comments: restComments,
      });
      return NextResponse.json({ success: true, data: { blog } }, { status: 200 });
    }

    const { collections } = await import("@/src/modules/database/firebaseAdmin");
    const doc = await collections.blogs.doc(id).get();
    if (!doc.exists) {
      return NextResponse.json({ success: false, message: "Not found" }, { status: 404 });
    }

    const blogData = doc.data() as Record<string, any>;
    if (blogData.status !== "Published") {
      try {
        await verifyStaffAuth(req);
      } catch {
        // Deliberately return 404 so private document state is not disclosed.
        return NextResponse.json({ success: false, message: "Not found" }, { status: 404 });
      }
    }

    const commentsSnapshot = await collections.comments.where("blogId", "==", doc.id).get();
    const comments = commentsSnapshot.docs
      .map((c: any) => ({ id: c.id, ...c.data() }))
      .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const blog = cleanBlog({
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
      comments,
    });
    return NextResponse.json({ success: true, data: { blog } }, { status: 200 });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
}

// PUT /api/blogs/[id] — admin update
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    await protectAdminMutation(req, "blog-update", {
      max: 30,
      windowSeconds: 60,
      maxBodyBytes: 1_500_000,
    });
    const actor = await verifyStaffAuth(req);
    const { collections } = await import("@/src/modules/database/firebaseAdmin");
    const body = await req.json();
    const parsed = blogUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Invalid blog data", error: parsed.error.issues },
        { status: 400 },
      );
    }
    const { title, coverImage, category, author, content } = parsed.data;
    const slug = title ? generateSlug(title) : undefined;
    const categorySlug = category ? generateSlug(category) : undefined;
    const cleanedContent = content ? sanitizeBlogHtml(content) : undefined;
    const excerpt = cleanedContent ? makeExcerpt(cleanedContent, 150) : undefined;
    const data: any = {
      ...(title && { title, slug }),
      ...(coverImage !== undefined && { coverImage }),
      ...(category && { category, categorySlug }),
      ...(author && { author }),
      ...(cleanedContent && { content: cleanedContent, excerpt }),
      status: "Published",
      updatedAt: new Date().toISOString(),
    };

    const docRef = collections.blogs.doc(id);
    const docSnap = await docRef.get();
    if (!docSnap.exists) return NextResponse.json({ success: false, message: "Not found" }, { status: 404 });
    await docRef.update(data);
    await resyncToD1("blogs/" + id);
    const updatedDoc = await docRef.get();
    const updatedDocData = updatedDoc.data() as any;
    const blog = cleanBlog({
      id: updatedDoc.id,
      ...updatedDocData,
      createdAt:
        typeof updatedDocData.createdAt?.toDate === "function"
          ? updatedDocData.createdAt.toDate().toISOString()
          : updatedDocData.createdAt,
      updatedAt:
        typeof updatedDocData.updatedAt?.toDate === "function"
          ? updatedDocData.updatedAt.toDate().toISOString()
          : updatedDocData.updatedAt,
    });
    revalidatePath("/", "layout");
    revalidatePath("/blog", "page");
    await recordAdminAudit(req, actor, "blog.update", "blog", id, {
      title: String(updatedDocData.title || ""),
      slug: String(updatedDocData.slug || ""),
    });
    return NextResponse.json({ success: true, data: { blog } }, { status: 200 });
  } catch (error: unknown) {
    const status = adminErrorStatus(error);
    const message =
      status < 500 && error instanceof Error ? error.message : "Request failed";
    return NextResponse.json({ success: false, message }, { status });
  }
}

// DELETE /api/blogs/[id] — admin delete
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    await protectAdminMutation(_req, "blog-delete", { max: 15, windowSeconds: 60 });
    const actor = await verifyAdminAuth(_req);
    const { collections } = await import("@/src/modules/database/firebaseAdmin");
    const docRef = collections.blogs.doc(id);
    const docSnap = await docRef.get();
    if (!docSnap.exists) return NextResponse.json({ success: false, message: "Not found" }, { status: 404 });
    await docRef.delete();
    await resyncToD1("blogs/" + id);
    revalidatePath("/", "layout");
    revalidatePath("/blog", "page");
    await recordAdminAudit(_req, actor, "blog.delete", "blog", id, {
      title: String(docSnap.data()?.title || ""),
    });
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: unknown) {
    const { message, status } = authError(error);
    return NextResponse.json({ success: false, message }, { status });
  }
}
