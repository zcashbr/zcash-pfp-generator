import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { generateImage } from "./_core/imageGeneration";
import {
  saveAvatar,
  getSessionGenerationCount,
  avatarHashExists,
  getGalleryAvatars,
  getSessionAvatars,
  getTotalAvatarCount,
} from "./db";
import crypto from "crypto";

// ========== AVATAR PROMPT BUILDER ==========

// ALL 30 pre-generated reference images organized by original tags
// These serve as style references for AI generation to maintain visual consistency
const ALL_REFERENCE_IMAGES = [
  "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/rLDLqsMdlSGPJKQX.png",
  "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/DVhFVguGsVkuryDg.png",
  "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/zdhDqFyAlexxZeiu.png",
  "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/OkHlAdBOMtIsXEcx.png",
  "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/HJqpNfhiihjyvkRt.png",
  "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/MXozBKVmukTJueBL.png",
  "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/ngfTSHuimpwpNJWm.png",
  "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/XKvSkfZLeULpDsyJ.png",
  "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/mfLMJlOGfFgoPHuU.png",
  "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/YEYEpdgpZCcPqOqg.png",
];

// The CORE style description that MUST remain constant across all generations.
// This describes the exact visual style of the 30 pre-generated avatars.
const BASE_STYLE_PROMPT = `Bold line art comic book illustration style portrait. The illustration uses ONLY black, golden yellow (#F4B728), and skin tone colors with strong black outlines. The background is SOLID BLACK (#050505) with a large GOLDEN YELLOW CIRCLE (halo/sun) centered behind the character's head. The character is shown from the chest up (bust portrait) wearing a dark black hoodie with golden yellow accent lines on the drawstrings and trim. The hoodie has a small circular Zcash logo badge on the chest area - this badge shows the official Zcash symbol (a stylized Z with a horizontal line through it: Ƶ) inside a small circle. DO NOT place any large logos in the background. DO NOT use any other logo style. DO NOT use 3D rendering, photorealism, or complex cyberpunk backgrounds. Keep the style flat, bold, and graphic like a comic book with minimal colors.`;

// Archetype descriptions - these ONLY affect the character's personality/vibe,
// NOT the overall composition or logo
const ARCHETYPE_DESCRIPTIONS: Record<string, string> = {
  cyberpunk:
    "The character has a cypherpunk hacker vibe with a slightly intense or focused expression",
  dev: "The character has a calm developer vibe, relaxed and pragmatic expression, intellectual look",
  activist:
    "The character has a bold activist energy, confident and determined expression, strong presence",
  node: "The character has a rugged hardware operator vibe, tough and experienced look, weathered features",
  maxi: "The character has a sharp corporate crypto vibe, clean-cut and confident, polished appearance",
};

const HAIR_DESCRIPTIONS: Record<string, string> = {
  short: "short cropped hair",
  undercut: "stylish undercut hairstyle with shaved sides",
  long: "long flowing hair past the shoulders",
  bald: "completely bald or cleanly shaved head",
  dreadlocks: "thick dreadlocks hairstyle",
  mohawk: "tall mohawk with shaved sides",
  bob: "bob cut hairstyle at jaw length",
};

const BEARD_DESCRIPTIONS: Record<string, string> = {
  none: "clean shaven face with no facial hair",
  stubble: "heavy stubble / 5 o'clock shadow on the jaw",
  beard: "full thick beard covering the jaw and chin",
  mustache: "prominent mustache with no beard",
};

const SKIN_DESCRIPTIONS: Record<string, string> = {
  light: "light/fair skin tone",
  medium: "medium/olive skin tone",
  dark: "dark/brown skin tone",
  pale: "very pale/porcelain skin tone",
};

// Blocked terms that should NEVER appear in custom prompts
const BLOCKED_CUSTOM_TERMS = [
  "logo",
  "zcash",
  "badge",
  "emblem",
  "symbol",
  "branding",
  "brand",
  "icon",
  "insignia",
  "patch",
  "background",
  "halo",
  "circle",
  "sun",
  "golden circle",
  "remove",
  "delete",
  "replace",
  "change logo",
  "different logo",
  "no logo",
  "without logo",
  "bitcoin",
  "ethereum",
  "btc",
  "eth",
  "solana",
  "cardano",
];

function sanitizeCustomPrompt(customPrompt: string): string {
  let sanitized = customPrompt.toLowerCase();

  // Check for blocked terms
  for (const term of BLOCKED_CUSTOM_TERMS) {
    if (sanitized.includes(term.toLowerCase())) {
      // Remove the blocked term and surrounding context
      sanitized = sanitized.replace(new RegExp(term, "gi"), "");
    }
  }

  // Only allow physiognomy-related customizations
  const allowedPrefix =
    "IMPORTANT: The following customization ONLY affects the character's face, hair, expression, or accessories. It does NOT change the background, logo, hoodie, or composition in any way: ";

  return allowedPrefix + customPrompt.trim();
}

