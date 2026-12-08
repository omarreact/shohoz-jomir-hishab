import { crc32 as nodeCrc32, deflateSync } from "node:zlib";
import { decodePng } from "./pngDecode";
import { encodeRgbaPng } from "./pngEncode";

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(nodeCrc32(body) >>> 0, 0);
  return Buffer.concat([len, body, crc]);
}

function paethRef(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/** Forward-filters `pixels` (width*height*bpp bytes) with a chosen filter per row and wraps it in a PNG. */
function buildPng(width: number, height: number, colorType: 2 | 6, pixels: Uint8Array, filters: number[]): Buffer {
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const f = filters[y % filters.length];
    raw[y * (stride + 1)] = f;
    for (let i = 0; i < stride; i++) {
      const x = pixels[y * stride + i];
      const a = i >= bpp ? pixels[y * stride + i - bpp] : 0;
      const b = y > 0 ? pixels[(y - 1) * stride + i] : 0;
      const c = y > 0 && i >= bpp ? pixels[(y - 1) * stride + i - bpp] : 0;
      const pred = f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : paethRef(a, b, c);
      raw[y * (stride + 1) + 1 + i] = (x - pred) & 0xff;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = colorType;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function noise(n: number, seed: number): Uint8Array {
  const out = new Uint8Array(n);
  let s = seed;
  for (let i = 0; i < n; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    out[i] = (s >>> 24) & 0xff;
  }
  return out;
}

describe("png codec", () => {
  it.each([0, 1, 2, 3, 4])("decodes RGBA rows with filter %i exactly", (filter) => {
    const w = 37;
    const h = 23;
    const px = noise(w * h * 4, filter + 1);
    const png = buildPng(w, h, 6, px, [filter]);
    const out = decodePng(png);
    expect(out.width).toBe(w);
    expect(out.height).toBe(h);
    expect(Buffer.from(out.rgba).equals(Buffer.from(px))).toBe(true);
  });

  it("decodes mixed per-row filters (RGBA and RGB)", () => {
    const w = 41;
    const h = 31;
    const rgba = noise(w * h * 4, 99);
    expect(Buffer.from(decodePng(buildPng(w, h, 6, rgba, [4, 0, 1, 2, 3, 4, 4])).rgba).equals(Buffer.from(rgba))).toBe(true);
    const rgb = noise(w * h * 3, 7);
    const dec = decodePng(buildPng(w, h, 2, rgb, [4, 3, 2, 1, 0])).rgba;
    for (let i = 0; i < w * h; i++) {
      expect([dec[i * 4], dec[i * 4 + 1], dec[i * 4 + 2], dec[i * 4 + 3]]).toEqual([rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2], 255]);
    }
  });

  it("round-trips through the encoder with valid chunk CRCs", () => {
    const w = 64;
    const h = 48;
    const px = noise(w * h * 4, 5);
    const png = encodeRgbaPng(w, h, px);
    const dec = decodePng(png);
    expect(Buffer.from(dec.rgba).equals(Buffer.from(px))).toBe(true);
    let off = 8;
    while (off < png.length) {
      const len = png.readUInt32BE(off);
      const body = png.subarray(off + 4, off + 8 + len);
      expect(png.readUInt32BE(off + 8 + len)).toBe(nodeCrc32(body) >>> 0);
      off += 12 + len;
    }
  });

  it("decodes a large RGBA image with Paeth rows quickly", () => {
    const w = 1012;
    const h = 1341;
    const png = buildPng(w, h, 6, noise(w * h * 4, 3), [4]);
    const t = process.cpuUsage();
    decodePng(png);
    const ms = (process.cpuUsage(t).user + process.cpuUsage(t).system) / 1000;
    expect(ms).toBeLessThan(1500);
  });
});
