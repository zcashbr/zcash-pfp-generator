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
import { ensureZcashBadge } from "./logoComposite";

// ========== AVATAR PROMPT BUILDER ==========

// ALL 30 pre-generated reference images (male characters)
// These serve as style references for AI generation to maintain visual consistency
const MALE_REFERENCE_IMAGES = [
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

// Official Zcash logo reference for the AI to copy exactly
const ZCASH_LOGO_REFERENCE = "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/GcBmNVrEXaTvojtu.png";

// The CORE style description that MUST remain constant across all generations.
// Enhanced logo description based on the official Zcash brand guidelines.
const BASE_STYLE_PROMPT = `Bold line art comic book illustration style portrait. The illustration uses ONLY black, golden yellow (#F4B728), and skin tone colors with strong black outlines. The background is SOLID BLACK (#050505) with a large GOLDEN YELLOW CIRCLE (halo/sun) centered behind the character's head. The character is shown from the chest up (bust portrait) wearing a dark black hoodie with golden yellow accent lines on the drawstrings and trim.

IMPORTANT - CHEST AREA: The hoodie chest area must be CLEAN and PLAIN - do NOT draw any badge, pin, circle, logo, symbol, letter, or emblem on the hoodie. The chest area should show only the plain dark hoodie fabric with the drawstrings. The official Zcash logo will be added digitally in post-processing. Keep the left chest area (viewer's right) completely clean and undecorated.

DO NOT place any logos, circles, or symbols anywhere on the clothing. DO NOT use 3D rendering, photorealism, or complex cyberpunk backgrounds. Keep the style flat, bold, and graphic like a comic book with minimal colors.`;

// Archetype descriptions - these ONLY affect the character's personality/vibe
const ARCHETYPE_DESCRIPTIONS: Record<string, string> = {
  cyberpunk:
    "The character has a cypherpunk hacker vibe with a slightly intense or focused expression",
  dev: "The character has a calm developer vibe, relaxed and pragmatic expression, intellectual look",
  activist:
    "The character has a bold activist energy, confident and determined expression, strong presence",
  node: "The character has a rugged hardware operator vibe, tough and experienced look, weathered features",
  maxi: "The character has a sharp corporate crypto vibe, clean-cut and confident, polished appearance",
};

// Hair descriptions - shared between genders
const HAIR_DESCRIPTIONS: Record<string, string> = {
  short: "short cropped hair",
  undercut: "stylish undercut hairstyle with shaved sides",
  long: "long flowing hair past the shoulders",
  bald: "completely bald or cleanly shaved head",
  dreadlocks: "thick dreadlocks hairstyle",
  mohawk: "tall mohawk with shaved sides",
  bob: "bob cut hairstyle at jaw length",
  // Female-specific hair styles
  pixie: "short pixie cut hairstyle",
  curly: "voluminous curly hair",
  braids: "long braided hairstyle",
  ponytail: "sleek ponytail pulled back",
  bangs: "straight hair with bangs/fringe across the forehead",
  wavy: "wavy shoulder-length hair",
};

const BEARD_DESCRIPTIONS: Record<string, string> = {
  none: "clean shaven face with no facial hair",
  stubble: "heavy stubble / 5 o'clock shadow on the jaw",
  beard: "full thick beard covering the jaw and chin",
  mustache: "prominent mustache with no beard",
};

// Female-specific: makeup descriptions
const MAKEUP_DESCRIPTIONS: Record<string, string> = {
  none: "natural look with no visible makeup",
  subtle: "subtle natural makeup with light foundation and soft lip color",
  bold: "bold makeup with defined eyeliner, strong brows, and red/dark lipstick",
  cyber: "futuristic cyber makeup with geometric eyeliner and metallic accents",
  smoky: "smoky eye makeup with dark eyeshadow and defined lashes",
};

// Female-specific: accessory descriptions
const ACCESSORY_DESCRIPTIONS: Record<string, string> = {
  none: "no additional accessories",
  earrings: "wearing small hoop earrings",
  studs: "wearing stud earrings",
  choker: "wearing a thin black choker necklace",
  piercings: "with a small nose piercing",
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

  for (const term of BLOCKED_CUSTOM_TERMS) {
    if (sanitized.includes(term.toLowerCase())) {
      sanitized = sanitized.replace(new RegExp(term, "gi"), "");
    }
  }

  const allowedPrefix =
    "IMPORTANT: The following customization ONLY affects the character's face, hair, expression, hoodie/clothing, or accessories. It does NOT change the background in any way. Keep the chest area clean and plain with no badges or logos: ";

  return allowedPrefix + customPrompt.trim();
}

const GENDER_DESCRIPTIONS: Record<string, string> = {
  male: "a male character / man",
  female: "a female character / woman with feminine features",
};

function buildAvatarPrompt(filters: {
  style: string;
  hair: string;
  beard: string;
  skinTone: string;
  glasses: boolean;
  gender: string;
  logo: string;
  makeup?: string;
  accessory?: string;
  customPrompt?: string;
  uniqueSeed: string;
}): string {
  const archetype =
    ARCHETYPE_DESCRIPTIONS[filters.style] ||
    ARCHETYPE_DESCRIPTIONS.cyberpunk;
  const hair = HAIR_DESCRIPTIONS[filters.hair] || "short cropped hair";
  const skin = SKIN_DESCRIPTIONS[filters.skinTone] || "medium skin tone";
  const glasses = filters.glasses
    ? "wearing rectangular dark-framed glasses"
    : "not wearing glasses";
  const gender = GENDER_DESCRIPTIONS[filters.gender] || GENDER_DESCRIPTIONS.male;

  // Build gender-specific physical description
  let physicalDetails: string;
  if (filters.gender === "female") {
    const makeup = MAKEUP_DESCRIPTIONS[filters.makeup || "none"] || "natural look";
    const accessory = ACCESSORY_DESCRIPTIONS[filters.accessory || "none"] || "no additional accessories";
    physicalDetails = `The person has ${hair}, ${skin}, ${glasses}, ${makeup}, ${accessory}. No facial hair.`;
  } else {
    const beard = BEARD_DESCRIPTIONS[filters.beard] || "clean shaven face";
    physicalDetails = `The person has ${hair}, ${beard}, ${skin}, ${glasses}.`;
  }

  let prompt = `${BASE_STYLE_PROMPT}

CHARACTER DETAILS: The character is ${gender}. ${archetype}. ${physicalDetails}

CRITICAL RULES - DO NOT VIOLATE:
1. The hoodie chest area MUST be completely clean and plain - NO badges, pins, circles, logos, or symbols of any kind on the clothing. The Zcash logo will be digitally composited in post-processing.
2. The background MUST be solid black with a golden yellow circle behind the head - NEVER add other elements.
3. The art style MUST be bold line art / comic book style with limited colors (black, golden yellow, skin tones) - NEVER use 3D, photorealism, neon, or complex backgrounds.
4. The character MUST wear a dark hoodie with golden yellow accents - NEVER change the base clothing style.
5. Match the EXACT same art style as the reference image provided.

Unique variation identifier: ${filters.uniqueSeed}`;

  if (filters.customPrompt && filters.customPrompt.trim()) {
    const sanitized = sanitizeCustomPrompt(filters.customPrompt);
    prompt += `\n\n${sanitized}`;
  }

  return prompt;
}

/**
 * Build an EDIT prompt that modifies an existing avatar.
 * The key difference: the existing avatar image is used as the reference,
 * and the prompt instructs the AI to make ONLY the requested changes
 * while keeping everything else identical.
 */
function buildEditPrompt(editDescription: string): string {
  const sanitized = sanitizeCustomPrompt(editDescription);

  return `Edit this existing avatar image. Make ONLY the following specific modification to the character, keeping EVERYTHING else exactly the same - same face, same pose, same expression, same background, same art style, same colors, same golden circle behind the head, same solid black background.

DO NOT regenerate or reimagine the character. Keep the EXACT same person, just apply this one change:

${sanitized}

CRITICAL: Preserve the character's identity completely. The result should look like the same person with only the requested modification applied. The clothing/hoodie CAN be modified if requested. Do NOT change the art style, background, or overall composition. Keep the chest area of the hoodie clean and plain - do NOT add any badges, pins, circles, or logos on the clothing. The Zcash logo will be added digitally in post-processing.`;
}

function generateAvatarHash(filters: {
  style: string;
  hair: string;
  beard: string;
  skinTone: string;
  glasses: boolean;
  gender: string;
  logo: string;
  makeup?: string;
  accessory?: string;
  customPrompt?: string;
}): string {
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
  gender: z.enum(["male", "female"]).default("male"),
  style: z.enum(["cyberpunk", "dev", "activist", "node", "maxi"]),
  hair: z.enum([
    "short",
    "undercut",
    "long",
    "bald",
    "dreadlocks",
    "mohawk",
    "bob",
    "pixie",
    "curly",
    "braids",
    "ponytail",
    "bangs",
    "wavy",
  ]),
  beard: z.enum(["none", "stubble", "beard", "mustache"]),
  skinTone: z.enum(["light", "medium", "dark", "pale"]),
  glasses: z.boolean(),
  logo: z.string().min(1),
  makeup: z.enum(["none", "subtle", "bold", "cyber", "smoky"]).optional(),
  accessory: z.enum(["none", "earrings", "studs", "choker", "piercings"]).optional(),
  customPrompt: z.string().optional(),
});

