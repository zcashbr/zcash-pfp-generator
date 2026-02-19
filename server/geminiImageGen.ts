import { GoogleGenerativeAI } from "@google/generative-ai";
import { storagePut } from "./storage";

// Initialize Gemini AI with API key from environment
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

/**
 * Generate avatar image using Gemini 3 Pro Image Preview (Nano Banana Pro)
 * 
 * @param prompt - Complete avatar generation prompt
 * @returns URL of the generated image uploaded to S3
 */
export async function generateAvatarWithGemini(prompt: string): Promise<string> {
  try {
    // Select the Gemini 3 Pro Image Preview model
    const model = genAI.getGenerativeModel({ 
      model: "gemini-3-pro-image-preview" 
    });

    // Generate image with Pro quality settings
    const result = await model.generateContent({
      contents: [{
        role: "user",
        parts: [{
          text: prompt
        }]
      }],
      generationConfig: {
        // Image generation specific config
        temperature: 0.8,
        topK: 40,
        topP: 0.95,
      }
    });

    const response = result.response;
    
    // Extract image data from response
    // The API may return image in different formats depending on version
    let imageData: Buffer;
    
    if (response.candidates && response.candidates[0]) {
      const candidate = response.candidates[0];
      
      // Try to extract image from different possible response formats
      if (candidate.content?.parts?.[0]) {
        const part = candidate.content.parts[0];
        
        // Check if it's inline data (base64)
        if ('inlineData' in part && part.inlineData?.data) {
          imageData = Buffer.from(part.inlineData.data, 'base64');
        }
        // Check if it's a URL
        else if ('fileData' in part && part.fileData?.fileUri) {
          // Download from URL
          const imageResponse = await fetch(part.fileData.fileUri);
          imageData = Buffer.from(await imageResponse.arrayBuffer());
        }
        else {
          throw new Error("Unexpected image response format from Gemini API");
        }
      } else {
        throw new Error("No image data found in Gemini API response");
      }
    } else {
      throw new Error("No candidates in Gemini API response");
    }

    // Upload to S3
    const timestamp = Date.now();
    const randomSuffix = Math.random().toString(36).substring(7);
    const fileKey = `avatars/gemini-pro/${timestamp}-${randomSuffix}.png`;
    
    const { url } = await storagePut(fileKey, imageData, "image/png");
    
    return url;
    
  } catch (error) {
    console.error("Gemini Pro image generation error:", error);
    throw new Error(`Failed to generate avatar with Gemini Pro: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Edit existing avatar using Gemini 3 Pro with reference image
 * 
 * @param prompt - Edit instruction prompt
 * @param referenceImageUrl - URL of the base avatar to edit
 * @returns URL of the edited image uploaded to S3
 */
export async function editAvatarWithGemini(
  prompt: string, 
  referenceImageUrl: string
): Promise<string> {
  try {
    // Download reference image
    const imageResponse = await fetch(referenceImageUrl);
    const imageBuffer = Buffer.from(await imageResponse.arrayBuffer());
    const imageBase64 = imageBuffer.toString('base64');
    
    // Select the Gemini 3 Pro Image Preview model
    const model = genAI.getGenerativeModel({ 
      model: "gemini-3-pro-image-preview" 
    });

    // Generate edited image with reference
    const result = await model.generateContent({
      contents: [{
        role: "user",
        parts: [
          {
            inlineData: {
              mimeType: "image/png",
              data: imageBase64
            }
          },
          {
            text: prompt
          }
        ]
      }],
      generationConfig: {
        temperature: 0.7,
        topK: 40,
        topP: 0.95,
      }
    });

    const response = result.response;
    
    // Extract edited image data
    let imageData: Buffer;
    
    if (response.candidates && response.candidates[0]) {
      const candidate = response.candidates[0];
      
      if (candidate.content?.parts?.[0]) {
        const part = candidate.content.parts[0];
        
        if ('inlineData' in part && part.inlineData?.data) {
          imageData = Buffer.from(part.inlineData.data, 'base64');
        }
        else if ('fileData' in part && part.fileData?.fileUri) {
          const editedImageResponse = await fetch(part.fileData.fileUri);
          imageData = Buffer.from(await editedImageResponse.arrayBuffer());
        }
        else {
          throw new Error("Unexpected image response format from Gemini API");
        }
      } else {
        throw new Error("No image data found in Gemini API response");
      }
    } else {
      throw new Error("No candidates in Gemini API response");
    }

    // Upload edited image to S3
    const timestamp = Date.now();
    const randomSuffix = Math.random().toString(36).substring(7);
    const fileKey = `avatars/gemini-pro-edit/${timestamp}-${randomSuffix}.png`;
    
    const { url } = await storagePut(fileKey, imageData, "image/png");
    
    return url;
    
  } catch (error) {
    console.error("Gemini Pro avatar edit error:", error);
    throw new Error(`Failed to edit avatar with Gemini Pro: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}
