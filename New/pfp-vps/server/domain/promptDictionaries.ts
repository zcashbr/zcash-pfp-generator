/**
 * promptDictionaries — todos os "dados" que descrevem como montar um prompt.
 *
 * No código original esses dicionários viviam soltos no topo do routers.ts (750
 * linhas). Separá-los aqui deixa o PromptBuilder enxuto (só lógica) e facilita
 * ajustar textos sem tocar em código de fluxo.
 *
 * OBS: o conteúdo dos prompts foi preservado do original — a intenção da
 * refatoração é estrutura, não reescrever a "engenharia de prompt" que já
 * funciona para o estilo dos avatares.
 */

export const ARCHETYPE_BACKGROUNDS: Record<string, string> = {
  cyberpunk:
    "The background is a DARK CYBERPUNK SCENE with neon purple and blue glowing circuit patterns, digital rain effects, and holographic elements. A glowing circular halo or tech ring behind the head in electric blue/purple tones.",
  dev: "The background is a MINIMALIST DARK WORKSPACE with subtle code editor glow (dark gray/blue tones), floating code snippets or terminal windows in soft green monospace font. A subtle circular glow behind the head in muted teal/gray.",
  activist:
    "The background is a BOLD STREET ART SCENE with graffiti-style patterns, protest posters, and urban textures in vibrant colors (red, orange, yellow). A spray-painted circular halo behind the head in bright yellow/orange.",
  node: "The background is an INDUSTRIAL TECH ENVIRONMENT with server racks, cables, circuit boards, and hardware components in metallic gray and dark blue tones. A mechanical circular frame or tech ring behind the head in steel blue/gray.",
  maxi: "The background is a CLEAN CORPORATE CRYPTO SCENE with geometric patterns, blockchain network nodes, and professional gradients in gold and dark blue. A polished golden circular halo behind the head.",
  zebra:
    "The background is SOLID BLACK (#050505) with a large GOLDEN YELLOW (#F4B728) circle (halo/sun) centered behind the character's head, taking up about 50-60% of the image width. Simple and clean.",
  zepe: "The background is SOLID BLACK (#050505) with a large GOLDEN YELLOW (#F4B728) circle (halo/sun) centered behind the character's head, taking up about 50-60% of the image width.",
};

// Sem nomes de marca ("Zcash", "official mascot") no texto enviado ao modelo:
// o filtro de conteúdo da Black Forest Labs recusa esses pedidos (erro 2017).
// O ZEPE é identificado só pela imagem de referência.
export const ARCHETYPE_DESCRIPTIONS: Record<string, string> = {
  cyberpunk:
    "The character has a cypherpunk hacker vibe with a slightly intense or focused expression",
  dev: "The character has a calm developer vibe, relaxed and pragmatic expression, intellectual look",
  activist:
    "The character has a bold activist energy, confident and determined expression, strong presence",
  node: "The character has a rugged hardware operator vibe, tough and experienced look, weathered features",
  maxi: "The character has a sharp corporate crypto vibe, clean-cut and confident, polished appearance",
  zebra:
    "The character is an anthropomorphic zebra with black and white stripes, expressive cartoon eyes, and a friendly personality",
  zepe: "The character is the cartoon zebra shown in the reference image. CRITICAL: recreate that EXACT character with ZERO variation: same face shape, stripes, eyes, colors and proportions. It is one specific character, NOT a random zebra. Copy the reference image's facial features EXACTLY",
};

export const HAIR_DESCRIPTIONS: Record<string, string> = {
  short: "short cropped hair",
  undercut: "stylish undercut hairstyle with shaved sides",
  long: "long flowing hair past the shoulders",
  bald: "completely bald or cleanly shaved head",
  dreadlocks: "thick dreadlocks hairstyle",
  mohawk: "tall mohawk with shaved sides",
  bob: "bob cut hairstyle at jaw length",
  pixie: "short pixie cut hairstyle",
  curly: "voluminous curly hair",
  braids: "long braided hairstyle",
  ponytail: "sleek ponytail pulled back",
  bangs: "straight hair with bangs/fringe across the forehead",
  wavy: "wavy shoulder-length hair",
};

export const BEARD_DESCRIPTIONS: Record<string, string> = {
  none: "clean shaven face with no facial hair",
  stubble: "heavy stubble / 5 o'clock shadow on the jaw",
  beard: "full thick beard covering the jaw and chin",
  mustache: "prominent mustache with no beard",
};

