jest.mock("server-only", () => ({}));
import {
  d1GetRestDocument,
  d1QueryRestDocuments,
  dbBackend,
  decodeFields,
  isMirrorablePath,
  mirrorDelete,
  mirrorRestDocument,
  publicReadFromD1,
  setD1ForTest,
  type D1Like,
} from "./d1Mirror";

type Call = { sql: string; binds: unknown[] };
function fakeDb(rows: Record<string, unknown>[] = [], present = true) {
  const calls: Call[] = [];
  const db: D1Like = {
    prepare(sql: string) {
      const call: Call = { sql, binds: [] };
      calls.push(call);
      const stmt = {
        bind(...values: unknown[]) { call.binds = values; return stmt; },
        async first<T>() { return (sql.includes("present") ? (present ? { present: 1 } : null) : rows[0] ?? null) as T; },
        async all<T>() { return { results: rows as T[] }; },
        async run() { return {}; },
      };
      return stmt;
    },
  };
  return { db, calls };
}

const ENV = process.env.LANDBD_DB_BACKEND;
afterEach(() => { process.env.LANDBD_DB_BACKEND = ENV; setD1ForTest(undefined); });

test("flag defaults to firestore and ignores unknown values", () => {
  delete process.env.LANDBD_DB_BACKEND;
  expect(dbBackend()).toBe("firestore");
  process.env.LANDBD_DB_BACKEND = "d1";
  expect(dbBackend()).toBe("firestore");
  process.env.LANDBD_DB_BACKEND = " Dual ";
  expect(dbBackend()).toBe("dual");
  process.env.LANDBD_DB_BACKEND = "d1-public";
  expect(publicReadFromD1("blogs")).toBe(true);
  expect(publicReadFromD1("users")).toBe(false);
  expect(publicReadFromD1("reportVerifications")).toBe(false);
});

test("firestore mode never touches D1", async () => {
  delete process.env.LANDBD_DB_BACKEND;
  const { db, calls } = fakeDb();
  setD1ForTest(db);
  expect(await mirrorRestDocument({ name: "projects/p/databases/(default)/documents/blogs/a", fields: {} })).toBe(false);
  expect(await mirrorDelete("blogs/a")).toBe(false);
  expect(calls).toHaveLength(0);
});

test("dual mode mirrors writes but never private config", async () => {
  process.env.LANDBD_DB_BACKEND = "dual";
  const { db, calls } = fakeDb();
  setD1ForTest(db);
  const ok = await mirrorRestDocument({
    name: "projects/p/databases/(default)/documents/blogs/a",
    fields: { title: { stringValue: "x" }, n: { integerValue: "3" } },
    updateTime: "2026-12-12T00:00:00Z",
  });
  expect(ok).toBe(true);
  expect(calls[0].binds.slice(0, 3)).toEqual(["blogs/a", "blogs", "a"]);
  expect(JSON.parse(String(calls[0].binds[4]))).toEqual({ title: "x", n: 3 });
  expect(await mirrorRestDocument({ name: "projects/p/databases/(default)/documents/landbdPrivateConfig/pinpay", fields: {} })).toBe(false);
  expect(isMirrorablePath("config/rajuk_api_token")).toBe(false);
  expect(isMirrorablePath("siteSettings/rajuk_api_token")).toBe(false);
  expect(isMirrorablePath("siteSettings/siteName")).toBe(true);
  expect(calls).toHaveLength(1);
});

test("mirror failures are swallowed", async () => {
  process.env.LANDBD_DB_BACKEND = "dual";
  setD1ForTest({ prepare() { throw new Error("D1 down"); } });
  const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  expect(await mirrorRestDocument({ name: "x/documents/blogs/a", fields: {} })).toBe(false);
  expect(await d1GetRestDocument("blogs/a")).toBeUndefined();
  expect(await d1QueryRestDocuments("blogs", [])).toBeUndefined();
  warn.mockRestore();
});

test("reads return REST-shaped documents and fall back on empty collections", async () => {
  const row = { path: "blogs/a", fields_json: JSON.stringify({ status: { stringValue: "Published" } }), create_time: "c", update_time: "u" };
  const { db, calls } = fakeDb([row]);
  setD1ForTest(db);
  const doc = await d1GetRestDocument("blogs/a");
  expect(doc?.name?.endsWith("/documents/blogs/a")).toBe(true);
  expect(decodeFields(doc?.fields)).toEqual({ status: "Published" });
  const rows = await d1QueryRestDocuments("blogs", [{ field: "status", op: "EQUAL", value: "Published" }], 5);
  expect(rows).toHaveLength(1);
  const q = calls[calls.length - 1];
  expect(q.sql).toContain("json_quote(json_extract(data_json, '$.status')) IN (?2)");
  expect(q.sql).toContain("LIMIT 5");
  expect(q.binds).toEqual(["blogs", JSON.stringify("Published")]);
  const empty = fakeDb([], false);
  setD1ForTest(empty.db);
  expect(await d1QueryRestDocuments("blogs", [])).toBeUndefined();
  expect(await d1QueryRestDocuments("blogs", [{ field: "bad field;", op: "EQUAL", value: 1 }])).toBeUndefined();
});
