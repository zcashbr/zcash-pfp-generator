import { useState, useCallback } from 'react';
import { Camera } from 'lucide-react';

// --- CONFIGURATION & CONSTANTS ---
const ZCASH_YELLOW = "#F4B728";

const AVATAR_STYLES = [
  { id: 'cyberpunk', label: 'Cypherpunk', desc: 'High-tech low-life aesthetic. Privacy first.' },
  { id: 'dev', label: 'Core Dev', desc: 'Minimalist, hoodie-focused, pragmatic.' },
  { id: 'activist', label: 'Activist', desc: 'Bold, outspoken, street-art vibe.' },
  { id: 'node', label: 'Node Operator', desc: 'Industrial, hardware-focused, gritty.' },
  { id: 'maxi', label: 'Zcash Maxi', desc: 'Clean, corporate, sharp look.' }
];

const LOGOS = [
  'Core', 'Foundation', 'Shielded Labs', 'Zashi', 'ZecHub', 'Brasil', 'Free2z'
];

// --- PRE-GENERATED AI AVATAR DATABASE ---
// Each avatar has tags describing its characteristics for matching
interface AvatarEntry {
  url: string;
  style: string;
  hair: string;
  skin: string;
  glasses: boolean;
  beard: string;
  tags: string[];
}

const AVATAR_DB: AvatarEntry[] = [
  {
    url: 'https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/rLDLqsMdlSGPJKQX.png',
    style: 'cyberpunk', hair: 'short', skin: 'light', glasses: true, beard: 'none',
    tags: ['short', 'light', 'glasses', 'cyberpunk', 'clean']
  },
  {
    url: 'https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/DVhFVguGsVkuryDg.png',
    style: 'cyberpunk', hair: 'dreadlocks', skin: 'dark', glasses: true, beard: 'stubble',
    tags: ['dreadlocks', 'dark', 'glasses', 'cyberpunk', 'stubble']
  },
  {
    url: 'https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/zdhDqFyAlexxZeiu.png',
    style: 'dev', hair: 'undercut', skin: 'medium', glasses: false, beard: 'none',
    tags: ['undercut', 'medium', 'noglasses', 'dev', 'clean']
  },
  {
    url: 'https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/OkHlAdBOMtIsXEcx.png',
    style: 'activist', hair: 'long', skin: 'dark', glasses: false, beard: 'beard',
    tags: ['long', 'dark', 'noglasses', 'activist', 'beard']
  },
  {
    url: 'https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/HJqpNfhiihjyvkRt.png',
    style: 'node', hair: 'mohawk', skin: 'medium', glasses: true, beard: 'none',
    tags: ['mohawk', 'medium', 'glasses', 'node', 'clean']
  },
  {
    url: 'https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/MXozBKVmukTJueBL.png',
    style: 'maxi', hair: 'short', skin: 'pale', glasses: false, beard: 'none',
    tags: ['short', 'pale', 'noglasses', 'maxi', 'clean']
  },
  {
    url: 'https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/ngfTSHuimpwpNJWm.png',
    style: 'cyberpunk', hair: 'bald', skin: 'dark', glasses: true, beard: 'stubble',
    tags: ['bald', 'dark', 'visor', 'cyberpunk', 'stubble']
  },
  {
    url: 'https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/XKvSkfZLeULpDsyJ.png',
    style: 'activist', hair: 'bob', skin: 'medium', glasses: true, beard: 'none',
    tags: ['bob', 'medium', 'glasses', 'activist', 'clean']
  },
  {
    url: 'https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/mfLMJlOGfFgoPHuU.png',
    style: 'node', hair: 'short', skin: 'dark', glasses: false, beard: 'beard',
    tags: ['short', 'dark', 'noglasses', 'node', 'beard']
  },
  {
    url: 'https://files.manuscdn.com/user_upload_by_module/session_file/310419663029140207/YEYEpdgpZCcPqOqg.png',
    style: 'dev', hair: 'long', skin: 'light', glasses: true, beard: 'mustache',
    tags: ['long', 'light', 'glasses', 'dev', 'mustache']
  },
];

