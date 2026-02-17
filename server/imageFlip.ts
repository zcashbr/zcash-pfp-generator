/**
 * Image flip utility for ZEPE reference image
 * Horizontally flips an image URL and returns a new data URL
 */

import { createCanvas, loadImage } from "canvas";
import { storagePut } from "./storage";
import crypto from "crypto";

/**
 * Horizontally flip an image and upload it to S3
 * @param imageUrl - URL of the image to flip
 * @returns URL of the flipped image in S3
 */
export async function flipImageHorizontally(imageUrl: string): Promise<string> {
  try {
    // Load the image
    const image = await loadImage(imageUrl);
    
    // Create canvas with same dimensions
    const canvas = createCanvas(image.width, image.height);
    const ctx = canvas.getContext("2d");
    
    // Flip horizontally: translate to right edge, scale x by -1
    ctx.translate(image.width, 0);
    ctx.scale(-1, 1);
    
    // Draw the flipped image
    ctx.drawImage(image, 0, 0);
    
    // Convert canvas to buffer
    const buffer = canvas.toBuffer("image/png");
    
    // Generate unique filename for flipped image
    const hash = crypto.createHash("md5").update(imageUrl + "-flipped").digest("hex");
    const filename = `zepe-flipped-${hash.substring(0, 16)}.png`;
    
    // Upload to S3
    const { url } = await storagePut(filename, buffer, "image/png");
    
    return url;
  } catch (error) {
    console.error("[ImageFlip] Failed to flip image:", error);
    // If flip fails, return original image
    return imageUrl;
  }
}
