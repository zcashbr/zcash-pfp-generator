import { useState, useCallback, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Camera, Download, Loader2, Sparkles, Zap, Pencil, Stamp } from "lucide-react";
import { toast } from "sonner";

// --- CONFIGURATION & CONSTANTS ---
const AVATAR_STYLES = [
  { id: "cyberpunk" as const, label: "Cypherpunk", desc: "High-tech low-life aesthetic. Privacy first." },
  { id: "dev" as const, label: "Core Dev", desc: "Minimalist, hoodie-focused, pragmatic." },
  { id: "activist" as const, label: "Activist", desc: "Bold, outspoken, street-art vibe." },
  { id: "node" as const, label: "Node Operator", desc: "Industrial, hardware-focused, gritty." },
  { id: "maxi" as const, label: "Zcash Maxi", desc: "Clean, corporate, sharp look." },
];

const MALE_HAIR_OPTIONS = [
  { value: "short", label: "Short Crop" },
  { value: "undercut", label: "Undercut" },
  { value: "long", label: "Long Hair" },
  { value: "bald", label: "Bald / Shaved" },
  { value: "dreadlocks", label: "Dreadlocks" },
  { value: "mohawk", label: "Cyber Mohawk" },
  { value: "bob", label: "Bob Cut" },
];

const FEMALE_HAIR_OPTIONS = [
  { value: "long", label: "Long Straight" },
  { value: "wavy", label: "Wavy" },
  { value: "curly", label: "Curly" },
  { value: "bob", label: "Bob Cut" },
  { value: "pixie", label: "Pixie Cut" },
  { value: "braids", label: "Braids" },
  { value: "ponytail", label: "Ponytail" },
  { value: "bangs", label: "With Bangs" },
  { value: "dreadlocks", label: "Dreadlocks" },
  { value: "short", label: "Short Crop" },
];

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
  const [sessionId] = useState(getSessionId);

  const [physiognomy, setPhysiognomy] = useState({
    style: "cyberpunk" as "cyberpunk" | "dev" | "activist" | "node" | "maxi",
    gender: "male" as "male" | "female",
    hair: "short" as string,
    beard: "none" as "none" | "stubble" | "beard" | "mustache",
    skinTone: "medium" as "light" | "medium" | "dark" | "pale",
    glasses: false,
    makeup: "none" as "none" | "subtle" | "bold" | "cyber" | "smoky",
    accessory: "none" as "none" | "earrings" | "studs" | "choker" | "piercings",
  });

  const [username, setUsername] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [selectedLogoVariant, setSelectedLogoVariant] = useState<string | null>(null);
  const [currentPFP, setCurrentPFP] = useState<{
    imageUrl: string;
    baseImageUrl: string; // The plain avatar without logo
    username: string;
    style: string;
  } | null>(null);

  // Get session info (generation count)
  const sessionInfo = trpc.avatar.getSessionInfo.useQuery(
    { sessionId },
    { refetchOnWindowFocus: false }
  );

  const generationCount = sessionInfo.data?.generationCount ?? 0;
  const canUseCustomPrompt = generationCount >= 3;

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
      });
      setEditDescription("");
      setSelectedLogoVariant(null);
      sessionInfo.refetch();
      toast.success("Avatar edited! Choose a logo to apply.");
    },
    onError: (error) => {
      console.error("Edit error:", error);
      toast.error("Error editing avatar. Please try again.");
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
    });
  }, [sessionId, username, physiognomy, generateMutation]);

  const editPFP = useCallback(() => {
    if (!currentPFP || !editDescription.trim()) {
      toast.error("Please enter a modification description.");
      return;
    }
    editMutation.mutate({
      sessionId,
      sourceAvatarUrl: currentPFP.imageUrl,
      editDescription: editDescription.trim(),
      username: username || undefined,
      style: physiognomy.style,
      logo: "Core",
    });
  }, [sessionId, currentPFP, editDescription, username, physiognomy.style, editMutation]);

  const generationSteps = [
    "Initializing Neural Network...",
    "Analyzing Biometric Parameters...",
    "Generating Unique Identity...",
    "Minting Avatar to Blockchain...",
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
            <span className="text-yellow-400/60">01 //</span> ARCHETYPE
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
                    ? "bg-yellow-400 text-black ring-2 ring-yellow-300"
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
            <span className="text-yellow-400/60">02 //</span> PHYSIOGNOMY
          </h2>
          <div className="space-y-3">
            {/* Gender Toggle */}
            <div>
              <label className="text-gray-300 text-xs uppercase tracking-wider font-semibold">
                Gender
              </label>
              <div className="grid grid-cols-2 gap-2 mt-1">
                <button
                  onClick={() => handleGenderChange("male")}
                  className={`p-2 rounded-lg font-bold text-sm transition-all ${
                    physiognomy.gender === "male"
                      ? "bg-yellow-400 text-black"
                      : "bg-[#1a1a1a] border border-gray-700 text-gray-200 hover:border-yellow-400/50"
                  }`}
                >
                  Male
                </button>
                <button
                  onClick={() => handleGenderChange("female")}
                  className={`p-2 rounded-lg font-bold text-sm transition-all ${
                    physiognomy.gender === "female"
                      ? "bg-yellow-400 text-black"
                      : "bg-[#1a1a1a] border border-gray-700 text-gray-200 hover:border-yellow-400/50"
                  }`}
                >
                  Female
                </button>
              </div>
            </div>

            {/* Row: Hair + Gender-specific filter */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-gray-300 text-xs uppercase tracking-wider font-semibold">
                  Hair Style
                </label>
                <select
                  value={physiognomy.hair}
                  onChange={(e) =>
                    setPhysiognomy({
                      ...physiognomy,
                      hair: e.target.value,
                    })
                  }
                  className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg p-2.5 text-white text-sm mt-1 focus:border-yellow-400 focus:outline-none"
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
                    Makeup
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
                    <option value="none">Natural</option>
                    <option value="subtle">Subtle</option>
                    <option value="bold">Bold</option>
                    <option value="cyber">Cyber</option>
                    <option value="smoky">Smoky Eye</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label className="text-gray-300 text-xs uppercase tracking-wider font-semibold">
                    Facial Hair
                  </label>
                  <select
                    value={physiognomy.beard}
                    onChange={(e) =>
                      setPhysiognomy({
                        ...physiognomy,
                        beard: e.target.value as typeof physiognomy.beard,
                      })
                    }
                    className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg p-2.5 text-white text-sm mt-1 focus:border-yellow-400 focus:outline-none"
                  >
                    <option value="none">Clean Shaven</option>
                    <option value="stubble">Heavy Stubble</option>
                    <option value="beard">Full Beard</option>
                    <option value="mustache">Mustache</option>
                  </select>
                </div>
              )}
            </div>

            {/* Row: Skin Tone + Glasses/Accessory */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-gray-300 text-xs uppercase tracking-wider font-semibold">
                  Skin Tone
                </label>
                <select
                  value={physiognomy.skinTone}
                  onChange={(e) =>
                    setPhysiognomy({
                      ...physiognomy,
                      skinTone: e.target.value as typeof physiognomy.skinTone,
                    })
                  }
                  className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg p-2.5 text-white text-sm mt-1 focus:border-yellow-400 focus:outline-none"
                >
                  <option value="light">Light</option>
                  <option value="medium">Medium</option>
                  <option value="dark">Dark</option>
                  <option value="pale">Pale</option>
                </select>
              </div>

              {/* Male: Glasses toggle | Female: Accessory dropdown */}
              {isFemale ? (
                <div>
                  <label className="text-gray-300 text-xs uppercase tracking-wider font-semibold">
                    Accessory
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
                    <option value="none">None</option>
                    <option value="earrings">Hoop Earrings</option>
                    <option value="studs">Stud Earrings</option>
                    <option value="choker">Choker Necklace</option>
                    <option value="piercings">Nose Piercing</option>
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
                    className={`w-full p-2.5 rounded-lg font-bold text-sm transition-all ${
                      physiognomy.glasses
                        ? "bg-white text-black"
                        : "bg-[#1a1a1a] border border-gray-700 text-gray-200 hover:border-yellow-400/50"
                    }`}
                  >
                    &#128083; Glasses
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
                  className={`w-full p-2.5 rounded-lg font-bold text-sm transition-all ${
                    physiognomy.glasses
                      ? "bg-white text-black"
                      : "bg-[#1a1a1a] border border-gray-700 text-gray-200 hover:border-yellow-400/50"
                  }`}
                >
                  &#128083; Glasses
                </button>
              </div>
            )}

            {/* Terminal Alias */}
            <div className="pt-3 border-t border-gray-800">
              <label className="text-gray-300 text-xs uppercase tracking-wider font-semibold">
                Terminal Alias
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
            <span>GENERATE NEW IDENTITY</span>
          </>
        )}
      </button>

      {/* ===== ROW 3: Avatar Result ===== */}
      <div className="flex justify-center">
        {currentPFP ? (
          <div className="w-full max-w-2xl">
            <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr] gap-6 items-start">
              {/* Avatar Image */}
              <div className="space-y-3">
                <div className="rounded-2xl overflow-hidden bg-black border-2 border-yellow-400/30 shadow-2xl shadow-yellow-400/10">
                  <img
                    src={currentPFP.imageUrl}
                    alt="Generated Avatar"
                    className="w-full"
                  />
                </div>
                {/* Logo Picker */}
                <div className="rounded-xl bg-[#0d0d0d] border border-gray-800 p-3">
                  <h3 className="text-yellow-400 font-black text-xs tracking-wider mb-2 flex items-center gap-2">
                    <Stamp className="w-3.5 h-3.5" />
                    CHOOSE YOUR BADGE
                  </h3>
                  <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1 custom-scrollbar">
                    {(() => {
                      // Group logos by organization
                      const logos = brandmarksQuery.data || [];
                      const groups: Record<string, typeof logos> = {};
                      for (const logo of logos) {
                        const g = (logo as any).group || "Other";
                        if (!groups[g]) groups[g] = [];
                        groups[g].push(logo);
                      }
                      return Object.entries(groups).map(([groupName, groupLogos]) => (
                        <div key={groupName}>
                          <p className="text-gray-500 text-[9px] uppercase tracking-wider font-bold mb-1">{groupName}</p>
                          <div className="flex flex-wrap gap-1.5 mb-2">
                            {groupLogos.map((logo) => (
                              <button
                                key={logo.id}
                                onClick={() => {
                                  setSelectedLogoVariant(logo.id);
                                  applyLogoMutation.mutate({
                                    avatarUrl: currentPFP.baseImageUrl,
                                    logoId: logo.id,
                                    sessionId,
                                  });
                                }}
                                disabled={applyLogoMutation.isPending}
                                className={`w-12 h-12 rounded-lg border-2 transition-all flex items-center justify-center p-1 bg-[#1a1a1a] ${
                                  selectedLogoVariant === logo.id
                                    ? "border-yellow-400 ring-2 ring-yellow-400/30 scale-110"
                                    : "border-gray-700 hover:border-yellow-400/50"
                                }`}
                                title={logo.label}
                              >
                                <img
                                  src={(logo as any).thumbnail || logo.url}
                                  alt={logo.label}
                                  className="w-full h-full object-contain"
                                />
                              </button>
                            ))}
                          </div>
                        </div>
                      ));
                    })()}
                  </div>
                  {/* No logo option */}
                  <div className="mt-2 pt-2 border-t border-gray-800">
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
                      className={`w-full py-1.5 rounded-lg border-2 transition-all flex items-center justify-center gap-2 bg-[#1a1a1a] ${
                        selectedLogoVariant === "none"
                          ? "border-yellow-400 ring-2 ring-yellow-400/30"
                          : "border-gray-700 hover:border-yellow-400/50"
                      }`}
                      title="No Logo"
                    >
                      <span className="text-sm text-gray-500">&#8709;</span>
                      <span className="text-[10px] font-bold uppercase text-gray-500">No Badge</span>
                    </button>
                  </div>
                  {applyLogoMutation.isPending && (
                    <div className="flex items-center justify-center gap-2 mt-2">
                      <Loader2 className="w-3 h-3 animate-spin text-yellow-400" />
                      <span className="text-yellow-400/80 text-xs">Applying badge...</span>
                    </div>
                  )}
                </div>

                <div className="flex gap-3">
                  <a
                    href={currentPFP.imageUrl}
                    download={`zcash-pfp-${username || "avatar"}.png`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 bg-[#111] border border-yellow-400/40 text-yellow-400 font-bold py-2.5 rounded-xl hover:bg-yellow-400/10 transition-all text-sm text-center flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    DOWNLOAD
                  </a>
                </div>
                <div className="text-center">
                  <p className="text-gray-400 text-sm font-mono">
                    {`> ${currentPFP.username || "anon"}`} / {currentPFP.style}
                  </p>
                </div>
              </div>

              {/* Session avatars mini gallery */}
              {sessionInfo.data?.avatars && sessionInfo.data.avatars.length > 0 && (
                <div>
                  <h3 className="text-gray-400 text-xs uppercase tracking-wider font-bold mb-3">
                    Your Generated Identities
                  </h3>
                  <div className="grid grid-cols-3 gap-2">
                    {sessionInfo.data.avatars.slice(0, 9).map((avatar) => (
                      <button
                        key={avatar.id}
                        onClick={() => {
                          setCurrentPFP({
                            imageUrl: avatar.imageUrl,
                            baseImageUrl: avatar.imageUrl,
                            username: avatar.username || "anon",
                            style: avatar.style,
                          });
                          setSelectedLogoVariant(null);
                        }}
                        className={`rounded-lg overflow-hidden border transition-all ${
                          currentPFP?.imageUrl === avatar.imageUrl
                            ? "border-yellow-400 ring-2 ring-yellow-400/30"
                            : "border-gray-800 hover:border-yellow-400/50"
                        }`}
                      >
                        <img
                          src={avatar.imageUrl}
                          alt={avatar.username || "avatar"}
                          className="w-full aspect-square object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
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
              AI generation may take 10-20 seconds
            </p>
          </div>
        ) : (
          <div className="text-center text-gray-500 py-12">
            <Camera className="w-14 h-14 mx-auto mb-3 opacity-40" />
            <p className="text-base text-gray-300">Configure your identity and hit Generate</p>
            <p className="text-sm text-gray-500 mt-1">
              Each avatar is unique and AI-generated
            </p>
          </div>
        )}
      </div>

      {/* ===== ROW 4: Edit Avatar (full width, bottom) ===== */}
      <section className="rounded-xl bg-[#111] border border-gray-800 p-4 relative overflow-hidden">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-yellow-400 font-black text-sm tracking-wider flex items-center gap-2">
            <span className="text-yellow-400/60">03 //</span> EDIT AVATAR
          </h2>
          <div className="flex items-center gap-1.5">
            <Sparkles className={`w-3.5 h-3.5 ${canUseCustomPrompt ? "text-yellow-400" : "text-gray-600"}`} />
            <span className={`text-xs font-bold uppercase tracking-wider ${canUseCustomPrompt ? "text-yellow-400" : "text-gray-600"}`}>
              {canUseCustomPrompt
                ? "UNLOCKED"
                : `${3 - generationCount} MORE TO UNLOCK`}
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
                      Editing this avatar
                    </p>
                    <p className="text-gray-400 text-xs mt-0.5 leading-tight">
                      Modifications applied to this exact avatar. Choose your badge after editing.
                    </p>
                  </div>
                </div>

                {/* Edit input */}
                <div className="flex-1">
                  <label className="text-gray-300 text-xs uppercase tracking-wider font-semibold">
                    Describe what to add or change
                  </label>
                  <textarea
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder='e.g. "add earrings", "change hoodie to leather jacket", "add a scar on the cheek"'
                    rows={2}
                    maxLength={500}
                    className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg p-2.5 text-white text-sm mt-1 focus:border-yellow-400 focus:outline-none resize-none"
                  />
                  <p className="text-gray-500 text-[11px] mt-1 italic">
                    Only face, hair, expression, hoodie, and accessory changes are allowed. Choose your badge after editing.
                  </p>
                </div>

                {/* Edit button */}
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
                      <span>EDIT AVATAR</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div className="text-center py-3">
                <p className="text-gray-500 text-sm">
                  Generate an avatar first, then you can edit it here
                </p>
              </div>
            )}
          </>
        ) : (
          <div className="flex items-center gap-4 py-2">
            <div className="flex gap-1">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className={`w-8 h-1.5 rounded-full transition-all ${
                    i < generationCount
                      ? "bg-yellow-400"
                      : "bg-gray-700"
                  }`}
                />
              ))}
            </div>
            <p className="text-gray-500 text-sm">
              Generate {3 - generationCount} more avatar{3 - generationCount !== 1 ? "s" : ""} to unlock avatar editing
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
