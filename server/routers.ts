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
  deleteAvatarById,
  updateAvatarWithHistory,
  undoAvatarEdit,
} from "./db";
import crypto from "crypto";
import { compositeZcashBadge, getAvailableBrandmarks } from "./logoComposite";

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

// The CORE style description that MUST remain constant across all generations.
// The t-shirt is PLAIN BLACK with NO logos, badges, or symbols - the user will add their preferred logo later.
// ARCHETYPE-SPECIFIC BACKGROUNDS: Each archetype has its own characteristic background style (cyberpunk, dev, activist, node, maxi, zebra, zepe).
// Archetype-specific background descriptions
const ARCHETYPE_BACKGROUNDS: Record<string, string> = {
  cyberpunk: "The background is a DARK CYBERPUNK SCENE with neon purple and blue glowing circuit patterns, digital rain effects, and holographic elements. A glowing circular halo or tech ring behind the head in electric blue/purple tones.",
  dev: "The background is a MINIMALIST DARK WORKSPACE with subtle code editor glow (dark gray/blue tones), floating code snippets or terminal windows in soft green monospace font. A subtle circular glow behind the head in muted teal/gray.",
  activist: "The background is a BOLD STREET ART SCENE with graffiti-style patterns, protest posters, and urban textures in vibrant colors (red, orange, yellow). A spray-painted circular halo behind the head in bright yellow/orange.",
  node: "The background is an INDUSTRIAL TECH ENVIRONMENT with server racks, cables, circuit boards, and hardware components in metallic gray and dark blue tones. A mechanical circular frame or tech ring behind the head in steel blue/gray.",
  maxi: "The background is a CLEAN CORPORATE CRYPTO SCENE with geometric patterns, blockchain network nodes, and professional gradients in gold and dark blue. A polished golden circular halo behind the head.",
  zebra: "The background is SOLID BLACK (#050505) with a large GOLDEN YELLOW (#F4B728) circle (halo/sun) centered behind the character's head, taking up about 50-60% of the image width. Simple and clean.",
  zepe: "The background is SOLID BLACK (#050505) with a large GOLDEN YELLOW (#F4B728) circle (halo/sun) centered behind the character's head, taking up about 50-60% of the image width. This is the official ZEPE mascot standard background.",
};

const BASE_STYLE_PROMPT = `Bold line art comic book illustration style portrait. FIXED COMPOSITION LAYOUT that MUST be followed exactly:

1. BACKGROUND: {{ARCHETYPE_BACKGROUND}}

2. BACKGROUND COLOR FILL: Ensure the ENTIRE canvas is filled - no white corners, no empty spaces, no default white background showing through.

3. CHARACTER: TIGHT CLOSE-UP bust portrait showing the COMPLETE character from head to mid-chest. The character must be LARGE in the frame — head nearly touching the top of the image, shoulders extending to both sides. The character's face should be the dominant element. The chest/torso extends below the yellow circle into the black background area. The bottom of the image should cut off at mid-chest level. CRITICAL: Show the ENTIRE head, BOTH shoulders, and upper chest - DO NOT crop the character in half. DO NOT cut off the sides. DO NOT zoom out. DO NOT show the character small or far away.

4. CLOTHING: The character wears a PLAIN SOLID BLACK crew-neck T-SHIRT (not a hoodie). The t-shirt blends into the black background. The t-shirt neckline should be clearly visible.

FRAMING IS CRITICAL: The character must fill at least 70-80% of the image. The head should be large and prominent. This is a TIGHT CLOSE-UP portrait, NOT a medium shot or full body shot. Think of it like a profile picture crop — face and upper chest only, filling the entire frame. NEVER crop the character in half - always show the complete bust portrait.

The illustration uses ONLY black, golden yellow (#F4B728), and skin tone colors with strong black outlines.

IMPORTANT: The t-shirt must be COMPLETELY PLAIN with NO logos, NO badges, NO symbols, NO patches, NO emblems, NO text, NO circles, NO icons anywhere on the clothing. The t-shirt is a clean, solid black garment. Do NOT add any decorative elements to the t-shirt.

DO NOT use 3D rendering, photorealism, or complex cyberpunk backgrounds. Keep the style flat, bold, and graphic like a comic book with minimal colors. The composition must ALWAYS be: solid black background filling the entire image, golden yellow circle behind the head, character in plain black t-shirt filling the frame in a tight close-up.

ABSOLUTE PROHIBITIONS (NEVER include ANY of these): white background, gray background, light background, gradient background, any background color other than pure black, cropped character, half character, cut off sides, zoomed out, small character, distant shot, medium shot, full body, 3D render, photorealistic, neon lights, complex background, multiple colors, hoodie, jacket. THE BACKGROUND MUST BE 100% SOLID BLACK (#050505) WITH NO EXCEPTIONS.`;