// --- AVATAR MATCHING ALGORITHM ---
// Scores each pre-generated avatar against the user's selected filters
// and returns the best match
function findBestAvatar(config: {
  style: string;
  hair: string;
  skinTone: string;
  glasses: boolean;
  beard: string;
}): AvatarEntry {
  let bestScore = -1;
  let bestAvatar = AVATAR_DB[0];

  for (const avatar of AVATAR_DB) {
    let score = 0;

    // Style match (highest priority - 10 points)
    if (avatar.style === config.style) score += 10;

    // Hair match (8 points)
    if (avatar.hair === config.hair) score += 8;

    // Skin tone match (6 points)
    if (avatar.skin === config.skinTone) score += 6;

    // Glasses match (5 points)
    if (avatar.glasses === config.glasses) score += 5;

    // Beard match (4 points)
    if (avatar.beard === config.beard) score += 4;
    // Partial beard match (2 points)
    else if (
      (avatar.beard !== 'none' && config.beard !== 'none') ||
      (avatar.beard === 'none' && config.beard === 'none')
    ) score += 2;

    if (score > bestScore) {
      bestScore = score;
      bestAvatar = avatar;
    }
  }

  return bestAvatar;
}

// --- SEED GENERATION ---
async function generateSeed(config: any) {
  const msgUint8 = new TextEncoder().encode(JSON.stringify(config));
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// --- COMPOSITE AVATAR ---
// Since CDN images have CORS restrictions, we use the image URL directly
// and create an overlay canvas for the username/logo badges only
async function compositeAvatar(
  config: { physiognomy: any; logo: string; username: string },
  _seed: string
): Promise<{ baseUrl: string; overlayDataUrl: string }> {
  const bestAvatar = findBestAvatar(config.physiognomy);

  // Create overlay canvas for badges only
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Draw organization logo badge at bottom center
  const logoX = 512;
  const logoY = 880;
  const logoR = 42;

  // Logo circle background
  ctx.fillStyle = '#000000';
  ctx.strokeStyle = ZCASH_YELLOW;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(logoX, logoY, logoR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner circle
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(logoX, logoY, logoR - 6, 0, Math.PI * 2);
  ctx.stroke();

  // Z symbol
  ctx.fillStyle = ZCASH_YELLOW;
  ctx.font = 'bold 38px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Z', logoX, logoY + 2);

  // Vertical line through Z
  ctx.strokeStyle = ZCASH_YELLOW;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(logoX, logoY - 16);
  ctx.lineTo(logoX, logoY + 16);
  ctx.stroke();

  // Draw username at bottom
  if (config.username) {
    ctx.font = 'bold 28px "Courier New", monospace';
    const textWidth = ctx.measureText(`> ${config.username}`).width;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillRect(512 - textWidth / 2 - 20, 945, textWidth + 40, 45);
    ctx.fillStyle = ZCASH_YELLOW;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`> ${config.username}`, 512, 968);
  }

  // Draw organization name badge (top-right corner)
  if (config.logo) {
    const badgeText = config.logo.toUpperCase();
    ctx.font = 'bold 14px "Courier New", monospace';
    const badgeWidth = ctx.measureText(badgeText).width;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
    const bx = 1024 - badgeWidth - 40;
    const by = 30;
    ctx.beginPath();
    ctx.roundRect(bx, by, badgeWidth + 30, 32, 16);
    ctx.fill();
    ctx.strokeStyle = ZCASH_YELLOW;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = ZCASH_YELLOW;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, bx + (badgeWidth + 30) / 2, by + 16);
  }

  return { baseUrl: bestAvatar.url, overlayDataUrl: canvas.toDataURL('image/png') };
}

