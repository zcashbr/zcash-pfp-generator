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

// Reference images for style guidance (CDN URLs of pre-generated avatars)
const STYLE_REFERENCES: Record<string, string[]> = {
  cyberpunk: [
    "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/rLDLqsMdlSGPJKQX.png",
    "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/DVhFVguGsVkuryDg.png",
    "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/ngfTSHuimpwpNJWm.png",
  ],
  dev: [
    "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/zdhDqFyAlexxZeiu.png",
    "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/YEYEpdgpZCcPqOqg.png",
  ],
  activist: [
    "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/OkHlAdBOMtIsXEcx.png",
    "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/XKvSkfZLeULpDsyJ.png",
  ],
  node: [
    "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/HJqpNfhiihjyvkRt.png",
    "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/mfLMJlOGfFgoPHuU.png",
  ],
  maxi: [
    "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/MXozBKVmukTJueBL.png",
  ],
};

const ARCHETYPE_DESCRIPTIONS: Record<string, string> = {
  cyberpunk: "cyberpunk hacker aesthetic, neon accents, tech-wear clothing, futuristic visor or augmented reality glasses, dark urban background with circuit patterns",
  dev: "minimalist developer style, hoodie or casual tech clothing, pragmatic look, clean workspace background, subtle code elements",
  activist: "bold activist aesthetic, street-art inspired, expressive clothing with protest elements, urban graffiti background, strong confident pose",
  node: "industrial hardware operator, rugged tech clothing, server room or mining rig background, utilitarian accessories, gritty texture",
  maxi: "clean corporate crypto style, sharp professional attire, polished look, modern office or conference background, confident executive pose",
};

const HAIR_DESCRIPTIONS: Record<string, string> = {
  short: "short cropped hair",
  undercut: "stylish undercut hairstyle",
  long: "long flowing hair",
  bald: "bald or cleanly shaved head",
  dreadlocks: "dreadlocks hairstyle",
  mohawk: "cyberpunk mohawk with shaved sides",
  bob: "bob cut hairstyle",
};

const BEARD_DESCRIPTIONS: Record<string, string> = {
  none: "clean shaven face",
  stubble: "heavy stubble facial hair",
  beard: "full thick beard",
  mustache: "prominent mustache",
};

const SKIN_DESCRIPTIONS: Record<string, string> = {
  light: "light skin tone",
  medium: "medium skin tone",
  dark: "dark skin tone",
  pale: "pale skin tone",
};

const AFFILIATION_DESCRIPTIONS: Record<string, string> = {
  Core: "wearing a subtle Zcash Core team badge or patch",
  Foundation: "wearing Zcash Foundation branded elements",
  "Shielded Labs": "with Shielded Labs insignia on clothing",
  Zashi: "with Zashi wallet branding elements",
  ZecHub: "wearing ZecHub community gear",
  Brasil: "with Zcash Brasil community elements and Brazilian flag colors",
  Free2z: "with Free2z platform branding elements",
};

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
  const archetype = ARCHETYPE_DESCRIPTIONS[filters.style] || ARCHETYPE_DESCRIPTIONS.cyberpunk;
  const hair = HAIR_DESCRIPTIONS[filters.hair] || "short cropped hair";
  const beard = BEARD_DESCRIPTIONS[filters.beard] || "clean shaven face";
  const skin = SKIN_DESCRIPTIONS[filters.skinTone] || "medium skin tone";
  const glasses = filters.glasses ? "wearing stylish glasses or cyber visor" : "no glasses";
  const affiliation = AFFILIATION_DESCRIPTIONS[filters.logo] || "";

  let prompt = `High-quality digital illustration portrait of a person for a profile picture. ${archetype}. The person has ${hair}, ${beard}, ${skin}, ${glasses}. ${affiliation}. The image features a prominent Zcash (Z) logo in golden yellow (#F4B728) integrated into the composition. Style: detailed digital art illustration with realistic human proportions, cyberpunk color palette with golden yellow (#F4B728) and deep black (#050505) accents. Square 1:1 aspect ratio, centered composition, professional quality avatar suitable for social media profile picture. Unique variation seed: ${filters.uniqueSeed}.`;

  if (filters.customPrompt) {
    prompt += ` Additional customization: ${filters.customPrompt}.`;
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
  hair: z.enum(["short", "undercut", "long", "bald", "dreadlocks", "mohawk", "bob"]),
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
    me: publicProcedure.query(opts => opts.ctx.user),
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
     * Generate a new unique avatar using AI image generation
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

        // Build the AI prompt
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

        // Pick a random reference image for the style
        const refs = STYLE_REFERENCES[input.style] || STYLE_REFERENCES.cyberpunk;
        const referenceUrl = refs[Math.floor(Math.random() * refs.length)];

        // Generate the image using AI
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
        const generationCount = await getSessionGenerationCount(input.sessionId);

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
        const generationCount = await getSessionGenerationCount(input.sessionId);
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