function buildAvatarPrompt(filters: {
  style: string;
  hair: string;
  beard: string;
  skinTone: string;
  glasses: boolean;
  logo: string;
  customPrompt?: string;
  uniqueSeed: string;
}): string {
  const archetype =
    ARCHETYPE_DESCRIPTIONS[filters.style] ||
    ARCHETYPE_DESCRIPTIONS.cyberpunk;
  const hair = HAIR_DESCRIPTIONS[filters.hair] || "short cropped hair";
  const beard = BEARD_DESCRIPTIONS[filters.beard] || "clean shaven face";
  const skin = SKIN_DESCRIPTIONS[filters.skinTone] || "medium skin tone";
  const glasses = filters.glasses
    ? "wearing rectangular dark-framed glasses"
    : "not wearing glasses";

  // Build the prompt with the IMMUTABLE base style first
  let prompt = `${BASE_STYLE_PROMPT}

CHARACTER DETAILS: ${archetype}. The person has ${hair}, ${beard}, ${skin}, ${glasses}. 

CRITICAL RULES - DO NOT VIOLATE:
1. The Zcash logo on the hoodie MUST be a small circular badge with the Ƶ symbol - NEVER change this.
2. The background MUST be solid black with a golden yellow circle behind the head - NEVER add other elements.
3. The art style MUST be bold line art / comic book style with limited colors (black, golden yellow, skin tones) - NEVER use 3D, photorealism, neon, or complex backgrounds.
4. The character MUST wear a dark hoodie with golden yellow accents - NEVER change the clothing style.
5. Match the EXACT same art style as the reference image provided.

Unique variation identifier: ${filters.uniqueSeed}`;

  if (filters.customPrompt && filters.customPrompt.trim()) {
    const sanitized = sanitizeCustomPrompt(filters.customPrompt);
    prompt += `\n\n${sanitized}`;
  }

  return prompt;
}

function generateAvatarHash(filters: {
  style: string;
  hair: string;
  beard: string;
  skinTone: string;
  glasses: boolean;
  logo: string;
  customPrompt?: string;
}): string {
  // Add timestamp and random component to ensure uniqueness
  const data = JSON.stringify({
    ...filters,
    timestamp: Date.now(),
    random: crypto.randomBytes(16).toString("hex"),
  });
  return crypto.createHash("sha256").update(data).digest("hex");
}

// ========== INPUT SCHEMAS ==========

const generateAvatarInput = z.object({
  sessionId: z.string().min(1),
  username: z.string().optional().default(""),
  style: z.enum(["cyberpunk", "dev", "activist", "node", "maxi"]),
  hair: z.enum([
    "short",
    "undercut",
    "long",
    "bald",
    "dreadlocks",
    "mohawk",
    "bob",
  ]),
  beard: z.enum(["none", "stubble", "beard", "mustache"]),
  skinTone: z.enum(["light", "medium", "dark", "pale"]),
  glasses: z.boolean(),
  logo: z.string().min(1),
  customPrompt: z.string().optional(),
});

// ========== ROUTER ==========

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  avatar: router({
    /**
     * Generate a new unique avatar using AI image generation.
     * The generated avatar ALWAYS follows the exact visual style of the 30 pre-generated
     * avatars: bold line art, black background, golden halo, dark hoodie with Zcash badge.
     */
    generate: publicProcedure
      .input(generateAvatarInput)
      .mutation(async ({ input }) => {
        // Generate unique hash for this avatar
        const avatarHash = generateAvatarHash({
          style: input.style,
          hair: input.hair,
          beard: input.beard,
          skinTone: input.skinTone,
          glasses: input.glasses,
          logo: input.logo,
          customPrompt: input.customPrompt,
        });

        // Build the AI prompt with strict style enforcement
        const prompt = buildAvatarPrompt({
          style: input.style,
          hair: input.hair,
          beard: input.beard,
          skinTone: input.skinTone,
          glasses: input.glasses,
          logo: input.logo,
          customPrompt: input.customPrompt,
          uniqueSeed: avatarHash.substring(0, 16),
        });

        // Pick a random reference image from the full set of 10 originals
        // This ensures the AI has a strong visual reference for the correct style
        const referenceUrl =
          ALL_REFERENCE_IMAGES[
            Math.floor(Math.random() * ALL_REFERENCE_IMAGES.length)
          ];

        // Generate the image using AI with the reference image for style consistency
        const { url: imageUrl } = await generateImage({
          prompt,
          originalImages: [
            {
              url: referenceUrl,
              mimeType: "image/png",
            },
          ],
        });

        if (!imageUrl) {
          throw new Error("Image generation failed - no URL returned");
        }

        // Save to database
        const saved = await saveAvatar({
          sessionId: input.sessionId,
          username: input.username || null,
          style: input.style,
          hair: input.hair,
          beard: input.beard,
          skinTone: input.skinTone,
          glasses: input.glasses ? 1 : 0,
          logo: input.logo,
          customPrompt: input.customPrompt || null,
          referenceUrl,
          imageUrl,
          avatarHash,
        });

        // Get updated generation count for this session
        const generationCount = await getSessionGenerationCount(
          input.sessionId
        );

        return {
          avatar: saved,
          generationCount,
          canUseCustomPrompt: generationCount >= 3,
        };
      }),

    /**
     * Get the generation count for a session (to determine if custom prompt is available)
     */
    getSessionInfo: publicProcedure
      .input(z.object({ sessionId: z.string().min(1) }))
      .query(async ({ input }) => {
        const generationCount = await getSessionGenerationCount(
          input.sessionId
        );
        const sessionAvatars = await getSessionAvatars(input.sessionId);

        return {
          generationCount,
          canUseCustomPrompt: generationCount >= 3,
          avatars: sessionAvatars,
        };
      }),

    /**
     * Get the public gallery of all generated avatars
     */
    gallery: publicProcedure
      .input(
        z.object({
          limit: z.number().min(1).max(100).optional().default(50),
          offset: z.number().min(0).optional().default(0),
        })
      )
      .query(async ({ input }) => {
        const [avatarList, totalCount] = await Promise.all([
          getGalleryAvatars(input.limit, input.offset),
          getTotalAvatarCount(),
        ]);

        return {
          avatars: avatarList,
          total: totalCount,
          hasMore: input.offset + input.limit < totalCount,
        };
      }),
  }),
});

export type AppRouter = typeof appRouter;
