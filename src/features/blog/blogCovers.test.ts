import { BLOG_DEFAULT_COVER, isFacebookCdnUrl, resolveBlogCover } from "./blogCovers";
import { STATIC_BLOG_POSTS } from "./content/static-posts";
import fs from "node:fs";
import path from "node:path";

describe("resolveBlogCover", () => {
  it("falls back to the branded default for missing covers", () => {
    expect(resolveBlogCover(null)).toBe(BLOG_DEFAULT_COVER);
    expect(resolveBlogCover(undefined)).toBe(BLOG_DEFAULT_COVER);
    expect(resolveBlogCover("  ")).toBe(BLOG_DEFAULT_COVER);
  });

  it("replaces expiring Facebook CDN covers with the branded default", () => {
    const fb =
      "https://scontent.fdac1-2.fna.fbcdn.net/v/t39.30808-6/492346126_1188136606657032_n.jpg?stp=dst-webp&oe=6A93C3F5";
    expect(isFacebookCdnUrl(fb)).toBe(true);
    expect(resolveBlogCover(fb)).toBe(BLOG_DEFAULT_COVER);
    expect(resolveBlogCover("https://fbcdn.net/x.jpg")).toBe(BLOG_DEFAULT_COVER);
  });

  it("replaces the dead Unsplash stock photo with the branded default", () => {
    expect(
      resolveBlogCover("https://images.unsplash.com/photo-1582407947309-af98d55d4f70?q=80&w=1200"),
    ).toBe(BLOG_DEFAULT_COVER);
  });

  it("maps known Unsplash stock photos to local copies", () => {
    expect(resolveBlogCover("https://images.unsplash.com/photo-1500382017468-9049fed747ef?q=80")).toBe(
      "/blog/covers/cover-field-sunset.webp",
    );
  });

  it("leaves other URLs and local paths unchanged", () => {
    expect(resolveBlogCover("/blog/covers/cover-brick-house.webp")).toBe("/blog/covers/cover-brick-house.webp");
    expect(resolveBlogCover("https://res.cloudinary.com/demo/image/upload/a.jpg")).toBe(
      "https://res.cloudinary.com/demo/image/upload/a.jpg",
    );
    expect(isFacebookCdnUrl("https://evilfbcdn.net.example.com/x")).toBe(false);
  });

  it("every static post cover is a local file that exists in public/", () => {
    for (const post of STATIC_BLOG_POSTS) {
      expect(post.coverImage.startsWith("/blog/covers/")).toBe(true);
      expect(fs.existsSync(path.join(process.cwd(), "public", post.coverImage))).toBe(true);
    }
    expect(fs.existsSync(path.join(process.cwd(), "public", BLOG_DEFAULT_COVER))).toBe(true);
  });
});
