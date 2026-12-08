/** @jest-environment node */
jest.mock("server-only", () => ({}));
jest.mock("@/src/modules/database/serverRead", () => ({
  readDocument: jest.fn(),
  queryFirstByEquality: jest.fn(),
}));

import { queryFirstByEquality, readDocument } from "@/src/modules/database/serverRead";
import { STATIC_BLOG_POSTS } from "@/src/features/blog/content/static-posts";
import { __resetBlogPostLookupCache, blogPostSlugFromPath, decodeBlogParam, lookupBlogPost } from "./blogPostLookup";

const readMock = readDocument as jest.Mock;
const queryMock = queryFirstByEquality as jest.Mock;

beforeEach(() => {
  __resetBlogPostLookupCache();
  readMock.mockReset();
  queryMock.mockReset();
});

describe("blogPostSlugFromPath", () => {
  it("matches only /blog/<category>/<slug>", () => {
    expect(blogPostSlugFromPath("/blog/land-law/x")).toBe("x");
    expect(blogPostSlugFromPath("/blog/land-law/x/")).toBe("x");
    expect(blogPostSlugFromPath("/blog")).toBeNull();
    expect(blogPostSlugFromPath("/blog/land-law")).toBeNull();
    expect(blogPostSlugFromPath("/blog/a/b/c")).toBeNull();
    expect(blogPostSlugFromPath("/admin/blog/edit/x")).toBeNull();
  });
  it("decodes encoded Bangla slugs", () => {
    expect(decodeBlogParam(encodeURIComponent("জমি-খারিজ"))).toBe("জমি-খারিজ");
  });
});

describe("lookupBlogPost", () => {
  it("finds static posts without touching Firestore", async () => {
    const post = STATIC_BLOG_POSTS[0];
    await expect(lookupBlogPost(post.slug)).resolves.toMatchObject({ state: "found" });
    expect(readMock).not.toHaveBeenCalled();
  });

  it("reports missing when neither id nor slug exists, and caches it", async () => {
    readMock.mockResolvedValue({ status: "ok", data: null });
    queryMock.mockResolvedValue({ status: "ok", data: null });
    await expect(lookupBlogPost("x")).resolves.toEqual({ state: "missing" });
    await expect(lookupBlogPost("x")).resolves.toEqual({ state: "missing" });
    expect(readMock).toHaveBeenCalledTimes(1);
  });

  it("finds Firestore posts by slug", async () => {
    readMock.mockResolvedValue({ status: "ok", data: null });
    queryMock.mockResolvedValue({ status: "ok", data: { title: "T", excerpt: "E" } });
    await expect(lookupBlogPost("some-slug")).resolves.toEqual({ state: "found", title: "T", excerpt: "E" });
  });

  it("never claims missing when the store is unavailable or throws, and does not cache it", async () => {
    readMock.mockResolvedValueOnce({ status: "unavailable", data: null });
    await expect(lookupBlogPost("y")).resolves.toEqual({ state: "unknown" });
    readMock.mockRejectedValueOnce(new Error("network"));
    await expect(lookupBlogPost("y")).resolves.toEqual({ state: "unknown" });
    expect(readMock).toHaveBeenCalledTimes(2);
  });

  it("treats unsafe keys as missing", async () => {
    await expect(lookupBlogPost("a/b")).resolves.toEqual({ state: "missing" });
    expect(readMock).not.toHaveBeenCalled();
  });
});
