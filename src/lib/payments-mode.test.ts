jest.mock("server-only", () => ({}));

describe("payments mode", () => {
  const original = process.env.LANDBD_PAYMENTS_MODE;
  afterEach(() => {
    if (original === undefined) delete process.env.LANDBD_PAYMENTS_MODE;
    else process.env.LANDBD_PAYMENTS_MODE = original;
    jest.resetModules();
  });

  it("auto mode follows the gateway and caches for a minute", async () => {
    delete process.env.LANDBD_PAYMENTS_MODE;
    const { paymentsEnforced, resetPaymentsCache } = await import("./payments-mode");
    resetPaymentsCache();
    const off = jest.fn(async () => false);
    expect(await paymentsEnforced(1000, off)).toBe(false);
    expect(await paymentsEnforced(2000, async () => true)).toBe(false);
    expect(off).toHaveBeenCalledTimes(1);
    expect(await paymentsEnforced(70_000, async () => true)).toBe(true);
  });

  it("env overrides win in both directions", async () => {
    const { paymentsEnforced, resetPaymentsCache } = await import("./payments-mode");
    resetPaymentsCache();
    process.env.LANDBD_PAYMENTS_MODE = "enforce";
    expect(await paymentsEnforced(0, async () => false)).toBe(true);
    process.env.LANDBD_PAYMENTS_MODE = "free";
    expect(await paymentsEnforced(0, async () => true)).toBe(false);
  });
});

describe("paid service while payments are off", () => {
  afterEach(() => jest.resetModules());

  it("is served free to anonymous visitors without touching entitlements", async () => {
    jest.doMock("server-only", () => ({}));
    jest.doMock("@/src/lib/payments-mode", () => ({ paymentsEnforced: jest.fn(async () => false) }));
    jest.doMock("@/src/lib/services-registry", () => ({
      isServiceId: () => true,
      servicePrice: () => 10,
      getService: jest.fn(async () => ({ id: "faraez", enabled: true, paid: true, priceBdt: 10, usageLimit: null })),
    }));
    jest.doMock("@/src/modules/auth/serverAuth", () => ({
      verifyServerAuth: jest.fn(async () => { throw new Error("anon"); }),
      verifyAdminAuth: jest.fn(),
    }));
    const { accessFor } = await import("./service-entitlement");
    const access = await accessFor("faraez");
    expect(access).toMatchObject({ allowed: true, requiresLogin: false, paid: false, priceBdt: 0, enabled: true });
  });

  it("still blocks a service the admin disabled", async () => {
    jest.doMock("server-only", () => ({}));
    jest.doMock("@/src/lib/payments-mode", () => ({ paymentsEnforced: jest.fn(async () => false) }));
    jest.doMock("@/src/lib/services-registry", () => ({
      isServiceId: () => true,
      servicePrice: () => 10,
      getService: jest.fn(async () => ({ id: "faraez", enabled: false, paid: true, priceBdt: 10, usageLimit: null })),
    }));
    const { accessFor } = await import("./service-entitlement");
    expect(await accessFor("faraez")).toMatchObject({ allowed: false });
  });
});
