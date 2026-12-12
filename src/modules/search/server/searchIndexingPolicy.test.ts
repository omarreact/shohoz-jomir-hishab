jest.mock("server-only", () => ({}));

describe("search indexing policy on Cloudflare Workers", () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
    jest.resetModules();
  });

  async function load(doc: unknown, opts: { throws?: boolean; creds?: boolean } = {}) {
    process.env.LANDBD_PLATFORM = "cloudflare-workers";
    delete process.env.LANDBD_SEARCH_INDEXING;
    jest.doMock("@/src/modules/database/firebaseRest", () => ({
      hasFirebaseRestAdminCredentials: () => opts.creds ?? true,
      adminGetFirestoreDocument: jest.fn(async () => {
        if (opts.throws) throw new Error("network");
        return doc;
      }),
    }));
    return import("./searchIndexingPolicy");
  }

  it("is indexable when the admin toggle was never set", async () => {
    const { getSearchIndexingEnabled } = await load(null);
    expect(await getSearchIndexingEnabled()).toBe(true);
  });

  it("follows an explicit admin toggle", async () => {
    const { getSearchIndexingEnabled } = await load({ value: false });
    expect(await getSearchIndexingEnabled()).toBe(false);
  });

  it("does not flip to noindex on a read failure", async () => {
    const { getSearchIndexingEnabled } = await load(null, { throws: true });
    expect(await getSearchIndexingEnabled()).toBe(true);
  });

  it("env override wins", async () => {
    const { getSearchIndexingEnabled } = await load({ value: true });
    process.env.LANDBD_SEARCH_INDEXING = "off";
    expect(await getSearchIndexingEnabled()).toBe(false);
  });
});
