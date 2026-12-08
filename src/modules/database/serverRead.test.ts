jest.mock("server-only", () => ({}));

describe("createDocumentWithId on Cloudflare Workers", () => {
  const platform = process.env.LANDBD_PLATFORM;
  afterEach(() => {
    process.env.LANDBD_PLATFORM = platform;
    jest.resetModules();
  });

  it("writes through Firestore REST with the chosen id and a server time", async () => {
    process.env.LANDBD_PLATFORM = "cloudflare-workers";
    const create = jest.fn(async () => "LANDBD-ABC123ABC123");
    jest.doMock("@/src/modules/database/firebaseRest", () => ({
      hasFirebaseRestAdminCredentials: () => true,
      adminCreateFirestoreDocument: create,
    }));
    jest.doMock("@/src/modules/database/firebaseAdmin", () => {
      throw new Error("Admin SDK must not load on Workers");
    });
    const { createDocumentWithId } = await import("./serverRead");
    await expect(createDocumentWithId("reportVerifications", "LANDBD-ABC123ABC123", { a: 1 })).resolves.toBe("ok");
    expect(create).toHaveBeenCalledWith(
      "reportVerifications",
      expect.objectContaining({ a: 1, createdAt: expect.any(Date) }),
      "LANDBD-ABC123ABC123",
    );
  });

  it("reports unavailable without credentials", async () => {
    process.env.LANDBD_PLATFORM = "cloudflare-workers";
    jest.doMock("@/src/modules/database/firebaseRest", () => ({ hasFirebaseRestAdminCredentials: () => false }));
    const { createDocumentWithId } = await import("./serverRead");
    await expect(createDocumentWithId("x", "y", {})).resolves.toBe("unavailable");
  });
});

describe("resolveFirebaseProjectId", () => {
  it("prefers explicit ids and falls back to the service-account email", async () => {
    const { resolveFirebaseProjectId } = await import("./firebaseProjectId");
    expect(resolveFirebaseProjectId({ FIREBASE_PROJECT_ID: "a", NEXT_PUBLIC_FIREBASE_PROJECT_ID: "b" })).toBe("a");
    expect(resolveFirebaseProjectId({ NEXT_PUBLIC_FIREBASE_PROJECT_ID: "b" })).toBe("b");
    expect(resolveFirebaseProjectId({ FIREBASE_CLIENT_EMAIL: "svc@landbd-prod.iam.gserviceaccount.com" })).toBe("landbd-prod");
    expect(resolveFirebaseProjectId({})).toBeUndefined();
  });
});