const editAvatarInput = z.object({
  sessionId: z.string().min(1),
  sourceAvatarUrl: z.string().url(),
  editDescription: z.string().min(1).max(500),
  username: z.string().optional().default(""),
  style: z.string().optional().default("cyberpunk"),
  logo: z.string().optional().default("Core"),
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
     * Generate a NEW unique avatar using AI image generation.
     * Uses pre-generated avatars as style reference + Zcash logo reference.
     */
    generate: publicProcedure
      .input(generateAvatarInput)
      .mutation(async ({ input }) => {
        const avatarHash = generateAvatarHash({
          style: input.style,
          hair: input.hair,
          beard: input.beard,
          skinTone: input.skinTone,
          glasses: input.glasses,
          gender: input.gender,
          logo: input.logo,
          makeup: input.makeup,
          accessory: input.accessory,
          customPrompt: input.customPrompt,
        });

        const prompt = buildAvatarPrompt({
          style: input.style,
          hair: input.hair,
          beard: input.beard,
          skinTone: input.skinTone,
          glasses: input.glasses,
          gender: input.gender,
          logo: input.logo,
          makeup: input.makeup,
          accessory: input.accessory,
          customPrompt: input.customPrompt,
          uniqueSeed: avatarHash.substring(0, 16),
        });

        // Always use a male reference image for style consistency + the Zcash logo reference
        const styleRef =
          MALE_REFERENCE_IMAGES[
            Math.floor(Math.random() * MALE_REFERENCE_IMAGES.length)
          ];

        const { url: imageUrl } = await generateImage({
          prompt,
          originalImages: [
            {
              url: styleRef,
              mimeType: "image/png",
            },
            {
              url: ZCASH_LOGO_REFERENCE,
              mimeType: "image/png",
            },
          ],
        });

        if (!imageUrl) {
          throw new Error("Image generation failed - no URL returned");
        }

        // Post-process: composite the official Zcash badge onto the avatar
        // This guarantees 100% correct logo regardless of AI output
        const finalImageUrl = await ensureZcashBadge(imageUrl);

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
          referenceUrl: styleRef,
          imageUrl: finalImageUrl,
          avatarHash,
        });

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
     * EDIT an existing avatar - applies modifications to the SAME avatar
     * without changing its identity. Uses the current avatar image as the
     * reference so the AI only makes the requested changes.
     */
    edit: publicProcedure
      .input(editAvatarInput)
      .mutation(async ({ input }) => {
        const editPrompt = buildEditPrompt(input.editDescription);

        // Use the user's CURRENT avatar as the reference image
        // This tells the AI to modify THIS specific image, not create a new one
        const { url: imageUrl } = await generateImage({
          prompt: editPrompt,
          originalImages: [
            {
              url: input.sourceAvatarUrl,
              mimeType: "image/png",
            },
          ],
        });

        if (!imageUrl) {
          throw new Error("Image editing failed - no URL returned");
        }

        // Post-process: composite the official Zcash badge onto the edited avatar
        const finalImageUrl = await ensureZcashBadge(imageUrl);

        const avatarHash = crypto
          .createHash("sha256")
          .update(
            JSON.stringify({
              sourceUrl: input.sourceAvatarUrl,
              edit: input.editDescription,
              timestamp: Date.now(),
              random: crypto.randomBytes(16).toString("hex"),
            })
          )
          .digest("hex");

        const saved = await saveAvatar({
          sessionId: input.sessionId,
          username: input.username || null,
          style: input.style || "cyberpunk",
          hair: "short",
          beard: "none",
          skinTone: "medium",
          glasses: 0,
          logo: input.logo || "Core",
          customPrompt: `[EDIT] ${input.editDescription}`,
          referenceUrl: input.sourceAvatarUrl,
          imageUrl: finalImageUrl,
          avatarHash,
        });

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
     * Get the generation count for a session
     */
    getSessionInfo: publicProcedure
      .input(z.object({ sessionId: z.string().min(1) }))
      .query(async ({ input }) => {
        const [generationCount, sessionAvatars, totalMinted] = await Promise.all([
          getSessionGenerationCount(input.sessionId),
          getSessionAvatars(input.sessionId),
          getTotalAvatarCount(),
        ]);

        return {
          generationCount,
          canUseCustomPrompt: generationCount >= 3,
          avatars: sessionAvatars,
          totalMinted,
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
