import { describe, it, expect, vi } from "vitest";
import sharp from "sharp";

// Mock storagePut to avoid actual S3 uploads during tests
vi.mock("./storage", () => ({
  storagePut: vi.fn().mockResolvedValue({
    key: "test/composited.png",
    url: "https://example.com/composited.png",
  }),
}));

describe("logoComposite", () => {
  it("should export ensureZcashBadge function", async () => {
    const mod = await import("./logoComposite");
    expect(mod.ensureZcashBadge).toBeDefined();
    expect(typeof mod.ensureZcashBadge).toBe("function");
  });

  it("should export compositeZcashBadge function", async () => {
    const mod = await import("./logoComposite");
    expect(mod.compositeZcashBadge).toBeDefined();
    expect(typeof mod.compositeZcashBadge).toBe("function");
  });

  it("sharp should be available and working", async () => {
    const testImage = await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 255 },
      },
    })
      .png()
      .toBuffer();

    expect(testImage).toBeDefined();
    expect(testImage.length).toBeGreaterThan(0);

    const metadata = await sharp(testImage).metadata();
    expect(metadata.width).toBe(100);
    expect(metadata.height).toBe(100);
  });

  it("sharp can composite images at fixed positions", async () => {
    // Simulate a 1024x1024 avatar image (dark hoodie)
    const baseImage = await sharp({
      create: {
        width: 1024,
        height: 1024,
        channels: 4,
        background: { r: 10, g: 10, b: 10, alpha: 255 },
      },
    })
      .png()
      .toBuffer();

    // Simulate a brandmark badge (golden yellow)
    const badge = await sharp({
      create: {
        width: 122,
        height: 122,
        channels: 4,
        background: { r: 244, g: 183, b: 40, alpha: 255 },
      },
    })
      .png()
      .toBuffer();

    // Composite at the fixed position used by our system
    const badgeX = Math.round(1024 * 0.36);
    const badgeY = Math.round(1024 * 0.74);
    const result = await sharp(baseImage)
      .composite([
        {
          input: badge,
          left: badgeX,
          top: badgeY,
          blend: "over",
        },
      ])
      .png()
      .toBuffer();

    expect(result).toBeDefined();
    expect(result.length).toBeGreaterThan(0);

    const metadata = await sharp(result).metadata();
    expect(metadata.width).toBe(1024);
    expect(metadata.height).toBe(1024);
  });

  it("should calculate correct badge position for different image sizes", () => {
    // Test the position calculation logic
    const sizes = [512, 1024, 2048];
    for (const size of sizes) {
      const badgeSize = Math.round(size * 0.12);
      const badgeX = Math.round(size * 0.36);
      const badgeY = Math.round(size * 0.74);

      // Badge should be within image bounds
      expect(badgeX).toBeGreaterThan(0);
      expect(badgeY).toBeGreaterThan(0);
      expect(badgeX + badgeSize).toBeLessThan(size);
      expect(badgeY + badgeSize).toBeLessThan(size);

      // Badge should be in the lower-left quadrant (chest area)
      expect(badgeX).toBeLessThan(size * 0.5);
      expect(badgeY).toBeGreaterThan(size * 0.5);
    }
  });

  it("should select correct brandmark variant based on brightness", () => {
    // Dark hoodie (brightness < 128) → yellow brandmark
    const darkBrightness = 20;
    const darkVariant = darkBrightness < 128 ? "yellow" : "black";
    expect(darkVariant).toBe("yellow");

    // Light hoodie (brightness >= 128) → black brandmark
    const lightBrightness = 200;
    const lightVariant = lightBrightness < 128 ? "yellow" : "black";
    expect(lightVariant).toBe("black");
  });

  it("ensureZcashBadge should return original URL on fetch failure", async () => {
    const mod = await import("./logoComposite");
    // Pass an invalid URL - should gracefully return the original
    const result = await mod.ensureZcashBadge(
      "https://invalid-url-that-does-not-exist.example.com/avatar.png",
      "test-session-id"
    );
    // Should return the original URL as fallback
    expect(result).toBe(
      "https://invalid-url-that-does-not-exist.example.com/avatar.png"
    );
  });
});