// Archetype descriptions - these ONLY affect the character's personality/vibe
const ARCHETYPE_DESCRIPTIONS: Record<string, string> = {
  cyberpunk:
    "The character has a cypherpunk hacker vibe with a slightly intense or focused expression",
  dev: "The character has a calm developer vibe, relaxed and pragmatic expression, intellectual look",
  activist:
    "The character has a bold activist energy, confident and determined expression, strong presence",
  node: "The character has a rugged hardware operator vibe, tough and experienced look, weathered features",
  maxi: "The character has a sharp corporate crypto vibe, clean-cut and confident, polished appearance",
  zebra: "The character is an anthropomorphic zebra with black and white stripes, expressive cartoon eyes, and a friendly personality",
  zepe: "The character is ZEPE, the official Zcash mascot. CRITICAL: You MUST recreate the EXACT character from the reference image with ZERO variation. This is a specific mascot character, NOT a random zebra. Copy the reference image's facial features EXACTLY: the specific stripe pattern on the face, the exact eye shape and size, the precise mouth/snout shape, the ear position and style. DO NOT create a new zebra character. DO NOT vary the stripes. DO NOT change the facial features. DO NOT interpret creatively. This is like drawing Mickey Mouse - there is only ONE correct appearance. Match the reference image with 100% accuracy.",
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
    "IMPORTANT: The following customization ONLY affects the character's face, hair, expression, or accessories. It does NOT change the background, the black t-shirt, or the yellow circle in any way. Keep the t-shirt plain with no logos: ";

  return allowedPrefix + customPrompt.trim();
}

const GENDER_DESCRIPTIONS: Record<string, string> = {
  male: "a male character / man",
  female: "a female character / woman with feminine features",
};

// Face direction descriptions for the prompt - VERY EXPLICIT to override reference image pose
const FACE_DIRECTION_DESCRIPTIONS: Record<string, string> = {
  left: "MANDATORY FACE DIRECTION — LEFT PROFILE: The character MUST face to the LEFT side of the image. The head and body are rotated so the viewer sees the RIGHT side of the character's face (3/4 profile view facing left). The nose points to the LEFT edge of the image. The character's LEFT ear may be partially hidden. DO NOT draw the character facing forward or right — the character MUST look to the LEFT.",
  center: "FACE DIRECTION — FRONTAL: The character faces FORWARD, looking directly at the viewer. Straight-on symmetrical frontal view.",
  right: "MANDATORY FACE DIRECTION — RIGHT PROFILE: The character MUST face to the RIGHT side of the image. The head and body are rotated so the viewer sees the LEFT side of the character's face (3/4 profile view facing right). The nose points to the RIGHT edge of the image. The character's RIGHT ear may be partially hidden. DO NOT draw the character facing forward or left — the character MUST look to the RIGHT.",
};

