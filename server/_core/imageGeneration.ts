/**
 * Image generation helper using internal ImageService
 *
 * Example usage:
 *   const { url: imageUrl } = await generateImage({
 *     prompt: "A serene landscape with mountains"
 *   });
 *
 * For editing:
 *   const { url: imageUrl } = await generateImage({
 *     prompt: "Add a rainbow to this landscape",
 *     originalImages: [{
 *       url: "https://example.com/original.jpg",
 *       mimeType: "image/jpeg"
 *     }]
 *   });
 */
import { storagePut } from "server/storage";
import { ENV } from "./env";

export type GenerateImageOptions = {
  prompt: string;
  originalImages?: Array<{
    url?: string;
    b64Json?: string;
    mimeType?: string;
  }>;
};

export type GenerateImageResponse = {
  url?: string;
};

export async function generateImage(
  options: GenerateImageOptions
): Promise<GenerateImageResponse> {
  if (!ENV.forgeApiUrl) {
    throw new Error("BUILT_IN_FORGE_API_URL is not configured");
  }
  if (!ENV.forgeApiKey) {
    throw new Error("BUILT_IN_FORGE_API_KEY is not configured");
  }

  // Build the full URL by appending the service path to the base URL
  const baseUrl = ENV.forgeApiUrl.endsWith("/")
    ? ENV.forgeApiUrl
    : `${ENV.forgeApiUrl}/`;
  const fullUrl = new URL(
    "images.v1.ImageService/GenerateImage",
    baseUrl
  ).toString();

  const response = await fetch(fullUrl, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "connect-protocol-version": "1",
      authorization: `Bearer ${ENV.forgeApiKey}`,
    },
    body: JSON.stringify({
      prompt: options.prompt,
      original_images: options.originalImages || [],
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Image generation request failed (${response.status} ${response.statusText})${detail ? `: ${detail}` : ""}`
    );
  }

  const result = await response.json();
  
  // Log cost information (excluding large base64 image data)
  const { image, ...metadata } = result;
  console.log('[ImageGeneration] API Metadata:', JSON.stringify(metadata, null, 2));
  
  // Calculate cost based on token usage
  if (metadata.metaData?.usage) {
    try {
      const usage = JSON.parse(metadata.metaData.usage);
      
      // Gemini 2.5 Flash pricing (as of 2026)
      // Input: $0.30 per 1M tokens (text/image/video)
      // Output: $2.50 per 1M tokens (text)
      // Output (image): $30.00 per 1M tokens ($0.039 per 1290-token image)
      const INPUT_COST_PER_M = 0.30;
      const OUTPUT_TEXT_COST_PER_M = 2.50;
      const OUTPUT_IMAGE_COST_PER_M = 30.00;
      
      const promptTokens = usage.prompt_tokens || 0;
      const completionTokens = usage.completion_tokens || 0;
      const imageOutputTokens = usage.completion_tokens_details?.completion_tokens_modality?.image || 0;
      const textOutputTokens = completionTokens - imageOutputTokens;
      
      // Calculate costs
      const inputCost = (promptTokens / 1_000_000) * INPUT_COST_PER_M;
      const textOutputCost = (textOutputTokens / 1_000_000) * OUTPUT_TEXT_COST_PER_M;
      const imageOutputCost = (imageOutputTokens / 1_000_000) * OUTPUT_IMAGE_COST_PER_M;
      const totalCost = inputCost + textOutputCost + imageOutputCost;
      
      console.log('[ImageGeneration] 📊 Token Usage:');
      console.log(`  - Input tokens: ${promptTokens.toLocaleString()}`);
      console.log(`  - Output tokens (text): ${textOutputTokens.toLocaleString()}`);
      console.log(`  - Output tokens (image): ${imageOutputTokens.toLocaleString()}`);
      console.log(`  - Total tokens: ${usage.total_tokens.toLocaleString()}`);
      console.log('[ImageGeneration] 💰 Cost Breakdown:');
      console.log(`  - Input cost: $${inputCost.toFixed(6)}`);
      console.log(`  - Text output cost: $${textOutputCost.toFixed(6)}`);
      console.log(`  - Image output cost: $${imageOutputCost.toFixed(6)}`);
      console.log(`  - TOTAL COST: $${totalCost.toFixed(6)} (~$${(totalCost * 1000).toFixed(3)} per 1000 images)`);
    } catch (e) {
      console.error('[ImageGeneration] Failed to parse usage data:', e);
    }
  }
  
  const base64Data = result.image.b64Json;
  const buffer = Buffer.from(base64Data, "base64");

  // Save to S3
  const { url } = await storagePut(
    `generated/${Date.now()}.png`,
    buffer,
    result.image.mimeType
  );
  return {
    url,
  };
}