// ============ MAIN APP COMPONENT ============
const App = () => {
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('create');
  const [gallery, setGallery] = useState<any[]>([]);
  const [generationStep, setGenerationStep] = useState('');

  const [physiognomy, setPhysiognomy] = useState({
    style: 'cyberpunk',
    hair: 'short',
    beard: 'none',
    skinTone: 'medium',
    glasses: false
  });
  const [logo, setLogo] = useState('Core');
  const [username, setUsername] = useState('');
  const [currentPFP, setCurrentPFP] = useState<any>(null);

  const generatePFP = useCallback(async () => {
    setLoading(true);
    setGenerationStep('Calculating Seed...');

    try {
      const config = { physiognomy, logo, username };
      const seed = await generateSeed(config);

      setGenerationStep('Matching Avatar...');
      await new Promise(r => setTimeout(r, 300));

      setGenerationStep('Compositing Identity...');
      const result = await compositeAvatar(config, seed);

      setGenerationStep('Minting Identity...');
      await new Promise(r => setTimeout(r, 200));

      const pfpData = {
        seed,
        config,
        baseUrl: result.baseUrl,
        overlayDataUrl: result.overlayDataUrl,
        createdAt: Date.now(),
      };

      setCurrentPFP(pfpData);
      setGallery(prev => [pfpData, ...prev.slice(0, 23)]);
    } catch (err) {
      console.error(err);
      alert("Error generating identity. Please try again.");
    } finally {
      setLoading(false);
      setGenerationStep('');
    }
  }, [physiognomy, logo, username]);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      {/* Header */}
      <header className="border-b border-yellow-500/30 bg-[#0a0a0a] px-4 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-yellow-400 rounded-lg flex items-center justify-center shadow-lg shadow-yellow-400/20">
              <span className="text-black font-black text-xl">Z</span>
            </div>
            <div>
              <h1 className="text-xl font-black tracking-wider">
                <span className="text-yellow-400">ZCASH</span>{' '}
                <span className="text-white italic">PFP GENERATOR</span>
              </h1>
              <p className="text-[10px] tracking-[0.3em] text-gray-500 uppercase">Community Identity</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab('create')}
              className={`px-5 py-2 text-sm font-bold rounded-md transition-all ${
                activeTab === 'create'
                  ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20'
                  : 'border border-gray-700 text-gray-400 hover:border-yellow-400 hover:text-yellow-400'
              }`}
            >
              &#9881; GENERATOR
            </button>
            <button
              onClick={() => setActiveTab('gallery')}
              className={`px-5 py-2 text-sm font-bold rounded-md transition-all ${
                activeTab === 'gallery'
                  ? 'bg-yellow-400 text-black shadow-lg shadow-yellow-400/20'
                  : 'border border-gray-700 text-gray-400 hover:border-yellow-400 hover:text-yellow-400'
              }`}
            >
              &#9783; LEDGER
            </button>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-7xl mx-auto p-6">
        {activeTab === 'create' ? (
          <div className="grid grid-cols-1 lg:grid-cols-[480px_1fr] gap-8">
            {/* Controls */}
            <div className="space-y-5">
              {/* Archetype */}
              <section className="rounded-xl bg-[#111] border border-gray-800 p-5">
                <h2 className="text-yellow-400 font-black text-sm tracking-wider mb-4 flex items-center gap-2">
                  <span className="text-yellow-400/60">01 //</span> ARCHETYPE
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  {AVATAR_STYLES.map(style => (
                    <button
                      key={style.id}
                      onClick={() => setPhysiognomy({ ...physiognomy, style: style.id })}
                      className={`p-3 rounded-lg text-left text-sm transition-all ${
                        physiognomy.style === style.id
                          ? 'bg-yellow-400 text-black ring-2 ring-yellow-300'
                          : 'bg-[#1a1a1a] border border-gray-800 text-gray-300 hover:border-yellow-400/50'
                      }`}
                    >
                      <div className="font-bold text-xs uppercase">{style.label}</div>
                      <div className="text-[11px] mt-0.5 opacity-70">{style.desc}</div>
                    </button>
                  ))}
                </div>
              </section>

              {/* Physiognomy */}
              <section className="rounded-xl bg-[#111] border border-gray-800 p-5">
                <h2 className="text-yellow-400 font-black text-sm tracking-wider mb-4 flex items-center gap-2">
                  <span className="text-yellow-400/60">02 //</span> PHYSIOGNOMY
                </h2>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-gray-500 text-[10px] uppercase tracking-wider font-bold">Hair Style</label>
                      <select
                        value={physiognomy.hair}
                        onChange={(e) => setPhysiognomy({ ...physiognomy, hair: e.target.value })}
                        className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg p-2.5 text-white text-sm mt-1 focus:border-yellow-400 focus:outline-none"
                      >
                        <option value="short">Short Crop</option>
                        <option value="undercut">Undercut</option>
                        <option value="long">Long Hair</option>
                        <option value="bald">Bald / Shaved</option>
                        <option value="dreadlocks">Dreadlocks</option>
                        <option value="mohawk">Cyber Mohawk</option>
                        <option value="bob">Bob Cut</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-gray-500 text-[10px] uppercase tracking-wider font-bold">Facial Hair</label>
                      <select
                        value={physiognomy.beard}
                        onChange={(e) => setPhysiognomy({ ...physiognomy, beard: e.target.value })}
                        className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg p-2.5 text-white text-sm mt-1 focus:border-yellow-400 focus:outline-none"
                      >
                        <option value="none">Clean Shaven</option>
                        <option value="stubble">Heavy Stubble</option>
                        <option value="beard">Full Beard</option>
                        <option value="mustache">Mustache</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-gray-500 text-[10px] uppercase tracking-wider font-bold">Skin Tone</label>
                      <select
                        value={physiognomy.skinTone}
                        onChange={(e) => setPhysiognomy({ ...physiognomy, skinTone: e.target.value })}
                        className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg p-2.5 text-white text-sm mt-1 focus:border-yellow-400 focus:outline-none"
                      >
                        <option value="light">Light</option>
                        <option value="medium">Medium</option>
                        <option value="dark">Dark</option>
                        <option value="pale">Pale</option>
                      </select>
                    </div>
                    <div className="flex items-end">
                      <button
                        onClick={() => setPhysiognomy({ ...physiognomy, glasses: !physiognomy.glasses })}
                        className={`w-full p-2.5 rounded-lg font-bold text-sm transition-all ${
                          physiognomy.glasses
                            ? 'bg-white text-black'
                            : 'bg-[#1a1a1a] border border-gray-700 text-gray-400 hover:border-yellow-400/50'
                        }`}
                      >
                        &#128083; Glasses
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* Anonymity Layer */}
              <section className="rounded-xl bg-[#111] border border-gray-800 p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gray-800 flex items-center justify-center">
                      <span className="text-gray-400 text-sm">&#128065;</span>
                    </div>
                    <div>
                      <div className="text-white font-bold text-sm uppercase">Anonymity Layer</div>
                      <div className="text-gray-500 text-[11px]">Add privacy bar over eyes</div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      if (physiognomy.style === 'cyberpunk' && !physiognomy.glasses) {
                        setPhysiognomy({ ...physiognomy, glasses: true });
                      }
                    }}
                    className="w-12 h-6 rounded-full bg-gray-700 relative transition-all"
                  >
                    <div className="w-5 h-5 rounded-full bg-gray-400 absolute top-0.5 left-0.5 transition-all" />
                  </button>
                </div>
              </section>

              {/* Affiliation */}
              <section className="rounded-xl bg-[#111] border border-gray-800 p-5">
                <h2 className="text-yellow-400 font-black text-sm tracking-wider mb-4 flex items-center gap-2">
                  <span className="text-yellow-400/60">03 //</span> AFFILIATION
                </h2>
                <label className="text-gray-500 text-[10px] uppercase tracking-wider font-bold">Organization Patch</label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {LOGOS.map(l => (
                    <button
                      key={l}
                      onClick={() => setLogo(l)}
                      className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                        logo === l
                          ? 'bg-yellow-400 text-black'
                          : 'bg-[#1a1a1a] border border-gray-700 text-gray-400 hover:border-yellow-400/50'
                      }`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </section>

              {/* Username + Generate */}
              <section className="rounded-xl bg-[#111] border border-gray-800 p-5">
                <label className="text-gray-500 text-[10px] uppercase tracking-wider font-bold">Terminal Alias</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="username"
                  className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg p-2.5 text-white text-sm mt-1 focus:border-yellow-400 focus:outline-none"
                />
              </section>

              <button
                onClick={generatePFP}
                disabled={loading}
                className="w-full bg-yellow-400 text-black font-black py-3.5 rounded-xl hover:bg-yellow-300 disabled:opacity-50 transition-all text-sm tracking-wider shadow-lg shadow-yellow-400/20"
              >
                {loading ? `\u26A1 ${generationStep}...` : '\u26A1 GENERATE IDENTITY'}
              </button>
            </div>

            {/* Avatar Preview */}
            <div className="flex flex-col items-center justify-start lg:sticky lg:top-6">
              {currentPFP ? (
                <div className="space-y-4 w-full max-w-[560px]">
                  <div className="rounded-2xl overflow-hidden bg-black border-2 border-yellow-400/30 shadow-2xl shadow-yellow-400/10 relative">
                    <img src={currentPFP.baseUrl} alt="Avatar" className="w-full" />
                    <img src={currentPFP.overlayDataUrl} alt="" className="absolute inset-0 w-full h-full pointer-events-none" />
                  </div>
                  <div className="flex gap-3">
                    <button
                      onClick={() => {
                        const link = document.createElement('a');
                        link.href = currentPFP.baseUrl;
                        link.download = `zcash-pfp-${username || 'avatar'}.png`;
                        link.target = '_blank';
                        link.click();
                      }}
                      className="flex-1 bg-[#111] border border-yellow-400/40 text-yellow-400 font-bold py-2.5 rounded-xl hover:bg-yellow-400/10 transition-all text-sm"
                    >
                      &#128229; DOWNLOAD 1024PX
                    </button>
                    <button
                      onClick={() => {
                        const link = document.createElement('a');
                        link.href = currentPFP.baseUrl;
                        link.download = `zcash-pfp-${username || 'avatar'}-twitter.png`;
                        link.target = '_blank';
                        link.click();
                      }}
                      className="flex-1 bg-[#111] border border-yellow-400/40 text-yellow-400 font-bold py-2.5 rounded-xl hover:bg-yellow-400/10 transition-all text-sm"
                    >
                      &#128038; TWITTER READY
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center text-gray-600 py-20">
                  <Camera className="w-16 h-16 mx-auto mb-4 opacity-30" />
                  <p className="text-sm">Generate an identity to see preview</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div>
            <h2 className="text-2xl font-black italic mb-2">
              <span className="text-yellow-400">Community</span> Ledger
            </h2>
            <p className="text-gray-500 text-sm mb-6">{gallery.length} IDENTITIES MINTED</p>
            {gallery.length === 0 ? (
              <p className="text-gray-600 text-center py-20">No identities minted yet. Go to Generator to create one.</p>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {gallery.map((pfp, idx) => (
                  <div key={idx} className="rounded-xl overflow-hidden bg-[#111] border border-gray-800 hover:border-yellow-400/50 transition-all hover:shadow-lg hover:shadow-yellow-400/10">
                    <div className="relative">
                      <img src={pfp.baseUrl} alt={pfp.config.username} className="w-full" />
                      <img src={pfp.overlayDataUrl} alt="" className="absolute inset-0 w-full h-full pointer-events-none" />
                    </div>
                    <div className="p-2 text-center text-xs text-yellow-400 font-bold font-mono">
                      {`> ${pfp.config.username || 'anon'}`}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
