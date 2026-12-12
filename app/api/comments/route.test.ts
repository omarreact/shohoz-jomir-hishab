/** @jest-environment node */
jest.mock("@/src/modules/security/redisRateLimit", () => ({ allowRateLimit: jest.fn(async () => true) }));
const query = jest.fn();
const create = jest.fn();
jest.mock("@/src/modules/database/serverRead", () => ({
  queryAllByEquality: (...a: unknown[]) => query(...a),
  createDocumentWithId: (...a: unknown[]) => create(...a),
}));
import { NextRequest } from "next/server";
import { GET, POST } from "./route";

describe("/api/comments", () => {
  beforeEach(() => { query.mockReset(); create.mockReset(); });

  it("lists comments newest first", async () => {
    query.mockResolvedValue({ status: "ok", rows: [
      { id: "a", data: { blogId: "b1", name: "A", text: "x", createdAt: "2026-01-01T00:00:00.000Z" } },
      { id: "b", data: { blogId: "b1", name: "B", text: "y", createdAt: "2026-02-01T00:00:00.000Z" } },
    ] });
    const res = await GET(new NextRequest("http://x/api/comments?blogId=b1"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.comments.map((c: { id: string }) => c.id)).toEqual(["b", "a"]);
  });

  it("degrades to an empty list instead of 500", async () => {
    query.mockRejectedValue(new Error("boom"));
    const res = await GET(new NextRequest("http://x/api/comments?blogId=static-land-32"));
    expect(res.status).toBe(200);
    expect((await res.json()).comments).toEqual([]);
  });

  it("requires blogId", async () => {
    expect((await GET(new NextRequest("http://x/api/comments"))).status).toBe(400);
  });

  it("creates a comment with an ISO createdAt", async () => {
    create.mockResolvedValue("ok");
    const res = await POST(new NextRequest("http://x/api/comments", { method: "POST", body: JSON.stringify({ blogId: "b1", name: "N", text: "T" }) }));
    expect(res.status).toBe(201);
    expect(create.mock.calls[0][0]).toBe("blogComments");
    expect(typeof create.mock.calls[0][3]).toBe("string");
  });

  it("returns 503 when storage is unavailable", async () => {
    create.mockResolvedValue("unavailable");
    const res = await POST(new NextRequest("http://x/api/comments", { method: "POST", body: JSON.stringify({ blogId: "b1", name: "N", text: "T" }) }));
    expect(res.status).toBe(503);
  });
});
