/**
 * firebase-admin (and its Firestore/gRPC dependencies) must NOT be imported at
 * module scope: on Cloudflare Workers that import throws
 * "EvalError: Code generation from strings disallowed", which crashed every route
 * importing this file (/api/mouza-map/download and /retrieve answered
 * Cloudflare error 1101). The Firebase SDK is loaded only on the firebase path.
 */

export type MouzaPdfStorageProvider = "cloudflare" | "firebase" | "vercel";

export type MouzaPdfMetadata = {
  pathname: string;
  size?: number;
};

export type MouzaPdfObject = {
  pathname: string;
  stream: ReadableStream<Uint8Array>;
  size: number;
  contentType: string;
};

type R2HeadLike = {
  size: number;
};

type R2ObjectBodyLike = {
  body: ReadableStream<Uint8Array>;
  size: number;
  httpMetadata?: {
    contentType?: string;
  };
};

type R2BucketLike = {
  head(key: string): Promise<R2HeadLike | null>;
  get(key: string): Promise<R2ObjectBodyLike | null>;
  put(
    key: string,
    value: Uint8Array | ArrayBuffer | ReadableStream<Uint8Array> | string,
    options?: {
      httpMetadata?: {
        contentType?: string;
        cacheControl?: string;
      };
    },
  ): Promise<unknown>;
};

function firebaseConfig(): Record<string, unknown> | null {
  const raw = process.env.FIREBASE_CONFIG;
  if (!raw) return null;

  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function firebaseStorageBucketName(): string | undefined {
  const config = firebaseConfig();
  const fromConfig =
    typeof config?.storageBucket === "string" ? config.storageBucket : undefined;

  return (
    process.env.FIREBASE_STORAGE_BUCKET ||
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    fromConfig
  );
}

export function mouzaPdfStorageProvider(): MouzaPdfStorageProvider {
  const configured = process.env.LAND_EXPORT_STORAGE_PROVIDER?.trim().toLowerCase();

  if (
    configured === "cloudflare" ||
    configured === "firebase" ||
    configured === "vercel"
  ) {
    return configured;
  }

  if (process.env.VERCEL) {
    return "vercel";
  }

  if (process.env.K_SERVICE || process.env.K_REVISION) {
    return "firebase";
  }

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    return "vercel";
  }

  return "firebase";
}

async function cloudflareBucket(): Promise<R2BucketLike> {
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const env = getCloudflareContext().env as unknown as {
    LANDBD_FILES?: R2BucketLike;
  };

  if (!env.LANDBD_FILES) {
    throw new Error("LANDBD_FILES R2 binding is not configured");
  }

  return env.LANDBD_FILES;
}

async function firebaseBucket() {
  await import("@/src/modules/database/firebaseAdmin");
  const { getStorage } = await import("firebase-admin/storage");
  const name = firebaseStorageBucketName();
  const storage = getStorage();
  return name ? storage.bucket(name) : storage.bucket();
}

export async function getMouzaPdfMetadata(
  pathname: string,
): Promise<MouzaPdfMetadata | null> {
  const provider = mouzaPdfStorageProvider();

  if (provider === "cloudflare") {
    const meta = await (await cloudflareBucket()).head(pathname);
    return meta ? { pathname, size: meta.size } : null;
  }

  if (provider === "vercel") {
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) return null;

    const { head } = await import("@vercel/blob");
    try {
      const meta = await head(pathname, { token });
      if (!meta) return null;
      return {
        pathname,
        size: typeof meta.size === "number" ? meta.size : undefined,
      };
    } catch {
      return null;
    }
  }

  const file = (await firebaseBucket()).file(pathname);
  const [exists] = await file.exists();
  if (!exists) return null;

  const [metadata] = await file.getMetadata();
  const parsedSize = Number(metadata.size);

  return {
    pathname,
    size: Number.isFinite(parsedSize) ? parsedSize : undefined,
  };
}

export async function putMouzaPdf(
  pathname: string,
  body: Buffer,
  cacheAgeSeconds: number,
): Promise<void> {
  const provider = mouzaPdfStorageProvider();

  if (provider === "cloudflare") {
    await (await cloudflareBucket()).put(pathname, body, {
      httpMetadata: {
        contentType: "application/pdf",
        cacheControl: `private, max-age=${cacheAgeSeconds}`,
      },
    });
    return;
  }

  if (provider === "vercel") {
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) {
      throw new Error("BLOB_READ_WRITE_TOKEN is not configured");
    }

    const { put } = await import("@vercel/blob");
    await put(pathname, body, {
      access: "private",
      addRandomSuffix: false,
      contentType: "application/pdf",
      cacheControlMaxAge: cacheAgeSeconds,
      multipart: true,
      token,
    });
    return;
  }

  await (await firebaseBucket()).file(pathname).save(body, {
    resumable: body.length >= 5 * 1024 * 1024,
    metadata: {
      contentType: "application/pdf",
      cacheControl: `private, max-age=${cacheAgeSeconds}`,
    },
  });
}

export async function getMouzaPdf(
  pathname: string,
): Promise<MouzaPdfObject | null> {
  const provider = mouzaPdfStorageProvider();

  if (provider === "cloudflare") {
    const result = await (await cloudflareBucket()).get(pathname);
    if (!result) return null;

    return {
      pathname,
      stream: result.body,
      size: result.size,
      contentType: result.httpMetadata?.contentType || "application/pdf",
    };
  }

  if (provider === "vercel") {
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) return null;

    const { get } = await import("@vercel/blob");
    const result = await get(pathname, { access: "private" });
    if (!result || result.statusCode !== 200) return null;

    return {
      pathname,
      stream: result.stream,
      size: result.blob.size,
      contentType: result.blob.contentType || "application/pdf",
    };
  }

  const file = (await firebaseBucket()).file(pathname);
  const [exists] = await file.exists();
  if (!exists) return null;

  const [metadata] = await file.getMetadata();
  const parsedSize = Number(metadata.size);
  const nodeStream = file.createReadStream();
  const { Readable } = await import("node:stream");

  return {
    pathname,
    stream: Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>,
    size: Number.isFinite(parsedSize) ? parsedSize : 0,
    contentType: metadata.contentType || "application/pdf",
  };
}
