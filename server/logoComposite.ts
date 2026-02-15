/**
 * Logo Composite Utility — Hybrid Intelligent Approach
 * 
 * Uses BOTH strategies and picks the best result for each avatar:
 * 
 * Strategy A: AI-generated logo
 *   - The AI prompt instructs it to draw a golden circle badge with the Zcash "Ƶ" on the chest
 *   - When the AI nails it, the result looks organic and perfectly integrated
 * 
 * Strategy B: Post-processing overlay
 *   - We composite the official Zcash brandmark at a fixed position on the chest
 *   - This guarantees 100% correct logo but may look slightly overlaid
 * 
 * Decision logic:
 *   1. Analyze the AI-generated image's chest area for a golden circular badge
 *   2. If a well-formed golden circle is detected in the correct region → keep AI version (Strategy A)
 *   3. If no badge or a malformed badge is detected → apply overlay (Strategy B)
 *   4. The overlay badge is LARGER and more prominent than before
 * 
 * Available brandmark variants (official Zcash Secondary Brandmark):
 * - Yellow: for dark hoodies (default - most avatars have dark hoodies)
 * - White: for very dark or black areas  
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
 * Fixed badge position configuration (relative to image dimensions, 0-1 range).
 * LARGER than before: sizeRatio increased from 0.12 to 0.16 for more prominence.
 */
const BADGE_CONFIG = {
  centerX: 0.42,   // Slightly left of center (character's left chest)
  centerY: 0.79,   // Lower chest area
  sizeRatio: 0.16,  // 16% of image width — LARGER and more prominent
};

/**
 * Region where we expect the AI to draw a golden badge on the chest.
 * Used for detection of AI-generated logos.
 */
const DETECTION_REGION = {
  // The region to scan (relative to image dimensions)
  left: 0.25,
  top: 0.65,
  right: 0.60,
  bottom: 0.95,
};

// Golden yellow color range for detection (Zcash brand yellow #F4B728)
const GOLDEN_YELLOW = {
  rMin: 180, rMax: 255,
  gMin: 140, gMax: 220,
  bMin: 0,   bMax: 80,
};

interface BadgeDetectionResult {
  found: boolean;
  confidence: number;       // 0-1, how confident we are a good badge exists
  goldenPixelRatio: number; // ratio of golden pixels in the detection region
  circularityScore: number; // how circular the golden cluster is (0-1)
  centerX: number;
  centerY: number;
  estimatedDiameter: number;
}

/**
 * Analyze the chest area of an AI-generated avatar to detect if the AI
 * successfully drew a golden circular Zcash badge.
 */
