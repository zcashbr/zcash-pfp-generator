import { describe, it, expect, vi, beforeEach } from "vitest";
import { flipImageHorizontally } from "./imageFlip";

// Mock sharp module
vi.mock("sharp", () => {
  const mockSharp = vi.fn().mockReturnValue({
    flop: vi.fn().mockReturnThis(),
    png: vi.fn().mockReturnThis(),
    toBuffer: vi.fn().mockResolvedValue(Buffer.from("fake-flipped-image-data")),
  });
  return { default: mockSharp };
});

// Mock storage module
vi.mock("./storage", () => ({
  storagePut: vi.fn().mockResolvedValue({
    url: "https://storage.example.com/zepe-flipped-abc123.png",
  }),
}));

// Mock global fetch
global.fetch = vi.fn().mockResolvedValue({
  ok: true,
  arrayBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(8)),
}) as any;

describe("flipImageHorizontally", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("flips an image horizontally and returns S3 URL", async () => {
    const originalUrl = "https://example.com/zepe-original.jpg";
    const result = await flipImageHorizontally(originalUrl);

    expect(result).toBe("https://storage.example.com/zepe-flipped-abc123.png");
    expect(global.fetch).toHaveBeenCalledWith(originalUrl);
  });

  it("returns original URL on fetch error", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      statusText: "Not Found",
    }) as any;

    const originalUrl = "https://example.com/zepe-original.jpg";
    const result = await flipImageHorizontally(originalUrl);

    expect(result).toBe(originalUrl);
  });

  it("returns original URL on sharp processing error", async () => {
    const sharp = (await import("sharp")).default;
    vi.mocked(sharp).mockReturnValue({
      flop: vi.fn().mockReturnThis(),
      png: vi.fn().mockReturnThis(),
      toBuffer: vi.fn().mockRejectedValue(new Error("Sharp processing failed")),
    } as any);

    const originalUrl = "https://example.com/zepe-original.jpg";
    const result = await flipImageHorizontally(originalUrl);

    expect(result).toBe(originalUrl);
  });
});