// T-shirt color descriptions for the prompt
const SHIRT_COLOR_DESCRIPTIONS: Record<string, { name: string; hex: string; promptDesc: string }> = {
  black:     { name: "Black",      hex: "#050505", promptDesc: "SOLID BLACK" },
  white:     { name: "White",      hex: "#FFFFFF", promptDesc: "SOLID WHITE" },
  darkgray:  { name: "Dark Gray",  hex: "#333333", promptDesc: "DARK CHARCOAL GRAY" },
  navy:      { name: "Navy",       hex: "#1B2A4A", promptDesc: "DARK NAVY BLUE" },
  zcash:     { name: "Zcash Gold", hex: "#F4B728", promptDesc: "GOLDEN YELLOW (Zcash brand color #F4B728)" },
  green:     { name: "Green",      hex: "#22C55E", promptDesc: "VIBRANT GREEN" },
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
  shirtColor?: string;
  faceDirection?: string;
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
  const faceDirection = FACE_DIRECTION_DESCRIPTIONS[filters.faceDirection || "center"] || FACE_DIRECTION_DESCRIPTIONS.center;

  // For zebra/zepe archetypes, skip human physical details
  let physicalDetails: string;
  if (filters.style === "zebra" || filters.style === "zepe") {
    // Zebra characters don't have human hair, skin tone, or facial hair
    // The archetype description already covers their appearance
    physicalDetails = "";
  } else if (filters.gender === "female") {
    const makeup = MAKEUP_DESCRIPTIONS[filters.makeup || "none"] || "natural look";
    const accessory = ACCESSORY_DESCRIPTIONS[filters.accessory || "none"] || "no additional accessories";
    physicalDetails = `The person has ${hair}, ${skin}, ${glasses}, ${makeup}, ${accessory}. No facial hair.`;
  } else {
    const beard = BEARD_DESCRIPTIONS[filters.beard] || "clean shaven face";
    physicalDetails = `The person has ${hair}, ${beard}, ${skin}, ${glasses}.`;
  }

  // Get shirt color info
  const shirtInfo = SHIRT_COLOR_DESCRIPTIONS[filters.shirtColor || "black"] || SHIRT_COLOR_DESCRIPTIONS.black;
  const shirtColorPrompt = shirtInfo.promptDesc;
  const shirtBlendNote = filters.shirtColor === "black" || !filters.shirtColor
    ? "The t-shirt blends into the black background."
    : `The ${shirtInfo.name.toLowerCase()} t-shirt should be clearly visible against the black background.`;

  // Put face direction FIRST and LOUDLY so it overrides the reference image pose
  const faceDirectionPriority = filters.faceDirection && filters.faceDirection !== "center"
    ? `\n\n⚠️ HIGHEST PRIORITY INSTRUCTION — OVERRIDE REFERENCE IMAGE POSE:\n${faceDirection}\nThe reference image is ONLY for art style and color palette. IGNORE the reference image's face direction/pose. The character in YOUR output MUST face ${filters.faceDirection.toUpperCase()} as described above.\n`
    : `\nFACE DIRECTION: ${faceDirection}\n`;

  // Build character description based on archetype
  let characterDescription: string;
  if (filters.style === "zepe") {
    // ZEPE is a specific mascot character that MUST match the reference image exactly
    characterDescription = `CHARACTER DETAILS: ${archetype}.

🚨 ZEPE MASCOT ENFORCEMENT 🚨
The reference image shows the ONE AND ONLY correct appearance of ZEPE. This is NOT a creative interpretation task. You are copying an existing character design with ZERO artistic freedom. Every stripe, every facial feature, every detail MUST be identical to the reference image. Think of this like tracing - your output should be indistinguishable from the reference except for the t-shirt color and face direction. DO NOT create variations. DO NOT add your own style. DO NOT make it "your version" of ZEPE. There is only ONE ZEPE and it looks EXACTLY like the reference image.`;
  } else if (filters.style === "zebra") {
    // For zebra characters, don't mention gender or human physical details
    characterDescription = `CHARACTER DETAILS: ${archetype}.`;
  } else {
    characterDescription = `CHARACTER DETAILS: The character is ${gender}. ${archetype}. ${physicalDetails}`;
  }

  // Get archetype-specific background
  const archetypeBackground = ARCHETYPE_BACKGROUNDS[filters.style] || ARCHETYPE_BACKGROUNDS.cyberpunk;
  const promptWithBackground = BASE_STYLE_PROMPT.replace('{{ARCHETYPE_BACKGROUND}}', archetypeBackground);

  let prompt = `${promptWithBackground}${faceDirectionPriority}
${characterDescription}

T-SHIRT COLOR: The character wears a ${shirtColorPrompt} crew-neck t-shirt. ${shirtBlendNote}

CRITICAL RULES - DO NOT VIOLATE:
1. The t-shirt MUST be COMPLETELY PLAIN - NO logos, NO badges, NO symbols, NO patches, NO circles, NO text on the clothing. Just a clean solid ${shirtInfo.name.toLowerCase()} crew-neck t-shirt.
2. The background MUST match the archetype-specific style described above. Fill the ENTIRE canvas - no white corners or empty spaces.
3. The art style MUST be bold line art / comic book style - NEVER use 3D rendering or photorealism.
4. The character MUST wear a plain solid ${shirtInfo.name.toLowerCase()} crew-neck t-shirt - NOT a hoodie, NOT a jacket.
5. Match the EXACT same art style and FIXED COMPOSITION as the reference image: archetype-specific background, character in t-shirt from chest up.
6. The character framing and composition must be consistent for both male and female characters.
7. FRAMING: The character MUST be shown in a TIGHT CLOSE-UP. The character must be LARGE, filling 70-80% of the image. Head near the top, shoulders wide. Do NOT zoom out or make the character small. Match the exact same zoom level and framing as the reference image.
8. BACKGROUND ENFORCEMENT: The background MUST follow the archetype-specific description. Fill the ENTIRE canvas with the appropriate background elements. NO white corners, NO empty spaces, NO default white background showing through.
9. FACE DIRECTION: The character's face MUST point in the direction specified above. The reference image is ONLY for art style — IGNORE the reference image's face pose/direction entirely.${filters.style === "zepe" ? "\n10. ZEPE CHARACTER CONSISTENCY: This is the ZEPE mascot character. The reference image defines the ONLY correct appearance. Copy it EXACTLY with ZERO variation in facial features, stripe patterns, or character design. This is NOT open to interpretation." : ""}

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

  return `You are editing an existing avatar illustration. Your task is to apply ONLY the specific modification described below while preserving everything else EXACTLY as it appears in the reference image.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
MODIFICATION TO APPLY:
${sanitized}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

CRITICAL PRESERVATION RULES (ABSOLUTE REQUIREMENTS):

1. IDENTITY PRESERVATION:
   • Keep the EXACT same face structure, facial features, skin tone, and overall person
   • This must remain the same individual - do not regenerate from scratch
   • Preserve eye shape, nose shape, face shape, and all features NOT mentioned in the modification

2. COMPOSITION PRESERVATION:
   • BACKGROUND: Keep the EXACT same background style and elements as the reference image (whether it's cyberpunk neon, street art, industrial tech, corporate crypto, or simple black with yellow circle)
   • Character framing: From chest up, filling 70-80% of the image
   • Same head position, body angle, and camera distance as reference

3. COMPANION/ANIMAL PRESERVATION:
   • If the reference image has an animal companion (zebra, cat, dog, etc.), keep it EXACTLY as shown
   • Preserve the companion's position, size, species, and visual style
   • Do NOT remove, change, or regenerate the companion unless explicitly requested

4. ART STYLE PRESERVATION:
   • Bold line art comic book illustration style
   • Same color palette, line weight, and shading technique
   • Consistent visual quality and rendering style

5. CLOTHING PRESERVATION:
   • Keep the plain crew-neck t-shirt with the same color as original
   • NO logos or badges on the t-shirt (logos are applied separately)
   • Preserve any text printed on the shirt (e.g., "PRIVACY IS NORMAL")

6. ACCESSORIES & DETAILS PRESERVATION:
   • Keep all accessories NOT mentioned in the modification (glasses, jewelry, hats, etc.)
   • Preserve facial hair style unless specifically requested to change
   • Maintain hairstyle unless specifically requested to change

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
EXECUTION GUIDELINES (SURGICAL PRECISION):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

→ HAIR MODIFICATION:
  • Change ONLY the hairstyle/length/color/texture
  • Keep face, expression, accessories, clothing, companion, background identical

→ FACIAL FEATURE MODIFICATION:
  • Adjust ONLY the specific feature mentioned (eyes, nose, ears, etc.)
  • Keep all other facial features, expression, hair, accessories identical

→ EXPRESSION MODIFICATION:
  • Adjust ONLY the mouth, eyebrows, and expression-related muscles
  • Keep facial features, hair, accessories, clothing, companion identical
  • Preserve the character's identity and face structure

→ ACCESSORY MODIFICATION:
  • Add or remove ONLY the specified accessory (glasses, earrings, hat, etc.)
  • Keep face, hair, expression, clothing, companion identical

→ FACIAL HAIR MODIFICATION:
  • Change ONLY the beard/mustache style
  • Keep face, hair, expression, accessories, clothing, companion identical

→ VAGUE REQUESTS:
  • Interpret in the most straightforward way that preserves character identity
  • When in doubt, make minimal changes and preserve maximum detail

→ ZCASH LOGO/SYMBOL REQUESTS:
  • If the modification mentions "Zcash logo", "Zcash symbol", "Z symbol", or "Zcash icon"
  • The Zcash logo is SPECIFICALLY: A bold yellow/gold letter "Z" inside a yellow/gold circle
  • The "Z" is stylized, angular, and geometric - NOT a generic letter Z
  • The official Zcash logo colors are: Golden yellow (#F4B728) for both the Z and circle
  • Common placements: on hats/caps, as patches on clothing, on accessories
  • NEVER use generic "Z" letters, Bitcoin symbols, Ethereum symbols, or made-up crypto logos
  • NEVER use blue, green, or other colors - Zcash is ALWAYS golden yellow
  • If unsure, refer to the Zcash branding: bold yellow Z in yellow circle, clean and simple

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ABSOLUTE PROHIBITIONS:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

✗ DO NOT regenerate the character from scratch
✗ DO NOT change the background style or elements (preserve the archetype-specific background from the reference)
✗ DO NOT alter the art style or rendering technique
✗ DO NOT add logos to the t-shirt
✗ DO NOT remove or change companion animals unless explicitly requested
✗ DO NOT modify elements not mentioned in the modification request
✗ DO NOT change the framing, zoom level, or composition
✗ DO NOT alter the character's core identity or face structure
✗ DO NOT use incorrect crypto logos - if Zcash is mentioned, use ONLY the yellow Z in yellow circle
✗ DO NOT use Bitcoin, Ethereum, or other cryptocurrency symbols when Zcash is requested

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

FINAL INSTRUCTION: Study the reference image carefully. Apply ONLY the requested modification with surgical precision. Preserve EVERYTHING else exactly as shown, including all visual elements, companions, accessories, and details not mentioned in the modification request. The goal is a targeted edit, not a regeneration.`;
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
  faceDirection?: string;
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
  style: z.enum(["cyberpunk", "dev", "activist", "node", "maxi", "zebra", "zepe"]),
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
  shirtColor: z.enum(["black", "white", "darkgray", "navy", "zcash", "green"]).optional().default("black"),
  faceDirection: z.enum(["left", "center", "right"]).optional().default("center"),
  customPrompt: z.string().optional(),
});

const editAvatarInput = z.object({
  sessionId: z.string().min(1),
  sourceAvatarUrl: z.string().url(),
  sourceAvatarId: z.number().int().optional(),
  editDescription: z.string().min(1).max(500),
  username: z.string().optional().default(""),
  style: z.string().optional().default("cyberpunk"),
  logo: z.string().optional().default("Core"),
  backgroundArchetype: z.enum(["cyberpunk", "dev", "activist", "node", "maxi"]).optional(),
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
          faceDirection: input.faceDirection,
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
          shirtColor: input.shirtColor,
          faceDirection: input.faceDirection,
          uniqueSeed: avatarHash.substring(0, 16),
        });

        // Use ZEPE reference image for zepe archetype, otherwise use male reference for style consistency
        const ZEPE_REFERENCE_IMAGE = "https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/QVCAIQaXNbzTbtLp.jpg";
        
        let styleRef: string;
        if (input.style === "zepe") {
          // For ZEPE: flip the reference image horizontally when left/right face direction is selected
          // This ensures ZEPE maintains the same appearance, just mirrored, instead of AI redrawing
          if (input.faceDirection === "left" || input.faceDirection === "right") {
            const { flipImageHorizontally } = await import("./imageFlip");
            styleRef = await flipImageHorizontally(ZEPE_REFERENCE_IMAGE);
          } else {
            styleRef = ZEPE_REFERENCE_IMAGE;
          }
        } else {
          styleRef = MALE_REFERENCE_IMAGES[
            Math.floor(Math.random() * MALE_REFERENCE_IMAGES.length)
          ];
        }

        // Generate using Manus API
        console.log("[Generation] Generating with Manus API...");
        const result = await generateImage({
          prompt,
          originalImages: [
            {
              url: styleRef,
              mimeType: "image/png",
            },
          ],
        });
        const imageUrl = result.url;
        console.log("[Generation] ✅ Manus API succeeded");

        if (!imageUrl) {
          throw new Error("Image generation failed - no URL returned");
        }

        // No logo composite during generation - the user will choose their logo later
        const saved = await saveAvatar({
          sessionId: input.sessionId,
          username: input.username || null,
          style: input.style,
          hair: input.hair,
          beard: input.beard,
          skinTone: input.skinTone,
          glasses: input.glasses ? 1 : 0,
          faceDirection: input.faceDirection || "center",
          logo: input.logo,
          customPrompt: input.customPrompt || null,
          referenceUrl: styleRef,
          imageUrl: imageUrl,
          avatarHash,
        });

        const generationCount = await getSessionGenerationCount(
          input.sessionId
        );

        return {
          avatar: saved,
          generationCount,
          canUseCustomPrompt: generationCount >= 1,
        };
      }),

    /**
     * EDIT an existing avatar - updates the SAME avatar record with new image
     * and stores previous version in history for undo functionality.
     */
    edit: publicProcedure
      .input(editAvatarInput)
      .mutation(async ({ input }) => {
        if (!input.sourceAvatarId) {
          throw new Error("Avatar ID is required for editing");
        }

        // Build edit prompt with optional background change
        let editPrompt: string;
        if (input.backgroundArchetype) {
          // User wants to change the background archetype
          const backgroundDesc = ARCHETYPE_BACKGROUNDS[input.backgroundArchetype];
          const backgroundChangeInstruction = `CRITICAL BACKGROUND CHANGE REQUEST:

You MUST change the background to match this new style:
${backgroundDesc}

Preserve the character EXACTLY as shown in the reference image - same face, same features, same clothing, same pose. ONLY change the background elements and colors to match the new archetype style described above.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Additional modifications (if any):
${input.editDescription}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

REMEMBER: The character must remain IDENTICAL. Only the background changes to the new ${input.backgroundArchetype} style.`;
          editPrompt = buildEditPrompt(backgroundChangeInstruction);
        } else {
          // Normal edit without background change
          editPrompt = buildEditPrompt(input.editDescription);
        }

        // Edit using Manus API
        console.log("[Edit] Editing with Manus API...");
        const result = await generateImage({
          prompt: editPrompt,
          originalImages: [
            {
              url: input.sourceAvatarUrl,
              mimeType: "image/png",
            },
          ],
        });
        const newImageUrl = result.url;
        console.log("[Edit] ✅ Manus API succeeded");

        if (!newImageUrl) {
          throw new Error("Image editing failed - no URL returned");
        }

        // Update avatar with new image and save old one to history
        const updated = await updateAvatarWithHistory(
          input.sourceAvatarId,
          newImageUrl
        );

        const generationCount = await getSessionGenerationCount(
          input.sessionId
        );

        return {
          avatar: updated,
          generationCount,
          canUseCustomPrompt: generationCount >= 1,
        };
      }),

    /**
     * Apply a Zcash brandmark logo to an avatar image.
     * The user picks which color variant and the server composites it.
     */
    applyLogo: publicProcedure
      .input(z.object({
        avatarUrl: z.string().url(),
        logoId: z.string().min(1),
        sessionId: z.string().min(1),
        faceDirection: z.enum(["left", "center", "right"]).optional(),
        offsetX: z.number().min(-50).max(50).optional(),
        offsetY: z.number().min(-50).max(50).optional(),
        scale: z.number().min(50).max(200).optional(),
      }))
      .mutation(async ({ input }) => {
        const resultUrl = await compositeZcashBadge(
          input.avatarUrl,
          input.logoId,
          input.faceDirection || "center",
          input.offsetX || 0,
          input.offsetY || 0,
          input.scale || 100
        );
        return { url: resultUrl };
      }),

    /**
     * Get available Zcash brandmark variants for the logo picker.
     */
    brandmarks: publicProcedure.query(() => {
      return getAvailableBrandmarks();
    }),

    /**
     * Undo edit - restore previous imageUrl from version history
     */
    undo: publicProcedure
      .input(z.object({
        avatarId: z.number().int(),
      }))
      .mutation(async ({ input }) => {
        const updated = await undoAvatarEdit(input.avatarId);
        return updated;
      }),

    /**
     * Get the generation count for a session
     */
    getSessionInfo: publicProcedure
      .input(z.object({ 
        sessionId: z.string().min(1),
        limit: z.number().optional().default(20),
        offset: z.number().optional().default(0),
      }))
      .query(async ({ input }) => {
        const [generationCount, sessionAvatars, totalMinted] = await Promise.all([
          getSessionGenerationCount(input.sessionId),
          getSessionAvatars(input.sessionId, input.limit, input.offset),
          getTotalAvatarCount(),
        ]);

        return {
          generationCount,
          canUseCustomPrompt: generationCount >= 1,
          avatars: sessionAvatars,
          totalMinted,
          hasMore: sessionAvatars.length === input.limit, // If we got exactly limit items, there might be more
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

    /**
     * Delete an avatar by ID (only if it belongs to the session)
     */
    deleteAvatar: publicProcedure
      .input(
        z.object({
          avatarId: z.number(),
          sessionId: z.string().min(1),
        })
      )
      .mutation(async ({ input }) => {
        const success = await deleteAvatarById(input.avatarId, input.sessionId);
        return { success };
      }),
  }),
});

export type AppRouter = typeof appRouter;