async function detectAIBadge(imageBuffer: Buffer): Promise<BadgeDetectionResult> {
  const metadata = await sharp(imageBuffer).metadata();
  const imgW = metadata.width || 1024;
  const imgH = metadata.height || 1024;

  // Extract the detection region
  const regionLeft = Math.floor(imgW * DETECTION_REGION.left);
  const regionTop = Math.floor(imgH * DETECTION_REGION.top);
  const regionWidth = Math.floor(imgW * (DETECTION_REGION.right - DETECTION_REGION.left));
  const regionHeight = Math.floor(imgH * (DETECTION_REGION.bottom - DETECTION_REGION.top));

  const { data, info } = await sharp(imageBuffer)
    .extract({
      left: regionLeft,
      top: regionTop,
      width: Math.min(regionWidth, imgW - regionLeft),
      height: Math.min(regionHeight, imgH - regionTop),
    })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const channels = info.channels;
  const totalPixels = info.width * info.height;

  // Find golden yellow pixels
  const goldenPixels: Array<{ x: number; y: number }> = [];
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const idx = (y * info.width + x) * channels;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      if (
        r >= GOLDEN_YELLOW.rMin && r <= GOLDEN_YELLOW.rMax &&
        g >= GOLDEN_YELLOW.gMin && g <= GOLDEN_YELLOW.gMax &&
        b >= GOLDEN_YELLOW.bMin && b <= GOLDEN_YELLOW.bMax
      ) {
        goldenPixels.push({ x, y });
      }
    }
  }

  const goldenPixelRatio = goldenPixels.length / totalPixels;

  if (goldenPixels.length < 50) {
    return {
      found: false,
      confidence: 0,
      goldenPixelRatio,
      circularityScore: 0,
      centerX: 0,
      centerY: 0,
      estimatedDiameter: 0,
    };
  }

  // Calculate centroid of golden pixels
  let sumX = 0, sumY = 0;
  for (const p of goldenPixels) {
    sumX += p.x;
    sumY += p.y;
  }
  const centroidX = sumX / goldenPixels.length;
  const centroidY = sumY / goldenPixels.length;

  // Calculate average distance from centroid (for circularity)
  let sumDist = 0;
  let sumDistSq = 0;
  for (const p of goldenPixels) {
    const dist = Math.sqrt((p.x - centroidX) ** 2 + (p.y - centroidY) ** 2);
    sumDist += dist;
    sumDistSq += dist * dist;
  }
  const avgDist = sumDist / goldenPixels.length;
  const variance = (sumDistSq / goldenPixels.length) - (avgDist * avgDist);
  const stdDev = Math.sqrt(Math.max(0, variance));

  // Circularity: a perfect circle has low stdDev relative to avgDist
  // coefficient of variation (CV) < 0.3 indicates good circularity
  const cv = avgDist > 0 ? stdDev / avgDist : 1;
  const circularityScore = Math.max(0, Math.min(1, 1 - cv));

  // Estimated diameter
  const estimatedDiameter = avgDist * 2;

  // Expected badge diameter range (relative to region width)
  const minExpectedDiam = info.width * 0.10;  // At least 10% of region
  const maxExpectedDiam = info.width * 0.70;  // At most 70% of region

  const sizeOk = estimatedDiameter >= minExpectedDiam && estimatedDiameter <= maxExpectedDiam;

  // Confidence scoring
  let confidence = 0;

  // Golden pixel ratio should be between 1% and 20% of the region
  if (goldenPixelRatio >= 0.01 && goldenPixelRatio <= 0.20) {
    confidence += 0.3;
  } else if (goldenPixelRatio >= 0.005) {
    confidence += 0.1;
  }

  // Circularity score
  if (circularityScore >= 0.6) {
    confidence += 0.4;
  } else if (circularityScore >= 0.4) {
    confidence += 0.2;
  }

  // Size check
  if (sizeOk) {
    confidence += 0.3;
  }

  const found = confidence >= 0.6;

  // Convert centroid back to full image coordinates
  const absoluteCenterX = regionLeft + centroidX;
  const absoluteCenterY = regionTop + centroidY;

  return {
    found,
    confidence,
    goldenPixelRatio,
    circularityScore,
    centerX: absoluteCenterX,
    centerY: absoluteCenterY,
    estimatedDiameter,
  };
}

/**
 * Analyze the chest area around the badge position to determine
 * which brandmark color variant provides the best contrast.
 */
async function detectBestVariant(imageBuffer: Buffer): Promise<"yellow" | "white" | "black"> {
  const metadata = await sharp(imageBuffer).metadata();
  const width = metadata.width || 1024;
  const height = metadata.height || 1024;
  
  const sampleSize = Math.floor(width * BADGE_CONFIG.sizeRatio * 1.5);
  const sampleX = Math.max(0, Math.floor(width * BADGE_CONFIG.centerX - sampleSize / 2));
  const sampleY = Math.max(0, Math.floor(height * BADGE_CONFIG.centerY - sampleSize / 2));
  
  const { data, info } = await sharp(imageBuffer)
    .extract({
      left: sampleX,
      top: sampleY,
      width: Math.min(sampleSize, width - sampleX),
      height: Math.min(sampleSize, height - sampleY),
    })
    .raw()
    .toBuffer({ resolveWithObject: true });
  
  const channels = info.channels;
  const totalPixels = info.width * info.height;
  
  let totalBrightness = 0;
  for (let i = 0; i < totalPixels; i++) {
    const idx = i * channels;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    totalBrightness += (0.299 * r + 0.587 * g + 0.114 * b);
  }
  
  const avgBrightness = totalBrightness / totalPixels;
  
  console.log(`[LogoComposite] Chest area avg brightness: ${avgBrightness.toFixed(1)}`);
  
  if (avgBrightness < 160) {
    return "yellow";
  } else {
    return "black";
  }
}

/**
 * Composite the official Zcash brandmark onto an avatar image at a fixed position.
 * Uses a LARGER badge size (16% of image width) for better visibility.
 */
