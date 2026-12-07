"use client";

import { useState } from "react";
import { BLOG_DEFAULT_COVER, resolveBlogCover } from "@/src/features/blog/blogCovers";

type BlogCoverImageProps = {
  src: string | null | undefined;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
};

/**
 * <img> for blog covers. Resolves remote/expiring cover URLs to local copies and,
 * if the image still fails to load at runtime, swaps in the branded default cover.
 */
export default function BlogCoverImage({ src, alt, className, loading = "lazy" }: BlogCoverImageProps) {
  const resolved = resolveBlogCover(src);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const current = failedSrc === resolved ? BLOG_DEFAULT_COVER : resolved;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={current}
      alt={alt}
      loading={loading}
      decoding="async"
      className={className}
      onError={() => {
        if (current !== BLOG_DEFAULT_COVER) setFailedSrc(resolved);
      }}
    />
  );
}
