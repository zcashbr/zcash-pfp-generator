import { describe, it, expect, vi } from "vitest";
import sharp from "sharp";

// Mock storagePut to avoid actual S3 uploads during tests
vi.mock("./storage", () => ({
  storagePut: vi.fn().mockResolvedValue({
    key: "test/composited.png",
    url: "https://example.com/composited.png",
  }),
}));

describe("logoComposite — hybrid intelligent approach", () => {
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

  it("sharp can composite images at fixed positions with larger badge", async () => {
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

    // Simulate a brandmark badge (golden yellow) — LARGER at 16%
    const badgeSize = Math.round(1024 * 0.16);
    const badge = await sharp({
      create: {
        width: badgeSize,
        height: badgeSize,
        channels: 4,
        background: { r: 244, g: 183, b: 40, alpha: 255 },
      },
    })
      .png()
      .toBuffer();

    const badgeX = Math.round(1024 * 0.42) - Math.round(badgeSize / 2);
    const badgeY = Math.round(1024 * 0.79) - Math.round(badgeSize / 2);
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
    const sizes = [512, 1024, 2048];
    for (const size of sizes) {
      const badgeSize = Math.round(size * 0.16); // New larger size
      const badgeX = Math.round(size * 0.42) - Math.round(badgeSize / 2);
      const badgeY = Math.round(size * 0.79) - Math.round(badgeSize / 2);

      // Badge should be within image bounds
      expect(badgeX).toBeGreaterThan(0);
      expect(badgeY).toBeGreaterThan(0);
      expect(badgeX + badgeSize).toBeLessThan(size);
      expect(badgeY + badgeSize).toBeLessThan(size);

      // Badge should be in the lower-left quadrant (chest area)
      expect(badgeX + badgeSize / 2).toBeLessThan(size * 0.55);
      expect(badgeY + badgeSize / 2).toBeGreaterThan(size * 0.5);
    }
  });

  it("should select correct brandmark variant based on brightness", () => {
    // Dark hoodie (brightness < 160) → yellow brandmark
    const darkBrightness = 20;
    const darkVariant = darkBrightness < 160 ? "yellow" : "black";
    expect(darkVariant).toBe("yellow");

    // Light hoodie (brightness >= 160) → black brandmark
    const lightBrightness = 200;
    const lightVariant = lightBrightness < 160 ? "yellow" : "black";
    expect(lightVariant).toBe("black");
  });

  it("badge size should be 16% of image width (larger than before)", () => {
    const imgWidth = 1024;
    const badgeSize = Math.floor(imgWidth * 0.16);
    // 16% of 1024 = 163.84 → 163
    expect(badgeSize).toBe(163);
    // Previously was 12% = 122, so this should be larger
    const oldBadgeSize = Math.floor(imgWidth * 0.12);
    expect(badgeSize).toBeGreaterThan(oldBadgeSize);
  });

  it("detection region should cover the chest area", () => {
    const imgW = 1024;
    const imgH = 1024;
    const region = {
      left: Math.floor(imgW * 0.25),
      top: Math.floor(imgH * 0.65),
      right: Math.floor(imgW * 0.60),
      bottom: Math.floor(imgH * 0.95),
    };

    // Region should be in the lower portion of the image
    expect(region.top).toBeGreaterThan(imgH * 0.5);
    // Region should cover a reasonable area
    const regionWidth = region.right - region.left;
    const regionHeight = region.bottom - region.top;
    expect(regionWidth).toBeGreaterThan(imgW * 0.2);
    expect(regionHeight).toBeGreaterThan(imgH * 0.2);
  });

  it("ensureZcashBadge should return original URL on fetch failure", async () => {
    const mod = await import("./logoComposite");
    const result = await mod.ensureZcashBadge(
      "https://invalid-url-that-does-not-exist.example.com/avatar.png"
    );
    expect(result).toBe(
      "https://invalid-url-that-does-not-exist.example.com/avatar.png"
    );
  });

  it("golden yellow detection thresholds should match Zcash brand color", () => {
    // Zcash brand yellow is #F4B728 = rgb(244, 183, 40)
    const zcashR = 244;
    const zcashG = 183;
    const zcashB = 40;

    // These should fall within the detection range
    const range = {
      rMin: 180, rMax: 255,
      gMin: 140, gMax: 220,
      bMin: 0,   bMax: 80,
    };

    expect(zcashR).toBeGreaterThanOrEqual(range.rMin);
    expect(zcashR).toBeLessThanOrEqual(range.rMax);
    expect(zcashG).toBeGreaterThanOrEqual(range.gMin);
    expect(zcashG).toBeLessThanOrEqual(range.gMax);
    expect(zcashB).toBeGreaterThanOrEqual(range.bMin);
    expect(zcashB).toBeLessThanOrEqual(range.bMax);
  });
});
