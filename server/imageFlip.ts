/**
 * Image flip utility for ZEPE reference image
 * Horizontally flips an image URL and returns a new data URL
 */

import sharp from "sharp";
import { storagePut } from "./storage";
import crypto from "crypto";

/**
 * Horizontally flip an image and upload it to S3
 * @param imageUrl - URL of the image to flip
 * @returns URL of the flipped image in S3
 */
/**
 * Load ZEPE reference image and optionally flip it based on face direction
 * 
 * @param faceDirection - "left", "center", or "right"
 * @returns URL of the ZEPE image (flipped if needed)
 */
export async function getZepeImage(faceDirection: "left" | "center" | "right"): Promise<string> {
  const fs = await import("fs/promises");
  const path = await import("path");
  
  const zepeReferencePath = path.join(process.cwd(), "assets", "zepe-reference.jpg");

  // For center direction, upload original image
  if (faceDirection === "center") {
    const imageBuffer = await fs.readFile(zepeReferencePath);
    const hash = crypto.createHash("md5").update("zepe-center").digest("hex");
    const filename = `zepe-center-${hash.substring(0, 16)}.jpg`;
    const { url } = await storagePut(filename, imageBuffer, "image/jpeg");
    return url;
  }

  // For left or right, flip the image
  const imageBuffer = await fs.readFile(zepeReferencePath);
  const flippedBuffer = await sharp(imageBuffer)
    .flop() // Horizontal flip
    .png()
    .toBuffer();
  
  const hash = crypto.createHash("md5").update(`zepe-${faceDirection}`).digest("hex");
  const filename = `zepe-${faceDirection}-${hash.substring(0, 16)}.png`;
  const { url } = await storagePut(filename, flippedBuffer, "image/png");
  return url;
}

export async function flipImageHorizontally(imageUrl: string): Promise<string> {
  try {
    // Fetch the image
    const response = await fetch(imageUrl);
    if (!response.ok) {
      throw new Error(`Failed to fetch image: ${response.statusText}`);
    }
    
    const imageBuffer = Buffer.from(await response.arrayBuffer());
    
    // Flip horizontally using sharp
    const flippedBuffer = await sharp(imageBuffer)
      .flop() // Horizontal flip
      .png()
      .toBuffer();
    
    // Generate unique filename for flipped image
    const hash = crypto.createHash("md5").update(imageUrl + "-flipped").digest("hex");
    const filename = `zepe-flipped-${hash.substring(0, 16)}.png`;
    
    // Upload to S3
    const { url } = await storagePut(filename, flippedBuffer, "image/png");
    
    return url;
  } catch (error) {
    console.error("[ImageFlip] Failed to flip image:", error);
    // If flip fails, return original image
    return imageUrl;
  }
}
