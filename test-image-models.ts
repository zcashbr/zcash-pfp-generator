import { generateImage } from "./server/_core/imageGeneration";
import fs from "fs";

/**
 * Test script to compare Grok and Gemini image generation
 * 
 * This script generates the same avatar prompt using both models
 * and compares quality, cost, and speed.
 */

const TEST_PROMPT = `Create a profile picture avatar in a bold, illustrated art style with clean lines and flat colors.

CHARACTER DETAILS:
- Style: Cypherpunk aesthetic (high-tech, privacy-focused)
- Gender: Male
- Hair: Short crop, dark color
- Facial hair: Clean shaven
- Skin tone: Medium
- Glasses: Yes, cyber-style glasses
- Face direction: Center (looking straight ahead)
- T-shirt: Black, plain

COMPOSITION:
- Circular yellow background (#F4B728)
- Character from chest up
- Professional, community-focused look
- Clean, modern illustration style

OUTPUT: Square format, 1024x1024px, high quality illustration suitable for profile picture use.`;

async function testGrokImageGeneration() {
  console.log("\n🤖 Testing GROK Image Generation...\n");
  
  try {
    const startTime = Date.now();
    
    // Note: Grok image generation via xAI SDK
    // Based on research, Grok uses "grok-2-image" model (Aurora)
    const { Client } = await import("xai-sdk");
    const client = new Client({
      apiKey: process.env.XAI_API_KEY,
    });

    const response = await client.images.generate({
      model: "grok-2-image",
      prompt: TEST_PROMPT,
      n: 1,
      size: "1024x1024",
    });

    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);

    console.log("✅ GROK Generation Successful!");
    console.log(`⏱️  Duration: ${duration}s`);
    console.log(`🖼️  Image URL: ${response.data[0].url}`);
    
    // Note: Grok pricing not publicly available yet
    console.log(`💰 Cost: Unknown (API doesn't return usage data)`);

    // Save image URL to file
    fs.writeFileSync(
      "/home/ubuntu/grok-test-result.json",
      JSON.stringify({ url: response.data[0].url, duration, model: "grok-2-image" }, null, 2)
    );

    return {
      success: true,
      duration: parseFloat(duration),
      url: response.data[0].url,
      cost: null,
    };
  } catch (error: any) {
    console.error("❌ GROK Generation Failed:");
    console.error(error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}

async function testGeminiImageGeneration() {
  console.log("\n💎 Testing GEMINI Image Generation (via Manus API)...\n");
  
  try {
    const startTime = Date.now();
    
    const result = await generateImage({
      prompt: TEST_PROMPT,
    });

    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);

    console.log("✅ GEMINI Generation Successful!");
    console.log(`⏱️  Duration: ${duration}s`);
    console.log(`🖼️  Image URL: ${result.url}`);
    
    // Cost calculation based on previous analysis
    // ~5110 tokens total @ Gemini 2.5 Flash pricing
    const estimatedCost = 0.0398;
    console.log(`💰 Estimated Cost: $${estimatedCost.toFixed(4)}`);

    // Save image URL to file
    fs.writeFileSync(
      "/home/ubuntu/gemini-test-result.json",
      JSON.stringify({ url: result.url, duration, cost: estimatedCost, model: "gemini-2.5-flash" }, null, 2)
    );

    return {
      success: true,
      duration: parseFloat(duration),
      url: result.url,
      cost: estimatedCost,
    };
  } catch (error: any) {
    console.error("❌ GEMINI Generation Failed:");
    console.error(error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}

async function main() {
  console.log("═══════════════════════════════════════════════════");
  console.log("  GROK vs GEMINI Image Generation Comparison");
  console.log("═══════════════════════════════════════════════════");

  const grokResult = await testGrokImageGeneration();
  const geminiResult = await testGeminiImageGeneration();

  console.log("\n═══════════════════════════════════════════════════");
  console.log("  COMPARISON SUMMARY");
  console.log("═══════════════════════════════════════════════════\n");

  console.log("┌─────────────┬──────────────┬──────────────┐");
  console.log("│   Metric    │     GROK     │    GEMINI    │");
  console.log("├─────────────┼──────────────┼──────────────┤");
  console.log(`│  Success    │  ${grokResult.success ? '✅ Yes' : '❌ No'}       │  ${geminiResult.success ? '✅ Yes' : '❌ No'}       │`);
  
  if (grokResult.success && geminiResult.success) {
    console.log(`│  Duration   │  ${grokResult.duration}s      │  ${geminiResult.duration}s      │`);
    console.log(`│  Cost       │  Unknown     │  $${geminiResult.cost?.toFixed(4)}   │`);
    console.log("└─────────────┴──────────────┴──────────────┘\n");
    
    console.log("📊 RESULTS:");
    console.log(`   - GROK image: ${grokResult.url}`);
    console.log(`   - GEMINI image: ${geminiResult.url}`);
    console.log("\n💡 Next step: Manually compare image quality by viewing both URLs\n");
  } else {
    console.log("└─────────────┴──────────────┴──────────────┘\n");
    if (!grokResult.success) {
      console.log(`❌ GROK Error: ${grokResult.error}`);
    }
    if (!geminiResult.success) {
      console.log(`❌ GEMINI Error: ${geminiResult.error}`);
    }
  }
}

main().catch(console.error);