export const MAKEUP_DESCRIPTIONS: Record<string, string> = {
  none: "natural look with no visible makeup",
  subtle: "subtle natural makeup with light foundation and soft lip color",
  bold: "bold makeup with defined eyeliner, strong brows, and red/dark lipstick",
  cyber: "futuristic cyber makeup with geometric eyeliner and metallic accents",
  smoky: "smoky eye makeup with dark eyeshadow and defined lashes",
};

export const ACCESSORY_DESCRIPTIONS: Record<string, string> = {
  none: "no additional accessories",
  earrings: "wearing small hoop earrings",
  studs: "wearing stud earrings",
  choker: "wearing a thin black choker necklace",
  piercings: "with a small nose piercing",
};

export const SKIN_DESCRIPTIONS: Record<string, string> = {
  light: "light/fair skin tone",
  medium: "medium/olive skin tone",
  dark: "dark/brown skin tone",
  pale: "very pale/porcelain skin tone",
};

export const GENDER_DESCRIPTIONS: Record<string, string> = {
  male: "a male character / man",
  female: "a female character / woman with feminine features",
};

export const FACE_DIRECTION_DESCRIPTIONS: Record<string, string> = {
  left: "MANDATORY FACE DIRECTION — LEFT PROFILE: The character MUST face to the LEFT side of the image (3/4 profile facing left). The nose points to the LEFT edge. DO NOT draw the character facing forward or right.",
  center:
    "FACE DIRECTION — FRONTAL: The character faces FORWARD, looking directly at the viewer. Straight-on symmetrical frontal view.",
  right:
    "MANDATORY FACE DIRECTION — RIGHT PROFILE: The character MUST face to the RIGHT side of the image (3/4 profile facing right). The nose points to the RIGHT edge. DO NOT draw the character facing forward or left.",
};

export const SHIRT_COLOR_DESCRIPTIONS: Record<
  string,
  { name: string; hex: string; promptDesc: string }
> = {
  black: { name: "Black", hex: "#050505", promptDesc: "SOLID BLACK" },
  white: { name: "White", hex: "#FFFFFF", promptDesc: "SOLID WHITE" },
  darkgray: { name: "Dark Gray", hex: "#333333", promptDesc: "DARK CHARCOAL GRAY" },
  navy: { name: "Navy", hex: "#1B2A4A", promptDesc: "DARK NAVY BLUE" },
  zcash: {
    name: "Zcash Gold",
    hex: "#F4B728",
    promptDesc: "GOLDEN YELLOW (#F4B728)",
  },
  green: { name: "Green", hex: "#22C55E", promptDesc: "VIBRANT GREEN" },
};

export const BASE_STYLE_PROMPT = `Bold line art comic book illustration style portrait. FIXED COMPOSITION LAYOUT that MUST be followed exactly:

1. BACKGROUND: {{ARCHETYPE_BACKGROUND}}

2. BACKGROUND COLOR FILL: Ensure the ENTIRE canvas is filled - no white corners, no empty spaces.

3. CHARACTER: TIGHT CLOSE-UP bust portrait showing the COMPLETE character from head to mid-chest. The character must be LARGE in the frame, filling 70-80% of the image. Show the ENTIRE head, BOTH shoulders, and upper chest. DO NOT crop the character in half. DO NOT zoom out.

4. CLOTHING: The character wears a PLAIN SOLID crew-neck T-SHIRT (not a hoodie). The neckline should be clearly visible.

The illustration uses bold black outlines and a limited, graphic color palette.

IMPORTANT: The t-shirt must be COMPLETELY PLAIN with NO logos, NO badges, NO symbols, NO text anywhere on the clothing. Do NOT add any decorative elements to the t-shirt.

DO NOT use 3D rendering or photorealism. Keep the style flat, bold, and graphic like a comic book.`;

/** Termos que jamais devem influenciar o prompt custom do usuário. */
export const BLOCKED_CUSTOM_TERMS = [
  "logo", "zcash", "badge", "emblem", "symbol", "branding", "brand", "icon",
  "insignia", "patch", "background", "halo", "circle", "sun", "golden circle",
  "remove", "delete", "replace", "change logo", "different logo", "no logo",
  "without logo", "bitcoin", "ethereum", "btc", "eth", "solana", "cardano",
];