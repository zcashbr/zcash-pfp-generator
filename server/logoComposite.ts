/**
 * Logo Composite Utility — On-Demand Badge Placement
 * 
 * Full Zcash ecosystem logo catalog. The user picks which organization logo
 * they want on their avatar's chest, and this module composites it at a fixed position.
 */

import sharp from "sharp";
import { storagePut } from "./storage";
import crypto from "crypto";

// ─── LOGO CATALOG ────────────────────────────────────────────────────────────
// Organized by organization. Each entry has an id, label, organization group,
// thumbnail URL (for the picker), and the CDN URL of the full-res logo.

export interface LogoEntry {
  id: string;
  label: string;
  group: string;
  url: string;        // CDN URL of the logo PNG (transparent bg)
  thumbnail: string;  // Same as url (used for picker preview)
}

const LOGO_CATALOG: LogoEntry[] = [
  // ── Zcash Brandmarks ──
  { id: "zcash-yellow",    label: "Zcash Yellow",     group: "Zcash",          url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/RrixmOxtFKyPhuZe.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/RrixmOxtFKyPhuZe.png" },
  { id: "zcash-white",     label: "Zcash White",      group: "Zcash",          url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/PcrHilImtvuQTTEL.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/PcrHilImtvuQTTEL.png" },
  { id: "zcash-black",     label: "Zcash Black",      group: "Zcash",          url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/gFTndVtSYEKpxXoM.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/gFTndVtSYEKpxXoM.png" },


  // ── Zashi ──
  { id: "zashi",           label: "Zashi",            group: "Zashi",          url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/GfWiPXtUDUJzwOYT.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/GfWiPXtUDUJzwOYT.png" },

  // ── Shielded Labs ──
  { id: "shielded-labs",   label: "Shielded Labs",    group: "Shielded Labs",  url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/AHPQHsFcgvDRgBPE.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/AHPQHsFcgvDRgBPE.png" },

  // ── ZecHub ──
  { id: "zechub-blue",     label: "ZecHub Blue",      group: "ZecHub",         url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/gqaLWbraaMfpsmZf.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/gqaLWbraaMfpsmZf.png" },
  { id: "zechub-white",    label: "ZecHub White",     group: "ZecHub",         url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/uuuLGBTWLxfTUPOQ.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/uuuLGBTWLxfTUPOQ.png" },

  // ── Zcash Brazil ──
  { id: "zcash-brazil",    label: "Zcash Brazil",     group: "Zcash Brazil",   url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/VgIwutKJHhrMraCe.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/VgIwutKJHhrMraCe.png" },

  // ── Brave ──
  { id: "brave",           label: "Brave",            group: "Brave",          url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/efoolyLvLzTLfRKL.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/efoolyLvLzTLfRKL.png" },

  // ── Zcash Foundation ──
  { id: "zcash-foundation", label: "Zcash Foundation",  group: "Foundation",     url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/kJcJjAYkCJtKYYwE.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/kJcJjAYkCJtKYYwE.png" },

  // ── Privacy is Normal ──
  { id: "privacy-normal",   label: "Privacy is Normal", group: "Community",      url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/NpArUHzjjijGeTJx.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/NpArUHzjjijGeTJx.png" },

  // ── ZK AV Club ──
  { id: "zkavclub-white",   label: "ZK AV Club",        group: "ZK AV Club",     url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/yrSarAzVWMAzwlBx.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/yrSarAzVWMAzwlBx.png" },
  { id: "zkavclub-red",     label: "ZK AV Club Red",    group: "ZK AV Club",     url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/ZPVhuAhKYuLZnvSc.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/ZPVhuAhKYuLZnvSc.png" },

  // ── Zcash en Español ──
  { id: "zcash-espanol",    label: "Zcash en Español",  group: "Zcash en Español", url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/rZUwwZXFpmJPDjWt.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/rZUwwZXFpmJPDjWt.png" },

  // ── Zingo ──
  { id: "zingo",            label: "Zingo",             group: "Zingo",          url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/DODtSTjGXndUjdCW.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/DODtSTjGXndUjdCW.png" },

  // ── ZODL ──
  { id: "zodl-black",       label: "ZODL Black",        group: "ZODL",           url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/qONuLrfXUXjdGpwJ.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/qONuLrfXUXjdGpwJ.png" },
  { id: "zodl-white",       label: "ZODL White",        group: "ZODL",           url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/RqVxZAKYOmXalLaO.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/RqVxZAKYOmXalLaO.png" },
  { id: "zodl-black-circle", label: "ZODL Black Circle",  group: "ZODL",           url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/qmWzqnLAEFwqnzwY.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/qmWzqnLAEFwqnzwY.png" },
  { id: "zodl-white-circle", label: "ZODL White Circle",  group: "ZODL",           url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/rorfiCxeucnSSgTL.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/rorfiCxeucnSSgTL.png" },
  { id: "zodl-vertical-black", label: "ZODL Vertical Black", group: "ZODL",           url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/AiNdpiqvWmSkiZif.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/AiNdpiqvWmSkiZif.png" },
  { id: "zodl-vertical-white", label: "ZODL Vertical White", group: "ZODL",           url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/YLUQqsqSfagzWFvH.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/YLUQqsqSfagzWFvH.png" },
  { id: "zodl-horizontal-black", label: "ZODL Horizontal Black", group: "ZODL",           url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/hwUXwtFQpiQwIZdX.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/hwUXwtFQpiQwIZdX.png" },
  { id: "zodl-horizontal-white", label: "ZODL Horizontal White", group: "ZODL",           url: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/egJWrjNuFDUtZNCi.png", thumbnail: "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/egJWrjNuFDUtZNCi.png" },
];

// Build a lookup map for quick access
const LOGO_MAP: Record<string, LogoEntry> = {};
for (const logo of LOGO_CATALOG) {
  LOGO_MAP[logo.id] = logo;
}

// Cache the logo buffers to avoid re-downloading
const cachedLogos: Record<string, Buffer> = {};

async function getLogoBuffer(logoId: string): Promise<Buffer> {
  if (cachedLogos[logoId]) return cachedLogos[logoId];
  
  const logo = LOGO_MAP[logoId];
  if (!logo) {
    throw new Error(`Unknown logo: ${logoId}. Available: ${LOGO_CATALOG.map(l => l.id).join(", ")}`);
  }
  
  const response = await fetch(logo.url);
  if (!response.ok) {
    throw new Error(`Failed to fetch logo (${logoId}): ${response.status}`);
  }
  const arrayBuffer = await response.arrayBuffer();
  cachedLogos[logoId] = Buffer.from(arrayBuffer);
  return cachedLogos[logoId];
}

/**
 * Badge position configuration (relative to image dimensions, 0-1 range).
 * Positioned on the chest area of the t-shirt, adjusted based on face direction.
 */
const BADGE_CONFIG = {
  // Center position (for front-facing avatars)
  centerX: 0.66,     // Right side of chest (viewer's right) — pixel-verified against 3 reference images
  centerY: 0.88,     // Very low on chest, near bottom of image — pixel-verified match
  sizeRatio: 0.11,   // 11% of image width — user-requested reduction from 12%
  
  // Horizontal offset adjustments for different face directions
  leftFacingX: 0.58,   // When avatar faces left, logo shifts left to stay on visible chest
  rightFacingX: 0.74,  // When avatar faces right, logo shifts right to stay on visible chest
};

/**
 * Composite a logo onto an avatar image at a chest position adjusted for face direction.
 * 
 * @param avatarUrl - URL of the avatar image (plain black t-shirt, no logo)
 * @param logoId - Which logo to use (e.g. "zcash-yellow", "ecc-red", "zechub-blue")
 * @param faceDirection - Direction the avatar is facing ("left", "center", "right")
 * @returns URL of the composited image stored in S3
 */
export async function compositeZcashBadge(
  avatarUrl: string,
  logoId: string = "zcash-yellow",
  faceDirection: "left" | "center" | "right" = "center",
  offsetX: number = 0,  // Custom X offset in percentage (-50 to +50)
  offsetY: number = 0,  // Custom Y offset in percentage (-50 to +50)
  scale: number = 100   // Logo scale in percentage (50 to 200, default 100)
): Promise<string> {
  try {
    // Download the avatar
    const avatarResponse = await fetch(avatarUrl);
    if (!avatarResponse.ok) {
      throw new Error(`Failed to fetch avatar: ${avatarResponse.status}`);
    }
    const avatarBuffer = Buffer.from(await avatarResponse.arrayBuffer());
    
    const avatarMeta = await sharp(avatarBuffer).metadata();
    const imgWidth = avatarMeta.width || 1024;
    const imgHeight = avatarMeta.height || 1024;
    
    // Get the logo
    const logoBuffer = await getLogoBuffer(logoId);
    
    // Calculate badge size and position based on face direction
    // Apply scale multiplier (scale is in percentage, so divide by 100)
    const baseSize = Math.floor(imgWidth * BADGE_CONFIG.sizeRatio);
    const badgeSize = Math.floor(baseSize * (scale / 100));
    
    // Adjust horizontal position based on face direction
    let centerXRatio: number;
    if (faceDirection === "left") {
      centerXRatio = BADGE_CONFIG.leftFacingX;
    } else if (faceDirection === "right") {
      centerXRatio = BADGE_CONFIG.rightFacingX;
    } else {
      centerXRatio = BADGE_CONFIG.centerX;
    }
    
    // Apply custom offsets (convert percentage to pixels)
    const offsetXPixels = Math.floor(imgWidth * (offsetX / 100));
    const offsetYPixels = Math.floor(imgHeight * (offsetY / 100));
    
    const centerX = Math.floor(imgWidth * centerXRatio) + offsetXPixels;
    const centerY = Math.floor(imgHeight * BADGE_CONFIG.centerY) + offsetYPixels;
    
    // Trim transparent padding from the logo first, then resize
    const trimmedLogo = await sharp(logoBuffer)
      .trim()  // Remove transparent padding
      .png()
      .toBuffer();
    
    const resizedLogo = await sharp(trimmedLogo)
      .resize(badgeSize, badgeSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    
    // Calculate top-left position for composite
    let compositeX = centerX - Math.floor(badgeSize / 2);
    let compositeY = centerY - Math.floor(badgeSize / 2);
    
    // Clamp to image bounds
    compositeX = Math.max(0, Math.min(compositeX, imgWidth - badgeSize));
    compositeY = Math.max(0, Math.min(compositeY, imgHeight - badgeSize));
    
    const logoLabel = LOGO_MAP[logoId]?.label || logoId;
    console.log(`[LogoComposite] Placing "${logoLabel}" at (${compositeX}, ${compositeY}), size=${badgeSize}px on ${imgWidth}x${imgHeight} image`);
    
    // Composite the logo onto the avatar
    const result = await sharp(avatarBuffer)
      .composite([{
        input: resizedLogo,
        left: compositeX,
        top: compositeY,
        blend: 'over',
      }])
      .png()
      .toBuffer();
    
    // Upload to S3
    const hash = crypto.randomBytes(8).toString('hex');
    const { url } = await storagePut(
      `generated/branded-${Date.now()}-${hash}.png`,
      result,
      'image/png'
    );
    
    return url;
  } catch (error) {
    console.error('[LogoComposite] Failed to composite logo:', error);
    // Return the original avatar URL as fallback
    return avatarUrl;
  }
}

/**
 * Get the full logo catalog organized by group.
 * Used by the frontend to display the logo picker.
 */
export function getAvailableBrandmarks(): LogoEntry[] {
  return [...LOGO_CATALOG];
}

/**
 * Get logos grouped by organization for the UI.
 */
export function getLogosGrouped(): Record<string, LogoEntry[]> {
  const groups: Record<string, LogoEntry[]> = {};
  for (const logo of LOGO_CATALOG) {
    if (!groups[logo.group]) groups[logo.group] = [];
    groups[logo.group].push(logo);
  }
  return groups;
}
