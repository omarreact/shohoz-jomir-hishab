import fs from "node:fs";
import path from "node:path";

jest.mock("uuid", () => ({ v4: () => "00000000-0000-4000-8000-000000000000" }));

describe("logger runtime selection", () => {
  const original = process.env.LANDBD_PLATFORM;
  afterEach(() => {
    if (original === undefined) delete process.env.LANDBD_PLATFORM;
    else process.env.LANDBD_PLATFORM = original;
    jest.resetModules();
  });

  test("Cloudflare Workers get a console logger (pino transports crash there → 1101)", async () => {
    process.env.LANDBD_PLATFORM = "cloudflare-workers";
    const mod = await import("./index");
    expect(mod.isWorkersRuntime()).toBe(true);
    const spy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mod.logger.warn({ event: "x" }, "hello");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(spy.mock.calls[0][0]))).toMatchObject({ level: "warn", msg: "hello", event: "x" });
    spy.mockRestore();
  });

  test("pino-pretty is only requested for explicit development, never by default", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "src/shared/logger/index.ts"), "utf8");
    expect(source).toContain('env.NODE_ENV === "development"');
    expect(source).not.toContain('env.NODE_ENV !== "production"');
  });
});
