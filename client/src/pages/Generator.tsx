import { useState, useRef, useCallback, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTranslatedOptions } from "@/hooks/useTranslatedOptions";
import { Camera, Download, Loader2, Sparkles, Zap, Pencil, Stamp, Trash2, X } from "lucide-react";
import { toast } from "sonner";

// --- CONFIGURATION & CONSTANTS ---



// Generate a persistent session ID
function getSessionId(): string {
  let sid = localStorage.getItem("zcash-pfp-session-id");
  if (!sid) {
    sid = crypto.randomUUID();
    localStorage.setItem("zcash-pfp-session-id", sid);
  }
  return sid;
}

export default function Generator() {
  const { t } = useLanguage();
  const { AVATAR_STYLES, MALE_HAIR_OPTIONS, FEMALE_HAIR_OPTIONS, FACIAL_HAIR_OPTIONS, SKIN_TONE_OPTIONS } = useTranslatedOptions();
  const [sessionId] = useState(getSessionId);

  const [physiognomy, setPhysiognomy] = useState({
    style: "cyberpunk" as "cyberpunk" | "dev" | "activist" | "node" | "maxi" | "zebra" | "zepe",
    gender: "male" as "male" | "female",
    hair: "short" as string,
    beard: "none" as "none" | "stubble" | "beard" | "mustache",
    skinTone: "medium" as "light" | "medium" | "dark" | "pale",
    glasses: false,
    makeup: "none" as "none" | "subtle" | "bold" | "cyber" | "smoky",
    accessory: "none" as "none" | "earrings" | "studs" | "choker" | "piercings",
    shirtColor: "black" as "black" | "white" | "darkgray" | "navy" | "zcash" | "green",
    faceDirection: "center" as "left" | "center" | "right",
  });

  const [username, setUsername] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editBackgroundArchetype, setEditBackgroundArchetype] = useState<"cyberpunk" | "dev" | "activist" | "node" | "maxi" | null>(null);
  const [selectedLogoVariant, setSelectedLogoVariant] = useState<string | null>(null);
  const [logoOffsetX, setLogoOffsetX] = useState(0);
  const [logoOffsetY, setLogoOffsetY] = useState(0);
  const [logoScale, setLogoScale] = useState(100);
  const [galleryOffset, setGalleryOffset] = useState(0);
  const GALLERY_PAGE_SIZE = 20;
  const [selectedAvatars, setSelectedAvatars] = useState<number[]>([]);
  
  // Debounce timers for logo position sliders
  const debounceTimerX = useRef<NodeJS.Timeout | null>(null);
  const debounceTimerY = useRef<NodeJS.Timeout | null>(null);
  const debounceTimerScale = useRef<NodeJS.Timeout | null>(null);
  const [currentPFP, setCurrentPFP] = useState<{
    imageUrl: string;
    baseImageUrl: string; // The plain avatar without logo
    username: string;
    style: string;
    faceDirection?: "left" | "center" | "right";
    avatarId?: number;
    hasHistory?: boolean; // Whether this avatar has version history for undo
  } | null>(null);

  // Get session info (generation count)
  const sessionInfo = trpc.avatar.getSessionInfo.useQuery(
    { sessionId, limit: GALLERY_PAGE_SIZE, offset: galleryOffset },
    { 
      refetchOnWindowFocus: false,
      staleTime: 5 * 60 * 1000,  // Cache for 5 minutes
      gcTime: 10 * 60 * 1000, // Keep in cache for 10 minutes (renamed from cacheTime in v5)
    }
  );

  const generationCount = sessionInfo.data?.generationCount ?? 0;
  const canUseCustomPrompt = generationCount >= 1;

  // When gender changes, reset gender-specific fields
  const handleGenderChange = (newGender: "male" | "female") => {
    if (newGender === "female") {
      setPhysiognomy({
        ...physiognomy,
        gender: newGender,
        hair: "long",
        beard: "none",
        makeup: "subtle",
        accessory: "none",
      });
    } else {
      setPhysiognomy({
        ...physiognomy,
        gender: newGender,
        hair: "short",
        beard: "none",
        makeup: "none",
        accessory: "none",
      });
    }
  };

  // Fetch available brandmark variants
  const brandmarksQuery = trpc.avatar.brandmarks.useQuery(undefined, {
    refetchOnWindowFocus: false,
    staleTime: Infinity,  // Never refetch (logos don't change)
    gcTime: Infinity,  // Keep in cache forever (renamed from cacheTime in v5)
  });

  // Apply logo mutation
  const applyLogoMutation = trpc.avatar.applyLogo.useMutation({
    onSuccess: (data) => {
      if (currentPFP) {
        setCurrentPFP({
          ...currentPFP,
          imageUrl: data.url,
        });
      }
      toast.success("Logo applied successfully!");
    },
    onError: (error) => {
      console.error("Apply logo error:", error);
      toast.error("Error applying logo. Please try again.");
    },
  });

  // Generate mutation (creates a NEW avatar)
  const generateMutation = trpc.avatar.generate.useMutation({
    onSuccess: (data) => {
      setCurrentPFP({
        imageUrl: data.avatar.imageUrl,
        baseImageUrl: data.avatar.imageUrl,
        username: data.avatar.username || "anon",
        style: data.avatar.style,
        faceDirection: data.avatar.faceDirection as "left" | "center" | "right" | undefined,
        avatarId: data.avatar.id,
        hasHistory: false, // New avatar has no history yet
      });
      setEditDescription("");
      setSelectedLogoVariant(null);
      sessionInfo.refetch();
      toast.success("Identity generated! Now choose a logo below.");
    },
    onError: (error) => {
      console.error("Generation error:", error);
      toast.error("Error generating identity. Please try again.");
    },
  });

  // Edit mutation (modifies the EXISTING avatar)
  const editMutation = trpc.avatar.edit.useMutation({
    onSuccess: (data) => {
      setCurrentPFP({
        imageUrl: data.avatar.imageUrl,
        baseImageUrl: data.avatar.imageUrl,
        username: data.avatar.username || "anon",
        style: data.avatar.style,
        faceDirection: data.avatar.faceDirection as "left" | "center" | "right" | undefined,
        avatarId: data.avatar.id,
        hasHistory: !!data.avatar.versionHistory && JSON.parse(data.avatar.versionHistory).length > 0,
      });
      setEditDescription("");
      setEditBackgroundArchetype(null);
      setSelectedLogoVariant(null);
      sessionInfo.refetch();
      toast.success("Avatar edited! Choose a logo to apply.");
    },
    onError: (error) => {
      console.error("Edit error:", error);
      toast.error("Error editing avatar. Please try again.");
    },
  });

  // Undo mutation (restore previous avatar version from history)
  const undoMutation = trpc.avatar.undo.useMutation({
    onSuccess: (updated) => {
      setCurrentPFP({
        imageUrl: updated.imageUrl,
        baseImageUrl: updated.imageUrl,
        username: updated.username || "anon",
        style: updated.style,
        faceDirection: updated.faceDirection as "left" | "center" | "right" | undefined,
        avatarId: updated.id,
        hasHistory: !!updated.versionHistory && JSON.parse(updated.versionHistory).length > 0,
      });
      sessionInfo.refetch();
      toast.success("Undo successful! Restored previous version.");
    },
    onError: (error) => {
      console.error("Undo error:", error);
      toast.error("Cannot undo - no previous version found.");
    },
  });

  // Delete mutation
  const deleteMutation = trpc.avatar.deleteAvatar.useMutation({
    onSuccess: () => {
      sessionInfo.refetch();
      toast.success("Avatar deleted successfully!");
    },
    onError: (error) => {
      console.error("Delete error:", error);
      toast.error("Error deleting avatar. Please try again.");
    },
  });

  const loading = generateMutation.isPending || editMutation.isPending || applyLogoMutation.isPending;
  const isEditing = editMutation.isPending;

  const generatePFP = useCallback(() => {
    generateMutation.mutate({
      sessionId,
      username: username || undefined,
      gender: physiognomy.gender,
      style: physiognomy.style,
      hair: physiognomy.hair as any,
      beard: physiognomy.beard,
      skinTone: physiognomy.skinTone,
      glasses: physiognomy.glasses,
      logo: "Core",
      makeup: physiognomy.gender === "female" ? physiognomy.makeup : undefined,
      accessory: physiognomy.gender === "female" ? physiognomy.accessory : undefined,
      shirtColor: physiognomy.shirtColor,
      faceDirection: physiognomy.faceDirection,
    });
  }, [sessionId, username, physiognomy, generateMutation]);

  const editPFP = useCallback(() => {
    if (!currentPFP || !editDescription.trim()) {
      toast.error("Please enter a modification description.");
      return;
    }
    if (!currentPFP.avatarId) {
      toast.error("No avatar selected. Please generate an avatar first.");
      return;
    }
    editMutation.mutate({
      sessionId,
      sourceAvatarUrl: currentPFP.imageUrl,
      sourceAvatarId: currentPFP.avatarId,
      editDescription: editDescription.trim(),
      username: username || undefined,
      style: physiognomy.style,
      logo: "Core",
      backgroundArchetype: editBackgroundArchetype || undefined,
    });
  }, [sessionId, currentPFP, editDescription, editBackgroundArchetype, username, physiognomy.style, editMutation]);

  const generationSteps = [
    "Analyzing Biometric Parameters...",
    "Generating Unique Identity...",
  ];
  const editSteps = [
    "Analyzing Current Avatar...",
    "Applying Modifications...",
    "Preserving Identity...",
    "Finalizing Edit...",
  ];
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (!loading) {
      setStepIndex(0);
      return;
    }
    const interval = setInterval(() => {
      const steps = isEditing ? editSteps : generationSteps;
      setStepIndex((prev) => (prev + 1) % steps.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [loading, isEditing]);

  const activeSteps = isEditing ? editSteps : generationSteps;
  const isFemale = physiognomy.gender === "female";
  const hairOptions = isFemale ? FEMALE_HAIR_OPTIONS : MALE_HAIR_OPTIONS;

  return (
    <div className="space-y-5">
      {/* ===== ROW 1: Two configuration columns ===== */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Column 1: Archetype */}
        <section className="rounded-xl bg-[#111] border border-gray-800 p-4">
          <h2 className="text-yellow-400 font-black text-sm tracking-wider mb-3 flex items-center gap-2">
            <span className="text-yellow-400/60">01 //</span> {t('archetype.title')}
          </h2>
          <div className="grid grid-cols-1 gap-1.5">
            {AVATAR_STYLES.map((style) => (
              <button
                key={style.id}
                onClick={() =>
                  setPhysiognomy({ ...physiognomy, style: style.id })
                }
                className={`p-2.5 rounded-lg text-left transition-all ${
                  physiognomy.style === style.id
                    ? (style.id === "zebra" || style.id === "zepe"
                        ? "bg-green-500 text-black ring-2 ring-green-400"
                        : "bg-yellow-400 text-black ring-2 ring-yellow-300")
                    : "bg-[#1a1a1a] border border-gray-800 text-gray-200 hover:border-yellow-400/50"
                }`}
              >
                <div className="font-bold text-sm uppercase">{style.label}</div>
                <div className="text-[11px] mt-0.5 opacity-70 leading-tight">{style.desc}</div>
              </button>
            ))}
          </div>
        </section>

        {/* Column 2: Physiognomy + Terminal Alias */}
        <section className="rounded-xl bg-[#111] border border-gray-800 p-4">
          <h2 className="text-yellow-400 font-black text-sm tracking-wider mb-3 flex items-center gap-2">
            <span className="text-yellow-400/60">02 //</span> {t('physiognomy.title')}
            {(physiognomy.style === "zebra" || physiognomy.style === "zepe") && (
              <span className="ml-auto bg-yellow-400 text-black text-[10px] font-bold px-2 py-1 rounded-md flex items-center gap-1">
                🦓 Animal Character
              </span>
            )}
          </h2>
          <div className="space-y-3">
            {/* Gender Toggle */}
            <div>
              <label className="text-gray-300 text-xs uppercase tracking-wider font-semibold">
                {t('physiognomy.gender')}
              </label>
              <div className="grid grid-cols-2 gap-2 mt-1">
                <button
                  onClick={() => handleGenderChange("male")}
                  disabled={physiognomy.style === "zebra" || physiognomy.style === "zepe"}
                  className={`p-2 rounded-lg font-bold text-sm transition-all ${
                    physiognomy.gender === "male"
                      ? "bg-yellow-400 text-black"
                      : "bg-[#1a1a1a] border border-gray-700 text-gray-200 hover:border-yellow-400/50"
                  } ${(physiognomy.style === "zebra" || physiognomy.style === "zepe") ? "opacity-40 cursor-not-allowed" : ""}`}
                >
                  {t('physiognomy.gender.male')}
                </button>
                <button
                  onClick={() => handleGenderChange("female")}
                  disabled={physiognomy.style === "zebra" || physiognomy.style === "zepe"}
                  className={`p-2 rounded-lg font-bold text-sm transition-all ${
                    physiognomy.gender === "female"
                      ? "bg-yellow-400 text-black"
                      : "bg-[#1a1a1a] border border-gray-700 text-gray-200 hover:border-yellow-400/50"
                  } ${(physiognomy.style === "zebra" || physiognomy.style === "zepe") ? "opacity-40 cursor-not-allowed" : ""}`}
                >
                  {t('physiognomy.gender.female')}
                </button>
              </div>
            </div>

            {/* Row: Hair + Gender-specific filter */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-gray-300 text-xs uppercase tracking-wider font-semibold">
                  {t('physiognomy.hairstyle')}
                </label>
                <select
                  value={physiognomy.hair}
                  onChange={(e) =>
                    setPhysiognomy({
                      ...physiognomy,
                      hair: e.target.value,
                    })
                  }
                  disabled={physiognomy.style === "zebra" || physiognomy.style === "zepe"}
                  className={`w-full bg-[#1a1a1a] border border-gray-700 rounded-lg p-2.5 text-white text-sm mt-1 focus:border-yellow-400 focus:outline-none ${(physiognomy.style === "zebra" || physiognomy.style === "zepe") ? "opacity-40 cursor-not-allowed" : ""}`}
                >
                  {hairOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Male: Facial Hair | Female: Makeup */}
              {isFemale ? (
                <div>
                  <label className="text-gray-300 text-xs uppercase tracking-wider font-semibold">
                    {t('physiognomy.makeup')}
                  </label>
                  <select
                    value={physiognomy.makeup}
                    onChange={(e) =>
                      setPhysiognomy({
                        ...physiognomy,
                        makeup: e.target.value as typeof physiognomy.makeup,
                      })
                    }
                    className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg p-2.5 text-white text-sm mt-1 focus:border-yellow-400 focus:outline-none"
                  >
                    <option value="none">{t('physiognomy.makeup.natural')}</option>
                    <option value="subtle">{t('physiognomy.makeup.subtle')}</option>
                    <option value="bold">{t('physiognomy.makeup.bold')}</option>
                    <option value="cyber">{t('physiognomy.makeup.cyber')}</option>
                    <option value="smoky">{t('physiognomy.makeup.smoky')}</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label className="text-gray-300 text-xs uppercase tracking-wider font-semibold">
                    {t('physiognomy.facialhair')}
                  </label>
                  <select
                    value={physiognomy.beard}
                    onChange={(e) =>
                      setPhysiognomy({
                        ...physiognomy,
                        beard: e.target.value as typeof physiognomy.beard,
                      })
                    }
                    disabled={physiognomy.style === "zebra" || physiognomy.style === "zepe"}
                    className={`w-full bg-[#1a1a1a] border border-gray-700 rounded-lg p-2.5 text-white text-sm mt-1 focus:border-yellow-400 focus:outline-none ${(physiognomy.style === "zebra" || physiognomy.style === "zepe") ? "opacity-40 cursor-not-allowed" : ""}`}
                  >
                    <option value="none">{t('physiognomy.facialhair.clean')}</option>
                    <option value="stubble">{t('physiognomy.facialhair.stubble')}</option>
                    <option value="beard">{t('physiognomy.facialhair.beard')}</option>
                    <option value="mustache">{t('physiognomy.facialhair.mustache')}</option>
                  </select>
                </div>
              )}
            </div>

            {/* Row: Skin Tone + Glasses/Accessory */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-gray-300 text-xs uppercase tracking-wider font-semibold">
                  {t('physiognomy.skintone')}
                </label>
                <select
                  value={physiognomy.skinTone}
                  onChange={(e) =>
                    setPhysiognomy({
                      ...physiognomy,
                      skinTone: e.target.value as typeof physiognomy.skinTone,
                    })
                  }
                  disabled={physiognomy.style === "zebra" || physiognomy.style === "zepe"}
                  className={`w-full bg-[#1a1a1a] border border-gray-700 rounded-lg p-2.5 text-white text-sm mt-1 focus:border-yellow-400 focus:outline-none ${(physiognomy.style === "zebra" || physiognomy.style === "zepe") ? "opacity-40 cursor-not-allowed" : ""}`}
                >
                  <option value="light">{t('physiognomy.skintone.light')}</option>
                  <option value="medium">{t('physiognomy.skintone.medium')}</option>
                  <option value="dark">{t('physiognomy.skintone.dark')}</option>
                  <option value="pale">{t('physiognomy.skintone.pale')}</option>
                </select>
              </div>

              {/* Male: Glasses toggle | Female: Accessory dropdown */}
              {isFemale ? (
                <div>
                  <label className="text-gray-300 text-xs uppercase tracking-wider font-semibold">
                    {t('physiognomy.accessory')}
                  </label>
                  <select
                    value={physiognomy.accessory}
                    onChange={(e) =>
                      setPhysiognomy({
                        ...physiognomy,
                        accessory: e.target.value as typeof physiognomy.accessory,
                      })
                    }
                    className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg p-2.5 text-white text-sm mt-1 focus:border-yellow-400 focus:outline-none"
                  >
                    <option value="none">{t('physiognomy.accessory.none')}</option>
                    <option value="earrings">{t('physiognomy.accessory.earrings')}</option>
                    <option value="studs">{t('physiognomy.accessory.studs')}</option>
                    <option value="choker">{t('physiognomy.accessory.choker')}</option>
                    <option value="piercings">{t('physiognomy.accessory.piercings')}</option>
                  </select>
                </div>
              ) : (
                <div className="flex items-end">
                  <button
                    onClick={() =>
                      setPhysiognomy({
                        ...physiognomy,
                        glasses: !physiognomy.glasses,
                      })
                    }
                    disabled={physiognomy.style === "zebra" || physiognomy.style === "zepe"}
                    className={`w-full p-2.5 rounded-lg font-bold text-sm transition-all ${
                      physiognomy.glasses
                        ? "bg-white text-black"
                        : "bg-[#1a1a1a] border border-gray-700 text-gray-200 hover:border-yellow-400/50"
                    } ${(physiognomy.style === "zebra" || physiognomy.style === "zepe") ? "opacity-40 cursor-not-allowed" : ""}`}
                  >
                    &#128083; {t('physiognomy.glasses')}
                  </button>
                </div>
              )}
            </div>

            {/* Female: Glasses as separate toggle */}
            {isFemale && (
              <div>
                <button
                  onClick={() =>
                    setPhysiognomy({
                      ...physiognomy,
                      glasses: !physiognomy.glasses,
                    })
                  }
                  disabled={physiognomy.style === "zebra" || physiognomy.style === "zepe"}
                  className={`w-full p-2.5 rounded-lg font-bold text-sm transition-all ${
                    physiognomy.glasses
                      ? "bg-white text-black"
                      : "bg-[#1a1a1a] border border-gray-700 text-gray-200 hover:border-yellow-400/50"
                  } ${(physiognomy.style === "zebra" || physiognomy.style === "zepe") ? "opacity-40 cursor-not-allowed" : ""}`}
                >
                  &#128083; {t('physiognomy.glasses')}
                </button>
              </div>
            )}

            {/* Face Direction */}
            <div>
              <label className="text-gray-300 text-xs uppercase tracking-wider font-semibold">
                {t('facedirection.title')}
              </label>
              <div className="grid grid-cols-3 gap-2 mt-1">
                <button
                  onClick={() =>
                    setPhysiognomy({
                      ...physiognomy,
                      faceDirection: "left",
                    })
                  }
                  className={`p-2 rounded-lg font-bold text-xs transition-all ${
                    physiognomy.faceDirection === "left"
                      ? "bg-yellow-400 text-black"
                      : "bg-[#1a1a1a] border border-gray-700 text-gray-200 hover:border-yellow-400/50"
                  }`}
                >
                  ← {t('facedirection.left')}
                </button>
                <button
                  onClick={() =>
                    setPhysiognomy({
                      ...physiognomy,
                      faceDirection: "center",
                    })
                  }
                  className={`p-2 rounded-lg font-bold text-xs transition-all ${
                    physiognomy.faceDirection === "center"
                      ? "bg-yellow-400 text-black"
                      : "bg-[#1a1a1a] border border-gray-700 text-gray-200 hover:border-yellow-400/50"
                  }`}
                >
                  ↑ {t('facedirection.center')}
                </button>
                <button
                  onClick={() =>
                    setPhysiognomy({
                      ...physiognomy,
                      faceDirection: "right",
                    })
                  }
                  className={`p-2 rounded-lg font-bold text-xs transition-all ${
                    physiognomy.faceDirection === "right"
                      ? "bg-yellow-400 text-black"
                      : "bg-[#1a1a1a] border border-gray-700 text-gray-200 hover:border-yellow-400/50"
                  }`}
                >
                  {t('facedirection.right')} →
                </button>
              </div>
            </div>

            {/* T-Shirt Color */}
            <div>
              <label className="text-gray-300 text-xs uppercase tracking-wider font-semibold">
                {t('tshirtcolor.title')}
              </label>
              <div className="flex gap-2 mt-1.5">
                {[
                  { id: "black" as const, label: "Black", color: "#050505", border: "border-gray-600" },
                  { id: "white" as const, label: "White", color: "#FFFFFF", border: "border-gray-400" },
                  { id: "darkgray" as const, label: "Gray", color: "#333333", border: "border-gray-600" },
                  { id: "navy" as const, label: "Navy", color: "#1B2A4A", border: "border-gray-600" },
                  { id: "zcash" as const, label: "Zcash", color: "#F4B728", border: "border-yellow-500" },
                  ...(physiognomy.style === "zebra" || physiognomy.style === "zepe" 
                    ? [{ id: "green" as const, label: "Green", color: "#22C55E", border: "border-green-500" }] 
                    : []),
                ].map((shirt) => (
                  <button
                    key={shirt.id}
                    onClick={() =>
                      setPhysiognomy({
                        ...physiognomy,
                        shirtColor: shirt.id,
                      })
                    }
                    className={`flex-1 flex flex-col items-center gap-1 p-2 rounded-lg transition-all ${
                      physiognomy.shirtColor === shirt.id
                        ? "ring-2 ring-yellow-400 bg-[#1a1a1a]"
                        : "bg-[#1a1a1a] border border-gray-800 hover:border-yellow-400/50"
                    }`}
                    title={shirt.label}
                  >
                    <div
                      className={`w-6 h-6 rounded-full border-2 ${shirt.border}`}
                      style={{ backgroundColor: shirt.color }}
                    />
                    <span className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">
                      {shirt.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Terminal Alias */}
            <div className="pt-3 border-t border-gray-800">
              <label className="text-gray-300 text-xs uppercase tracking-wider font-semibold">
                {t('terminalalias.title')}
              </label>
              <div className="flex gap-3 mt-1 items-center">
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="username"
                  className="flex-1 bg-[#1a1a1a] border border-gray-700 rounded-lg p-2.5 text-white text-sm focus:border-yellow-400 focus:outline-none"
                />
                <div className="text-right whitespace-nowrap">
                  <span className="text-yellow-400 text-xs uppercase tracking-wider font-bold">
                    Yours: {generationCount}
                  </span>
                  <span className="text-gray-600 mx-1.5">|</span>
                  <span className="text-gray-500 text-xs uppercase tracking-wider font-bold">
                    Global: {sessionInfo.data?.totalMinted ?? 0}
                    {sessionInfo.isLoading && (
                      <Loader2 className="w-3 h-3 animate-spin text-gray-500 inline ml-1" />
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>


      </div>

      {/* ===== ROW 2: Generate Button (full width, prominent) ===== */}
      <button
        onClick={generatePFP}
        disabled={loading}
        className="w-full bg-yellow-400 text-black font-black py-4 rounded-xl hover:bg-yellow-300 disabled:opacity-50 transition-all text-lg tracking-wider shadow-lg shadow-yellow-400/20 flex items-center justify-center gap-2"
      >
        {generateMutation.isPending ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>{generationSteps[stepIndex]}</span>
          </>
        ) : (
          <>
            <Zap className="w-5 h-5" />
            <span>{t('buttons.generate')}</span>
          </>
        )}
      </button>

      {/* ===== EDIT AVATAR (moved here for better UX flow) ===== */}
      <section className="rounded-xl bg-[#111] border border-gray-800 p-4 relative overflow-hidden">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-yellow-400 font-black text-sm tracking-wider flex items-center gap-2">
            <span className="text-yellow-400/60">03 //</span> {t('editavatar.title')}
          </h2>
          <div className="flex items-center gap-1.5">
            <Sparkles className={`w-3.5 h-3.5 ${canUseCustomPrompt ? "text-yellow-400" : "text-gray-600"}`} />
            <span className={`text-xs font-bold uppercase tracking-wider ${canUseCustomPrompt ? "text-yellow-400" : "text-gray-600"}`}>
              {canUseCustomPrompt
                ? t('editavatar.unlocked')
                : t('editavatar.locked', { count: 1 - generationCount })}
            </span>
          </div>
        </div>

        {canUseCustomPrompt ? (
          <>
            {currentPFP ? (
              <div className="grid grid-cols-1 md:grid-cols-[auto_1fr_auto] gap-4 items-end">
                {/* Thumbnail of current avatar */}
                <div className="flex items-start gap-3">
                  <img
                    src={currentPFP.imageUrl}
                    alt="Current avatar"
                    className="w-16 h-16 rounded-lg object-cover border border-yellow-400/30 shrink-0"
                  />
                  <div className="min-w-0 hidden md:block">
                    <p className="text-yellow-400 text-xs uppercase tracking-wider font-bold">
                      {t('editavatar.editing')}
                    </p>
                    <p className="text-gray-400 text-xs mt-0.5 leading-tight">
                      {t('editavatar.description')}
                    </p>
                  </div>
                </div>

                {/* Background Archetype Selector (only for non-zebra/zepe) */}
                {currentPFP && physiognomy.style !== 'zebra' && physiognomy.style !== 'zepe' && (
                  <div className="mb-4 p-4 bg-[#111] border border-gray-800 rounded-xl">
                    <label className="text-yellow-400 text-xs uppercase tracking-wider font-black block mb-3 flex items-center gap-2">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      CHANGE BACKGROUND (OPTIONAL)
                    </label>
                    <div className="grid grid-cols-3 gap-3 mb-3">
                      {[
                        { id: 'cyberpunk', label: 'Cypherpunk', icon: '🔮' },
                        { id: 'dev', label: 'Core Dev', icon: '💻' },
                        { id: 'activist', label: 'Activist', icon: '📢' },
                        { id: 'node', label: 'Node Op', icon: '🖥️' },
                        { id: 'maxi', label: 'Maxi', icon: '💼' },
                        { id: null, label: 'Keep Current', icon: '✓' },
                      ].map((bg) => (
                        <button
                          key={bg.id || 'current'}
                          onClick={() => setEditBackgroundArchetype(bg.id as "cyberpunk" | "dev" | "activist" | "node" | "maxi" | null)}
                          className={`p-3 rounded-lg transition-all flex flex-col items-center gap-1.5 ${
                            editBackgroundArchetype === bg.id
                              ? 'bg-yellow-400 text-black ring-2 ring-yellow-300 shadow-lg shadow-yellow-400/20'
                              : 'bg-[#1a1a1a] border border-gray-700 text-gray-300 hover:border-yellow-400/50 hover:bg-[#1a1a1a]/80'
                          }`}
                        >
                          <span className="text-2xl">{bg.icon}</span>
                          <span className="font-bold text-[11px] uppercase text-center leading-tight">{bg.label}</span>
                        </button>
                      ))}
                    </div>
                    <p className="text-gray-500 text-[10px] text-center italic">
                      {editBackgroundArchetype ? `🎨 Background will change to ${editBackgroundArchetype} style` : '✓ Current background will be preserved'}
                    </p>
                  </div>
                )}

                {/* Edit input */}
                <div className="flex-1">
                  <label className="text-gray-300 text-xs uppercase tracking-wider font-semibold">
                    {t('editavatar.inputlabel')}
                  </label>
                  <textarea
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder='e.g. "add earrings", "change t-shirt to leather jacket", "add a scar on the cheek"'
                    rows={2}
                    maxLength={500}
                    className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg p-2.5 text-white text-sm mt-1 focus:border-yellow-400 focus:outline-none resize-none"
                  />
                  <p className="text-gray-500 text-[11px] mt-1 italic">
                    Only face, hair, expression, clothing, and accessory changes are allowed. Choose your badge after editing.
                  </p>
                </div>

                {/* Edit and Undo buttons */}
                <div className="flex gap-2">
                  <button
                    onClick={editPFP}
                    disabled={loading || !editDescription.trim()}
                    className="bg-[#111] border-2 border-yellow-400 text-yellow-400 font-black py-3 px-6 rounded-xl hover:bg-yellow-400/10 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-sm tracking-wider flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    {isEditing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{editSteps[stepIndex]}</span>
                      </>
                    ) : (
                      <>
                        <Pencil className="w-4 h-4" />
                        <span>{t('buttons.edit')}</span>
                      </>
                    )}
                  </button>
                  {currentPFP.hasHistory && (
                    <button
                      onClick={() => undoMutation.mutate({ avatarId: currentPFP.avatarId! })}
                      disabled={loading}
                      className="bg-[#111] border-2 border-yellow-400 text-yellow-400 font-black py-3 px-4 rounded-xl hover:bg-yellow-400/10 hover:border-yellow-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-sm tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-yellow-400/20"
                      title="Undo last edit - Save credits!"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                      </svg>
                      <span>{t('buttons.undo')}</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="text-center py-3">
                <p className="text-gray-500 text-sm">
                  {t('editavatar.generatefirst')}
                </p>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-3">
            <p className="text-gray-500 text-sm">
              {t('editavatar.unlockprompt')}
            </p>
          </div>
        )}
      </section>

      {/* ===== ROW 3: Avatar Result ===== */}
      <div className="flex justify-center">
        {currentPFP ? (
          <div className="w-full max-w-4xl">
            {/* Avatar + Mini Gallery Row */}
            <div className="flex flex-col md:flex-row gap-6 items-start justify-center">
              {/* Main Avatar */}
              <div className="w-full md:w-[360px] shrink-0">
                <div className="rounded-2xl overflow-hidden bg-black border-2 border-yellow-400/30 shadow-2xl shadow-yellow-400/10 relative group">
                  <img
                    src={currentPFP.imageUrl}
                    alt="Generated Avatar"
                    className="w-full"
                  />
                  {applyLogoMutation.isPending && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center backdrop-blur-sm">
                      <div className="flex flex-col items-center gap-2">
                        <Loader2 className="w-8 h-8 animate-spin text-yellow-400" />
                        <span className="text-yellow-400 text-xs font-bold tracking-wider">APPLYING BADGE...</span>
                      </div>
                    </div>
                  )}
                </div>
                <div className="text-center mt-2">
                  <p className="text-gray-400 text-sm font-mono">
                    {`> ${currentPFP.username || "anon"}`} / {currentPFP.style}
                  </p>
                </div>
              </div>

              {/* Mini Gallery */}
              {sessionInfo.data?.avatars && sessionInfo.data.avatars.length > 0 && (
                <div className="flex-1 min-w-0">
                  <h3 className="text-gray-400 text-xs uppercase tracking-wider font-bold mb-3">
                    {t('youridentities.title')}
                  </h3>
                  <div className="max-h-[400px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-gray-700 scrollbar-track-gray-900">
                    <div className="grid grid-cols-3 gap-2">
                      {sessionInfo.data.avatars.map((avatar) => (
                        <div key={avatar.id} className="relative group">
                          <button
                            onClick={() => {
                              setCurrentPFP({
                                imageUrl: avatar.imageUrl,
                                baseImageUrl: avatar.imageUrl,
                                username: avatar.username || "anon",
                                style: avatar.style,
                                faceDirection: avatar.faceDirection as "left" | "center" | "right" | undefined,
                                avatarId: avatar.id,
                                hasHistory: !!avatar.versionHistory && JSON.parse(avatar.versionHistory).length > 0,
                              });
                              setSelectedLogoVariant(null);
                            }}
                            className={`w-full rounded-lg overflow-hidden border-2 transition-all ${
                              currentPFP?.baseImageUrl === avatar.imageUrl
                                ? "border-yellow-400 ring-2 ring-yellow-400/30 scale-[1.02]"
                                : "border-gray-800 hover:border-yellow-400/50"
                            }`}
                          >
                            <img
                              src={avatar.imageUrl}
                              alt={avatar.username || "avatar"}
                              className="w-full aspect-square object-cover"
                            />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (confirm("Are you sure you want to delete this avatar? This action cannot be undone.")) {
                                deleteMutation.mutate({
                                  avatarId: avatar.id,
                                  sessionId,
                                });
                              }
                            }}
                            className="absolute top-1 right-1 bg-red-600 hover:bg-red-700 text-white rounded-full p-1.5 opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                            title="Delete avatar"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* ── Logo Picker: All logos side by side, no scroll ── */}
            <div className="mt-5 rounded-xl bg-[#0a0a0a] border border-gray-800/60 p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-yellow-400 font-black text-xs tracking-wider flex items-center gap-2">
                  <Stamp className="w-3.5 h-3.5" />
                  {t('choosebadge.title')}
                </h3>
                {selectedLogoVariant && selectedLogoVariant !== "none" && (
                  <span className="text-yellow-400/60 text-[10px] font-bold uppercase tracking-wider">
                    {(brandmarksQuery.data || []).find(l => l.id === selectedLogoVariant)?.label || selectedLogoVariant}
                  </span>
                )}
              </div>

              {/* All logos in a single flex-wrap row */}
              <div className="flex flex-wrap items-center gap-2">
                {(brandmarksQuery.data || []).map((logo) => (
                  <button
                    key={logo.id}
                    onClick={() => {
                      setSelectedLogoVariant(logo.id);
                      applyLogoMutation.mutate({
                        avatarUrl: currentPFP.baseImageUrl,
                        logoId: logo.id,
                        sessionId,
                        faceDirection: currentPFP.faceDirection,
                        offsetX: logoOffsetX,
                        offsetY: logoOffsetY,
                        scale: logoScale,
                      });
                    }}
                    disabled={applyLogoMutation.isPending}
                    className={`group/logo relative w-11 h-11 rounded-lg border-2 transition-all duration-200 flex items-center justify-center p-1.5 ${
                      selectedLogoVariant === logo.id
                        ? "border-yellow-400 bg-yellow-400/10 ring-1 ring-yellow-400/40 scale-110 z-10"
                        : "border-gray-700/50 bg-[#141414] hover:border-gray-500 hover:bg-[#1a1a1a] hover:scale-105"
                    }`}
                    title={logo.label}
                  >
                    <img
                      src={(logo as any).thumbnail || logo.url}
                      alt={logo.label}
                      className="w-full h-full object-contain drop-shadow-sm"
                    />
                  </button>
                ))}

                {/* Divider */}
                <div className="w-px h-8 bg-gray-700/50 mx-1" />

                {/* No Badge option */}
                <button
                  onClick={() => {
                    setSelectedLogoVariant("none");
                    if (currentPFP) {
                      setCurrentPFP({
                        ...currentPFP,
                        imageUrl: currentPFP.baseImageUrl,
                      });
                    }
                  }}
                  className={`w-11 h-11 rounded-lg border-2 transition-all duration-200 flex items-center justify-center ${
                    selectedLogoVariant === "none"
                      ? "border-yellow-400 bg-yellow-400/10 ring-1 ring-yellow-400/40 scale-110"
                      : "border-gray-700/50 bg-[#141414] hover:border-gray-500 hover:bg-[#1a1a1a] hover:scale-105"
                  }`}
                  title="No Badge"
                >
                  <span className="text-gray-500 text-lg leading-none">&#8709;</span>
                </button>
              </div>
            </div>

            {/* ── Logo Position Controls ── */}
            {selectedLogoVariant && selectedLogoVariant !== "none" && (
              <div className="mt-4 rounded-lg bg-[#0a0a0a] border border-gray-800/50 p-3">
                <h4 className="text-yellow-400/90 font-bold text-[11px] tracking-wider mb-3 flex items-center gap-2">
                  <span className="text-yellow-400/50">03 //</span> LOGO POSITION
                </h4>
                <div className="space-y-3">
                  {/* X Position Slider */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-gray-400 text-[10px] uppercase tracking-wider font-semibold">Horizontal (X)</label>
                      <span className="text-yellow-400 text-[10px] font-mono">{logoOffsetX > 0 ? '+' : ''}{logoOffsetX}%</span>
                    </div>
                    <input
                      type="range"
                      min="-50"
                      max="50"
                      value={logoOffsetX}
                      onChange={(e) => {
                        const newOffsetX = parseInt(e.target.value);
                        setLogoOffsetX(newOffsetX);
                        
                        // Clear existing timer
                        if (debounceTimerX.current) {
                          clearTimeout(debounceTimerX.current);
                        }
                        
                        // Set new timer - only apply after 400ms of no changes
                        debounceTimerX.current = setTimeout(() => {
                          if (currentPFP && selectedLogoVariant) {
                            applyLogoMutation.mutate({
                              avatarUrl: currentPFP.baseImageUrl,
                              logoId: selectedLogoVariant,
                              sessionId,
                              faceDirection: currentPFP.faceDirection,
                              offsetX: newOffsetX,
                              offsetY: logoOffsetY,
                              scale: logoScale,
                            });
                          }
                        }, 400);
                      }}
                      className="w-full h-1.5 bg-gray-800 rounded-lg appearance-none cursor-pointer"
                      style={{
                        background: `linear-gradient(to right, #F4B728 0%, #F4B728 ${((logoOffsetX + 50) / 100) * 100}%, #1a1a1a ${((logoOffsetX + 50) / 100) * 100}%, #1a1a1a 100%)`
                      }}
                    />
                  </div>

                  {/* Y Position Slider */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-gray-400 text-[10px] uppercase tracking-wider font-semibold">Vertical (Y)</label>
                      <span className="text-yellow-400 text-[10px] font-mono">{logoOffsetY > 0 ? '+' : ''}{logoOffsetY}%</span>
                    </div>
                    <input
                      type="range"
                      min="-50"
                      max="50"
                      value={logoOffsetY}
                      onChange={(e) => {
                        const newOffsetY = parseInt(e.target.value);
                        setLogoOffsetY(newOffsetY);
                        
                        // Clear existing timer
                        if (debounceTimerY.current) {
                          clearTimeout(debounceTimerY.current);
                        }
                        
                        // Set new timer - only apply after 400ms of no changes
                        debounceTimerY.current = setTimeout(() => {
                          if (currentPFP && selectedLogoVariant) {
                            applyLogoMutation.mutate({
                              avatarUrl: currentPFP.baseImageUrl,
                              logoId: selectedLogoVariant,
                              sessionId,
                              faceDirection: currentPFP.faceDirection,
                              offsetX: logoOffsetX,
                              offsetY: newOffsetY,
                              scale: logoScale,
                            });
                          }
                        }, 400);
                      }}
                      className="w-full h-1.5 bg-gray-800 rounded-lg appearance-none cursor-pointer"
                      style={{
                        background: `linear-gradient(to right, #F4B728 0%, #F4B728 ${((logoOffsetY + 50) / 100) * 100}%, #1a1a1a ${((logoOffsetY + 50) / 100) * 100}%, #1a1a1a 100%)`
                      }}
                    />
                  </div>

                  {/* Scale Slider */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-gray-400 text-[10px] uppercase tracking-wider font-semibold">Size / Scale</label>
                      <span className="text-yellow-400 text-[10px] font-mono">{logoScale}%</span>
                    </div>
                    <input
                      type="range"
                      min="50"
                      max="200"
                      value={logoScale}
                      onChange={(e) => {
                        const newScale = parseInt(e.target.value);
                        setLogoScale(newScale);
                        
                        // Clear existing timer
                        if (debounceTimerScale.current) {
                          clearTimeout(debounceTimerScale.current);
                        }
                        
                        // Set new timer - only apply after 400ms of no changes
                        debounceTimerScale.current = setTimeout(() => {
                          if (currentPFP && selectedLogoVariant) {
                            applyLogoMutation.mutate({
                              avatarUrl: currentPFP.baseImageUrl,
                              logoId: selectedLogoVariant,
                              sessionId,
                              faceDirection: currentPFP.faceDirection,
                              offsetX: logoOffsetX,
                              offsetY: logoOffsetY,
                              scale: newScale,
                            });
                          }
                        }, 400);
                      }}
                      className="w-full h-1.5 bg-gray-800 rounded-lg appearance-none cursor-pointer"
                      style={{
                        background: `linear-gradient(to right, #F4B728 0%, #F4B728 ${((logoScale - 50) / 150) * 100}%, #1a1a1a ${((logoScale - 50) / 150) * 100}%, #1a1a1a 100%)`
                      }}
                    />
                  </div>

                  {/* Reset Button */}
                  <button
                    onClick={() => {
                      setLogoOffsetX(0);
                      setLogoOffsetY(0);
                      setLogoScale(100);
                      if (currentPFP && selectedLogoVariant) {
                        applyLogoMutation.mutate({
                          avatarUrl: currentPFP.baseImageUrl,
                          logoId: selectedLogoVariant,
                          sessionId,
                          faceDirection: currentPFP.faceDirection,
                          offsetX: 0,
                          offsetY: 0,
                          scale: 100,
                        });
                      }
                    }}
                    className="w-full py-1.5 px-3 bg-gray-800 hover:bg-gray-700 text-gray-400 text-[10px] font-medium rounded-md transition-colors"
                  >
                    Reset to Default
                  </button>
                </div>
              </div>
            )}

            {/* ── Download Button ── */}
            <div className="mt-4">
              <button
                onClick={async () => {
                  try {
                    const response = await fetch(currentPFP.imageUrl);
                    const blob = await response.blob();
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement("a");
                    link.href = url;
                    link.download = `zcash-pfp-${username || "avatar"}.png`;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    URL.revokeObjectURL(url);
                    toast.success("Avatar downloaded!");
                  } catch (err) {
                    console.error("Download error:", err);
                    // Fallback: open in new tab
                    window.open(currentPFP.imageUrl, "_blank");
                    toast.info("Image opened in new tab. Right-click to save.");
                  }
                }}
                className="w-full bg-[#111] border-2 border-yellow-400/40 text-yellow-400 font-black py-3 rounded-xl hover:bg-yellow-400/10 hover:border-yellow-400 transition-all text-sm tracking-wider flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                {t('buttons.download')}
              </button>
            </div>
          </div>
        ) : loading ? (
          <div className="text-center text-gray-500 py-16">
            <div className="relative w-28 h-28 mx-auto mb-6">
              <div className="absolute inset-0 rounded-full border-2 border-yellow-400/20 animate-pulse" />
              <div className="absolute inset-2 rounded-full border-2 border-yellow-400/40 animate-ping" style={{ animationDuration: "2s" }} />
              <div className="absolute inset-4 rounded-full border-2 border-yellow-400/60 animate-pulse" style={{ animationDuration: "1.5s" }} />
              <Loader2 className="absolute inset-0 m-auto w-10 h-10 text-yellow-400 animate-spin" />
            </div>
            <p className="text-base text-yellow-400/80 font-mono animate-pulse">
              {activeSteps[stepIndex]}
            </p>
            <p className="text-sm text-gray-500 mt-2">
              {t('generating.wait')}
            </p>
          </div>
        ) : (
          <div className="text-center text-gray-500 py-12">
            <Camera className="w-14 h-14 mx-auto mb-3 opacity-40" />
            <p className="text-base text-gray-300">{t('generating.configure')}</p>
            <p className="text-sm text-gray-500 mt-1">
              {t('generating.unique')}
            </p>
          </div>
        )}
      </div>

      {/* ===== YOUR IDENTITIES GALLERY (Always visible when user has avatars) ===== */}
      {sessionInfo.data?.avatars && sessionInfo.data.avatars.length > 0 && (
        <div className="rounded-xl bg-[#111] border border-gray-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-yellow-400 font-black text-sm tracking-wider flex items-center gap-2">
              <span className="text-yellow-400/60">💾</span> {t('youridentities.title')}
            </h3>
            <div className="flex items-center gap-3">
              {selectedAvatars.length > 0 && (
                <button
                  onClick={() => {
                    if (confirm(`Delete ${selectedAvatars.length} selected avatar${selectedAvatars.length !== 1 ? 's' : ''}? This action cannot be undone.`)) {
                      selectedAvatars.forEach(avatarId => {
                        deleteMutation.mutate({
                          avatarId,
                          sessionId,
                        });
                      });
                      setSelectedAvatars([]);
                    }
                  }}
                  className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete ({selectedAvatars.length})
                </button>
              )}
              <span className="text-gray-500 text-xs font-mono">
                {sessionInfo.data.avatars.length} avatar{sessionInfo.data.avatars.length !== 1 ? 's' : ''}
              </span>
            </div>
          </div>
          <p className="text-gray-400 text-xs mb-4">
            {t('youridentities.description')}
          </p>
          <div className="max-h-[400px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-gray-700 scrollbar-track-gray-900">
            <div className="grid grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2">
              {sessionInfo.data.avatars.map((avatar) => (
                <div key={avatar.id} className="relative group">
                  {/* Checkbox for multi-select */}
                  <input
                    type="checkbox"
                    checked={selectedAvatars.includes(avatar.id)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedAvatars([...selectedAvatars, avatar.id]);
                      } else {
                        setSelectedAvatars(selectedAvatars.filter(id => id !== avatar.id));
                      }
                    }}
                    className="absolute top-2 left-2 w-4 h-4 z-10 cursor-pointer accent-yellow-400"
                    onClick={(e) => e.stopPropagation()}
                  />
                  <button
                    onClick={() => {
                      setCurrentPFP({
                        imageUrl: avatar.imageUrl,
                        baseImageUrl: avatar.imageUrl,
                        username: avatar.username || "anon",
                        style: avatar.style,
                        faceDirection: avatar.faceDirection as "left" | "center" | "right" | undefined,
                        avatarId: avatar.id,
                        hasHistory: !!avatar.versionHistory && JSON.parse(avatar.versionHistory).length > 0,
                      });
                      setSelectedLogoVariant(null);
                      toast.success(`Loaded ${avatar.username || 'anon'}'s avatar!`);
                    }}
                    className={`w-full rounded-lg overflow-hidden border-2 transition-all ${
                      currentPFP?.baseImageUrl === avatar.imageUrl
                        ? "border-yellow-400 ring-2 ring-yellow-400/30 scale-[1.05]"
                        : "border-gray-800 hover:border-yellow-400/50 hover:scale-105"
                    }`}
                  >
                    <img
                      src={avatar.imageUrl}
                      alt={avatar.username || "avatar"}
                      className="w-full aspect-square object-cover"
                    />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm("Are you sure you want to delete this avatar? This action cannot be undone.")) {
                        deleteMutation.mutate({
                          avatarId: avatar.id,
                          sessionId,
                        });
                      }
                    }}
                    className="absolute top-1 right-1 bg-red-600 hover:bg-red-700 text-white rounded-full p-1.5 opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                    title="Delete avatar"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
            {/* Load More Button */}
            {sessionInfo.data.hasMore && (
              <div className="mt-4 flex justify-center">
                <button
                  onClick={() => setGalleryOffset(galleryOffset + GALLERY_PAGE_SIZE)}
                  className="px-6 py-2 bg-yellow-400/10 border border-yellow-400/30 text-yellow-400 rounded-lg hover:bg-yellow-400/20 hover:border-yellow-400 transition-all text-sm font-bold tracking-wider"
                >
                  LOAD MORE ({sessionInfo.data.avatars.length} shown)
                </button>
              </div>
            )}
          </div>
        </div>
      )}


    </div>
  );
}