export async function compositeZcashBadge(avatarUrl: string): Promise<string> {
  const avatarResponse = await fetch(avatarUrl);
  if (!avatarResponse.ok) {
    throw new Error(`Failed to fetch avatar: ${avatarResponse.status}`);
  }
  const avatarBuffer = Buffer.from(await avatarResponse.arrayBuffer());
  
  const avatarMeta = await sharp(avatarBuffer).metadata();
  const imgWidth = avatarMeta.width || 1024;
  const imgHeight = avatarMeta.height || 1024;
  
  const variant = await detectBestVariant(avatarBuffer);
  console.log(`[LogoComposite] Using ${variant} brandmark variant`);
  
  const brandmarkBuffer = await getBrandmarkBuffer(variant);
  
  const badgeSize = Math.floor(imgWidth * BADGE_CONFIG.sizeRatio);
  const centerX = Math.floor(imgWidth * BADGE_CONFIG.centerX);
  const centerY = Math.floor(imgHeight * BADGE_CONFIG.centerY);
  
  const resizedBadge = await sharp(brandmarkBuffer)
    .resize(badgeSize, badgeSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  
  let compositeX = centerX - Math.floor(badgeSize / 2);
  let compositeY = centerY - Math.floor(badgeSize / 2);
  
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
  
  const hash = crypto.randomBytes(8).toString('hex');
  const { url } = await storagePut(
    `generated/composited-${Date.now()}-${hash}.png`,
    result,
    'image/png'
  );
  
  return url;
}

/**
 * HYBRID INTELLIGENT APPROACH
 * 
 * Analyzes the AI-generated avatar and decides whether to:
 * - Keep the AI's own logo (if it drew a good golden circular badge)
 * - Overlay the official brandmark (if the AI's attempt is poor or missing)
 * 
 * This gives the best of both worlds: organic AI logos when they work,
 * guaranteed correct logos when they don't.
 */
export async function ensureZcashBadge(avatarUrl: string, sessionId?: string): Promise<string> {
  try {
    // Step 1: Download the avatar
    const avatarResponse = await fetch(avatarUrl);
    if (!avatarResponse.ok) {
      throw new Error(`Failed to fetch avatar: ${avatarResponse.status}`);
    }
    const avatarBuffer = Buffer.from(await avatarResponse.arrayBuffer());

    // Step 2: Detect if the AI drew a good badge
    const detection = await detectAIBadge(avatarBuffer);
    
    console.log(`[LogoComposite] AI badge detection: found=${detection.found}, confidence=${detection.confidence.toFixed(2)}, goldenRatio=${detection.goldenPixelRatio.toFixed(4)}, circularity=${detection.circularityScore.toFixed(2)}, diameter=${detection.estimatedDiameter.toFixed(0)}`);

    if (detection.found && detection.confidence >= 0.7) {
      // AI drew a good badge! Keep the original.
      console.log(`[LogoComposite] ✓ AI logo ACCEPTED (confidence: ${detection.confidence.toFixed(2)}) — keeping original`);
      return avatarUrl;
    }

    // Step 3: AI logo not good enough — apply the official overlay
    console.log(`[LogoComposite] ✗ AI logo REJECTED (confidence: ${detection.confidence.toFixed(2)}) — applying official overlay`);
    
    const avatarMeta = await sharp(avatarBuffer).metadata();
    const imgWidth = avatarMeta.width || 1024;
    const imgHeight = avatarMeta.height || 1024;
    
    const variant = await detectBestVariant(avatarBuffer);
    console.log(`[LogoComposite] Using ${variant} brandmark variant`);
    
    const brandmarkBuffer = await getBrandmarkBuffer(variant);
    
    const badgeSize = Math.floor(imgWidth * BADGE_CONFIG.sizeRatio);
    const centerX = Math.floor(imgWidth * BADGE_CONFIG.centerX);
    const centerY = Math.floor(imgHeight * BADGE_CONFIG.centerY);
    
    const resizedBadge = await sharp(brandmarkBuffer)
      .resize(badgeSize, badgeSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    
    let compositeX = centerX - Math.floor(badgeSize / 2);
    let compositeY = centerY - Math.floor(badgeSize / 2);
    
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
    
    const hash = crypto.randomBytes(8).toString('hex');
    const { url } = await storagePut(
      `generated/composited-${Date.now()}-${hash}.png`,
      result,
      'image/png'
    );
    
    return url;
  } catch (error) {
    console.error('[LogoComposite] Failed to process badge, returning original:', error);
    return avatarUrl;
  }
}
