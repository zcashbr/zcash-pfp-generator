/**
 * Google Cloud Vertex AI Imagen 3 integration
 * 
 * This module provides image generation using Google's Imagen 3 model.
 * Configured for us-central1 region with proper authentication.
 */

import { VertexAI } from "@google-cloud/vertexai";

// Initialize Vertex AI client
const projectId = process.env.GOOGLE_CLOUD_PROJECT_ID;
const serviceAccountJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON 
  ? JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON)
  : undefined;

if (!projectId) {
  throw new Error("GOOGLE_CLOUD_PROJECT_ID environment variable is required");
}

if (!serviceAccountJson) {
  throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON environment variable is required");
}

const vertexAI = new VertexAI({
  project: projectId,
  location: "us-central1", // Region with Imagen 3 support
  googleAuthOptions: {
    credentials: serviceAccountJson,
  },
});

const generativeModel = vertexAI.preview.getGenerativeModel({
  model: "imagen-3.0-generate-001",
});

export interface GenerateImageOptions {
  prompt: string;
}

export interface EditImageOptions {
  prompt: string;
  referenceImageUrl: string;
}

export interface ImageGenerationResult {
  url: string;
}

/**
 * Generate a new image using Imagen 3
 */
export async function generateImageWithImagen3(
  options: GenerateImageOptions
): Promise<ImageGenerationResult> {
  try {
    console.log(`[Imagen 3] Generating image with prompt: ${options.prompt.substring(0, 100)}...`);
    
    const result = await generativeModel.generateContent({
      contents: [{
        role: "user",
        parts: [{ text: options.prompt }]
      }],
    });

    const response = result.response;
    
    // Extract image from response
    if (response.candidates && response.candidates[0]?.content?.parts) {
      const imagePart = response.candidates[0].content.parts.find(
        (part: any) => part.inlineData?.mimeType?.startsWith("image/")
      );
      
      if (imagePart?.inlineData?.data) {
        // Convert base64 to data URL
        const mimeType = imagePart.inlineData.mimeType;
        const base64Data = imagePart.inlineData.data;
        const dataUrl = `data:${mimeType};base64,${base64Data}`;
        
        console.log(`[Imagen 3] ✅ Image generated successfully`);
        return { url: dataUrl };
      }
    }

    throw new Error("No image data found in Imagen 3 response");
  } catch (error: any) {
    console.error(`[Imagen 3] Generation error:`, error);
    throw new Error(`Imagen 3 generation failed: ${error.message}`);
  }
}

/**
 * Edit an existing image using Imagen 3
 */
export async function editImageWithImagen3(
  options: EditImageOptions
): Promise<ImageGenerationResult> {
  try {
    console.log(`[Imagen 3] Editing image with prompt: ${options.prompt.substring(0, 100)}...`);
    console.log(`[Imagen 3] Reference image: ${options.referenceImageUrl.substring(0, 100)}...`);
    
    // Fetch the reference image
    const imageResponse = await fetch(options.referenceImageUrl);
    if (!imageResponse.ok) {
      throw new Error(`Failed to fetch reference image: ${imageResponse.statusText}`);
    }
    
    const imageBuffer = await imageResponse.arrayBuffer();
    const base64Image = Buffer.from(imageBuffer).toString("base64");
    const mimeType = imageResponse.headers.get("content-type") || "image/png";
    
    const result = await generativeModel.generateContent({
      contents: [{
        role: "user",
        parts: [
          { text: options.prompt },
          {
            inlineData: {
              mimeType,
              data: base64Image,
            },
          },
        ]
      }],
    });

    const response = result.response;
    
    // Extract image from response
    if (response.candidates && response.candidates[0]?.content?.parts) {
      const imagePart = response.candidates[0].content.parts.find(
        (part: any) => part.inlineData?.mimeType?.startsWith("image/")
      );
      
      if (imagePart?.inlineData?.data) {
        const mimeType = imagePart.inlineData.mimeType;
        const base64Data = imagePart.inlineData.data;
        const dataUrl = `data:${mimeType};base64,${base64Data}`;
        
        console.log(`[Imagen 3] ✅ Image edited successfully`);
        return { url: dataUrl };
      }
    }

    throw new Error("No image data found in Imagen 3 edit response");
  } catch (error: any) {
    console.error(`[Imagen 3] Edit error:`, error);
    throw new Error(`Imagen 3 edit failed: ${error.message}`);
  }
}
