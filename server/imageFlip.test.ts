import { describe, it, expect, vi, beforeEach } from "vitest";
import { flipImageHorizontally } from "./imageFlip";

// Mock canvas module
vi.mock("canvas", () => ({
  createCanvas: vi.fn().mockReturnValue({
    getContext: vi.fn().mockReturnValue({
      translate: vi.fn(),
      scale: vi.fn(),
      drawImage: vi.fn(),
    }),
    toBuffer: vi.fn().mockReturnValue(Buffer.from("fake-flipped-image-data")),
  }),
  loadImage: vi.fn().mockResolvedValue({
    width: 512,
    height: 512,
  }),
}));

// Mock storage module
vi.mock("./storage", () => ({
  storagePut: vi.fn().mockResolvedValue({
    url: "https://storage.example.com/zepe-flipped-abc123.png",
  }),
}));

describe("flipImageHorizontally", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("flips an image horizontally and returns S3 URL", async () => {
    const originalUrl = "https://example.com/zepe-original.jpg";
    const result = await flipImageHorizontally(originalUrl);

    expect(result).toBe("https://storage.example.com/zepe-flipped-abc123.png");
  });

  it("returns original URL on error", async () => {
    const { loadImage } = await import("canvas");
    vi.mocked(loadImage).mockRejectedValueOnce(new Error("Failed to load image"));

    const originalUrl = "https://example.com/zepe-original.jpg";
    const result = await flipImageHorizontally(originalUrl);

    expect(result).toBe(originalUrl);
  });
});
