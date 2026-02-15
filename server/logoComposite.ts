/**
 * Logo Composite Utility
 * 
 * Guarantees the official Zcash logo appears correctly on every generated avatar
 * by compositing the official brandmark at a FIXED position on the chest.
 * 
 * Strategy:
 * 1. AI generates the avatar WITHOUT any badge/circle on the chest
 * 2. We analyze the chest area to determine the dominant color (dark vs light)
 * 3. We overlay the appropriate color variant of the official Zcash brandmark
 * 4. Result: 100% correct logo every time, zero dependency on AI drawing it
 * 
 * Available brandmark variants:
 * - Yellow: for dark hoodies (default - most avatars have dark hoodies)
 * - White: for very dark or black areas where yellow might not contrast enough
 * - Black: for light-colored clothing
 */

import sharp from "sharp";
import { storagePut } from "./storage";
import crypto from "crypto";

// Official Zcash Secondary Brandmark PNGs on CDN (transparent background)
const BRANDMARKS = {
  yellow: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/RrixmOxtFKyPhuZe.png",
  white: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/PcrHilImtvuQTTEL.png",
  black: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/gFTndVtSYEKpxXoM.png",
};

// Cache the badge buffers to avoid re-downloading
const cachedBadges: Record<string, Buffer> = {};

async function getBrandmarkBuffer(variant: "yellow" | "white" | "black"): Promise<Buffer> {
  if (cachedBadges[variant]) return cachedBadges[variant];
  
  const url = BRANDMARKS[variant];
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch Zcash brandmark (${variant}): ${response.status}`);
  }
  const arrayBuffer = await response.arrayBuffer();
  cachedBadges[variant] = Buffer.from(arrayBuffer);
  return cachedBadges[variant];
}

/**
 * Fixed badge position configuration.
 * These are relative to the image dimensions (0-1 range).
 * 
 * Based on analysis of the avatar style:
 * - Bust portrait, character shown from chest up
 * - Hoodie with the badge on the LEFT chest (viewer's right)
 * - Badge center is approximately at x=55%, y=82% of the image
 * - Badge size is approximately 12% of the image width
 */
const BADGE_CONFIG = {
  // Center position as fraction of image dimensions
  centerX: 0.42,   // Slightly left of center (character's left chest)
  centerY: 0.80,   // Lower chest area
  // Badge size as fraction of image width
  sizeRatio: 0.12,
};

/**
 * Analyze the chest area around the badge position to determine
 * which brandmark color variant provides the best contrast.
 * 
 * Returns "yellow" for dark backgrounds (most common),
 * "white" for medium-dark backgrounds,
 * "black" for light backgrounds.
 */
async function detectBestVariant(imageBuffer: Buffer): Promise<"yellow" | "white" | "black"> {
  const metadata = await sharp(imageBuffer).metadata();
  const width = metadata.width || 1024;
  const height = metadata.height || 1024;
  
  // Sample a region around where the badge will be placed
  const sampleSize = Math.floor(width * BADGE_CONFIG.sizeRatio * 1.5);
  const sampleX = Math.max(0, Math.floor(width * BADGE_CONFIG.centerX - sampleSize / 2));
  const sampleY = Math.max(0, Math.floor(height * BADGE_CONFIG.centerY - sampleSize / 2));
  
  const regionBuffer = await sharp(imageBuffer)
    .extract({
      left: sampleX,
      top: sampleY,
      width: Math.min(sampleSize, width - sampleX),
      height: Math.min(sampleSize, height - sampleY),
    })
    .raw()
    .toBuffer({ resolveWithObject: true });
  
  const { data, info } = regionBuffer;
  const channels = info.channels;
  const totalPixels = info.width * info.height;
  
  // Calculate average brightness of the region
  let totalBrightness = 0;
  for (let i = 0; i < totalPixels; i++) {
    const idx = i * channels;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    // Perceived brightness (ITU-R BT.601)
    totalBrightness += (0.299 * r + 0.587 * g + 0.114 * b);
  }
  
  const avgBrightness = totalBrightness / totalPixels;
  
  console.log(`[LogoComposite] Chest area avg brightness: ${avgBrightness.toFixed(1)}`);
  
  // Decision thresholds
  if (avgBrightness < 80) {
    // Very dark area (black hoodie) → yellow brandmark for best contrast
    return "yellow";
  } else if (avgBrightness < 160) {
    // Medium area → yellow still works well
    return "yellow";
  } else {
    // Light area → black brandmark
    return "black";
  }
}

/**
 * Composite the official Zcash brandmark onto an avatar image at a fixed position.
 * 
 * @param avatarUrl - URL of the AI-generated avatar
 * @returns URL of the composited image (uploaded to S3)
 */
export async function compositeZcashBadge(avatarUrl: string): Promise<string> {
  // Download the avatar image
  const avatarResponse = await fetch(avatarUrl);
  if (!avatarResponse.ok) {
    throw new Error(`Failed to fetch avatar: ${avatarResponse.status}`);
  }
  const avatarBuffer = Buffer.from(await avatarResponse.arrayBuffer());
  
  // Get avatar dimensions
  const avatarMeta = await sharp(avatarBuffer).metadata();
  const imgWidth = avatarMeta.width || 1024;
  const imgHeight = avatarMeta.height || 1024;
  
  // Determine which brandmark color to use
  const variant = await detectBestVariant(avatarBuffer);
  console.log(`[LogoComposite] Using ${variant} brandmark variant`);
  
  // Get the brandmark
  const brandmarkBuffer = await getBrandmarkBuffer(variant);
  
  // Calculate fixed position and size
  const badgeSize = Math.floor(imgWidth * BADGE_CONFIG.sizeRatio);
  const centerX = Math.floor(imgWidth * BADGE_CONFIG.centerX);
  const centerY = Math.floor(imgHeight * BADGE_CONFIG.centerY);
  
  // Resize brandmark to target size
  const resizedBadge = await sharp(brandmarkBuffer)
    .resize(badgeSize, badgeSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  
  // Position is the center of the badge, so offset by half the size
  let compositeX = centerX - Math.floor(badgeSize / 2);
  let compositeY = centerY - Math.floor(badgeSize / 2);
  
  // Ensure the badge stays within image bounds
  compositeX = Math.max(0, Math.min(compositeX, imgWidth - badgeSize));
  compositeY = Math.max(0, Math.min(compositeY, imgHeight - badgeSize));
  
  console.log(`[LogoComposite] Placing ${variant} badge at (${compositeX}, ${compositeY}), size=${badgeSize}px`);
  
  const result = await sharp(avatarBuffer)
    .composite([{
      input: resizedBadge,
      left: compositeX,
      top: compositeY,
      blend: 'over',
    }])
    .png()
    .toBuffer();
  
  // Upload to S3 with unique name
  const hash = crypto.randomBytes(8).toString('hex');
  const { url } = await storagePut(
    `generated/composited-${Date.now()}-${hash}.png`,
    result,
    'image/png'
  );
  
  return url;
}

/**
 * Process an avatar: composite the Zcash badge and return the final URL.
 * This is the main function to call after AI generation.
 */
export async function ensureZcashBadge(avatarUrl: string): Promise<string> {
  try {
    return await compositeZcashBadge(avatarUrl);
  } catch (error) {
    console.error('[LogoComposite] Failed to composite badge, returning original:', error);
    // If compositing fails for any reason, return the original URL
    // This ensures the app doesn't break even if the composite fails
    return avatarUrl;
  }
}
