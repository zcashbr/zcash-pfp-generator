import { describe, it, expect, vi } from "vitest";
import sharp from "sharp";

// Mock storagePut to avoid actual S3 uploads during tests
vi.mock("./storage", () => ({
  storagePut: vi.fn().mockResolvedValue({
    key: "test/composited.png",
    url: "https://example.com/composited.png",
  }),
}));

describe("logoComposite — Full Ecosystem Logo Catalog", () => {
  it("should export compositeZcashBadge function", async () => {
    const mod = await import("./logoComposite");
    expect(mod.compositeZcashBadge).toBeDefined();
    expect(typeof mod.compositeZcashBadge).toBe("function");
  });

  it("should export getAvailableBrandmarks function", async () => {
    const mod = await import("./logoComposite");
    expect(mod.getAvailableBrandmarks).toBeDefined();
    expect(typeof mod.getAvailableBrandmarks).toBe("function");
  });

  it("should export getLogosGrouped function", async () => {
    const mod = await import("./logoComposite");
    expect(mod.getLogosGrouped).toBeDefined();
    expect(typeof mod.getLogosGrouped).toBe("function");
  });

  it("getAvailableBrandmarks returns at least 16 logos", async () => {
    const mod = await import("./logoComposite");
    const logos = mod.getAvailableBrandmarks();
    expect(logos.length).toBeGreaterThanOrEqual(16);
  });

  it("each logo has required fields: id, label, group, url, thumbnail", async () => {
    const mod = await import("./logoComposite");
    const logos = mod.getAvailableBrandmarks();
    for (const logo of logos) {
      expect(logo.id).toBeTruthy();
      expect(logo.label).toBeTruthy();
      expect(logo.group).toBeTruthy();
      expect(logo.url).toMatch(/^https?:\/\//);
      expect(logo.thumbnail).toMatch(/^https?:\/\//);
    }
  });

  it("includes all 5 Zcash brandmark color variants plus icon", async () => {
    const mod = await import("./logoComposite");
    const logos = mod.getAvailableBrandmarks();
    const zcashIds = logos.filter((l) => l.group === "Zcash").map((l) => l.id);
    expect(zcashIds).toContain("zcash-yellow");
    expect(zcashIds).toContain("zcash-white");
    expect(zcashIds).toContain("zcash-black");
    expect(zcashIds).toContain("zcash-gray");
    expect(zcashIds).toContain("zcash-lightgray");
    expect(zcashIds).toContain("zcash-icon");
  });

  it("includes ecosystem organizations", async () => {
    const mod = await import("./logoComposite");
    const logos = mod.getAvailableBrandmarks();
    const groups = new Set(logos.map((l) => l.group));
    expect(groups.has("Zcash")).toBe(true);
    expect(groups.has("ECC")).toBe(true);
    expect(groups.has("Zashi")).toBe(true);
    expect(groups.has("ZecHub")).toBe(true);
    expect(groups.has("Shielded Labs")).toBe(true);
    expect(groups.has("Zcash Brazil")).toBe(true);
    expect(groups.has("Brave")).toBe(true);
    expect(groups.has("Free2z")).toBe(true);
    expect(groups.has("Nighthawk")).toBe(true);
    // Foundation (zf) was removed as duplicate — only Zcash group covers the main brandmarks
  });

  it("has unique IDs for all logos", async () => {
    const mod = await import("./logoComposite");
    const logos = mod.getAvailableBrandmarks();
    const ids = logos.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("getLogosGrouped returns groups with correct totals", async () => {
    const mod = await import("./logoComposite");
    const flat = mod.getAvailableBrandmarks();
    const grouped = mod.getLogosGrouped();

    let total = 0;
    for (const logos of Object.values(grouped)) {
      expect(logos.length).toBeGreaterThan(0);
      total += logos.length;
    }
    expect(total).toBe(flat.length);
  });

  it("Zcash group has 6 variants", async () => {
    const mod = await import("./logoComposite");
    const grouped = mod.getLogosGrouped();
    expect(grouped["Zcash"].length).toBe(6);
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
  });

  it("sharp can composite images at the fixed badge position", async () => {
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

    const badgeSize = Math.floor(1024 * 0.11);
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

    const centerX = Math.floor(1024 * 0.66);
    const centerY = Math.floor(1024 * 0.88);
    const compositeX = centerX - Math.floor(badgeSize / 2);
    const compositeY = centerY - Math.floor(badgeSize / 2);

    const result = await sharp(baseImage)
      .composite([
        {
          input: badge,
          left: compositeX,
          top: compositeY,
          blend: "over",
        },
      ])
      .png()
      .toBuffer();

    expect(result).toBeDefined();
    const metadata = await sharp(result).metadata();
    expect(metadata.width).toBe(1024);
    expect(metadata.height).toBe(1024);
  });

  it("badge position should be in the chest area for various image sizes", () => {
    const sizes = [512, 1024, 2048];
    for (const size of sizes) {
      const badgeSize = Math.floor(size * 0.11);
      const centerX = Math.floor(size * 0.66);
      const centerY = Math.floor(size * 0.88);
      const compositeX = centerX - Math.floor(badgeSize / 2);
      const compositeY = centerY - Math.floor(badgeSize / 2);

      expect(compositeX).toBeGreaterThan(0);
      expect(compositeY).toBeGreaterThan(0);
      expect(compositeX + badgeSize).toBeLessThan(size);
      expect(compositeY + badgeSize).toBeLessThan(size);
    }
  });

  it("compositeZcashBadge should return original URL on fetch failure", async () => {
    const mod = await import("./logoComposite");
    const result = await mod.compositeZcashBadge(
      "https://invalid-url-that-does-not-exist.example.com/avatar.png",
      "zcash-yellow"
    );
    expect(result).toBe(
      "https://invalid-url-that-does-not-exist.example.com/avatar.png"
    );
  });
});
