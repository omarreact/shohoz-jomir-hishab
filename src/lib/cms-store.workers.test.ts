jest.mock("server-only", () => ({}));

describe("CMS pages on Cloudflare Workers", () => {
  const platform = process.env.LANDBD_PLATFORM;
  afterEach(() => {
    process.env.LANDBD_PLATFORM = platform;
    jest.resetModules();
  });

  function mockRest(get: () => Promise<unknown>) {
    process.env.LANDBD_PLATFORM = "cloudflare-workers";
    jest.doMock("@/src/modules/database/firebaseRest", () => ({
      hasFirebaseRestAdminCredentials: () => true,
      adminGetFirestoreDocument: jest.fn(get),
      stripFirestoreMetadata: (v: Record<string, unknown>) => { const r = { ...v }; delete r.id; return r; },
    }));
    jest.doMock("@/src/modules/database/firebaseAdmin", () => { throw new Error("Admin SDK must not load on Workers"); });
  }

  it("shows the admin-edited page read over Firestore REST", async () => {
    mockRest(async () => ({ id: "about", title: "নতুন শিরোনাম", sections: [{ heading: "ক", body: "খ" }], published: true }));
    const { getCmsPage } = await import("./cms-store");
    const page = await getCmsPage("about");
    expect(page.title).toBe("নতুন শিরোনাম");
    expect(page.sections).toEqual([{ heading: "ক", body: "খ" }]);
  });

  it("falls back to the default text when the store fails", async () => {
    mockRest(async () => { throw new Error("down"); });
    const { getCmsPage, defaultCmsPage } = await import("./cms-store");
    expect((await getCmsPage("privacy")).title).toBe(defaultCmsPage("privacy").title);
  });
});
