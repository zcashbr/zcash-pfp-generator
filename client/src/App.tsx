import { useState } from 'react';
import { 
  Camera, 
  Download, 
  Cpu, 
  Users, 
  Grid, 
  Eye, 
  Shield 
} from 'lucide-react';

// --- CONFIGURATION & CONSTANTS ---
const ZCASH_YELLOW = "#F4B728";
const ZCASH_BLACK = "#000000"; 

const AVATAR_STYLES = [
  { id: 'cyberpunk', label: 'Cypherpunk', desc: 'High-tech low-life aesthetic. Privacy first.' },
  { id: 'dev', label: 'Core Dev', desc: 'Minimalist, hoodie-focused, pragmatic.' },
  { id: 'activist', label: 'Activist', desc: 'Bold, outspoken, street-art vibe.' },
  { id: 'node', label: 'Node Operator', desc: 'Industrial, hardware-focused, gritty.' },
  { id: 'maxi', label: 'Zcash Maxi', desc: 'Clean, corporate, sharp look.' }
];

const LOGOS = [
  'Zcash Core', 'Zcash Foundation', 'Shielded Labs', 'Zashi', 'ZecHub', 'Zcash Brasil', 'Free2z'
];

// --- UTILS ---
async function generateSeed(config: any) {
  const msgUint8 = new TextEncoder().encode(JSON.stringify(config));
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// Seeded random number generator
function seededRandom(seed: string, index: number = 0): number {
  const hash = seed + index.toString();
  let h = 0;
  for (let i = 0; i < hash.length; i++) {
    h = ((h << 5) - h) + hash.charCodeAt(i);
    h = h & h;
  }
  return ((h >>> 0) % 10000) / 10000;
}

// --- ASSETS ---
const ZIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="50" cy="50" r="48" fill="#F4B728" stroke="#121212" strokeWidth="2"/>
    <path d="M26 26 H74 V38 L42 62 H74 V74 H26 V62 L58 38 H26 V26 Z" fill="black"/>
    <rect x="44" y="18" width="12" height="64" fill="black"/>
  </svg>
);

const App = () => {
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('create');
  const [gallery, setGallery] = useState<any[]>([]);
  const [generationStep, setGenerationStep] = useState('');
  
  // State
  const [physiognomy, setPhysiognomy] = useState({
    style: 'cyberpunk',
    hair: 'short',
    beard: 'none',
    skinTone: 'medium',
    glasses: false
  });
  const [logo, setLogo] = useState('Zcash Core');
  const [username, setUsername] = useState('');

  // Result State
  const [currentPFP, setCurrentPFP] = useState<any>(null);

  // --- GENERATION ENGINE ---
  const generatePFP = async () => {
    setLoading(true);
    setGenerationStep('Calculating Seed...');
    
    try {
      const config = { physiognomy, logo, username };
      const seed = await generateSeed(config);

      setGenerationStep('Creating Avatar...');
      
      const finalImageData = await compositeAvatar(config, seed);

      setGenerationStep('Minting Identity...');
      const pfpData = {
        seed,
        config,
        imageUrl: finalImageData,
        createdAt: Date.now(),
      };
      
      setCurrentPFP(pfpData);
      
      // Add to gallery
      setGallery([pfpData, ...gallery.slice(0, 23)]);

    } catch (err) {
      console.error(err);
      alert("Error generating identity. Please try again.");
    } finally {
      setLoading(false);
      setGenerationStep('');
    }
  };

  // --- SKIN TONE COLORS ---
  const getSkinToneColor = (tone: string): string => {
    const tones: { [key: string]: string } = {
      light: '#f4c4a0',
      medium: '#d4a574',
      dark: '#8b6f47',
      pale: '#e8d5c4'
    };
    return tones[tone] || tones.medium;
  };

  // --- DRAW FACE FEATURES ---
  const drawFaceFeatures = (ctx: CanvasRenderingContext2D, config: any, seed: string) => {
    const centerX = 512;
    const centerY = 380;
    const faceRadius = 140;
    const skinColor = getSkinToneColor(config.physiognomy.skinTone);

    // Draw face
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.arc(centerX, centerY, faceRadius, 0, Math.PI * 2);
    ctx.fill();

    // Face outline
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;
    ctx.stroke();

    // --- EYES ---
    const eyeY = centerY - 40;
    const eyeLeftX = centerX - 50;
    const eyeRightX = centerX + 50;

    // Eye whites
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(eyeLeftX, eyeY, 20, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(eyeRightX, eyeY, 20, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pupils
    ctx.fillStyle = '#000000';
    const pupilOffsetX = seededRandom(seed, 1) * 8 - 4;
    const pupilOffsetY = seededRandom(seed, 2) * 6 - 3;
    
    ctx.beginPath();
    ctx.arc(eyeLeftX + pupilOffsetX, eyeY + pupilOffsetY, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(eyeRightX + pupilOffsetX, eyeY + pupilOffsetY, 12, 0, Math.PI * 2);
    ctx.fill();

    // Eye highlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(eyeLeftX + pupilOffsetX + 4, eyeY + pupilOffsetY - 4, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(eyeRightX + pupilOffsetX + 4, eyeY + pupilOffsetY - 4, 4, 0, Math.PI * 2);
    ctx.fill();

    // --- NOSE ---
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(centerX, centerY - 20);
    ctx.lineTo(centerX, centerY + 20);
    ctx.stroke();

    // --- MOUTH ---
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(centerX, centerY + 60, 35, 0, Math.PI, false);
    ctx.stroke();

    // --- FACIAL HAIR ---
    if (config.physiognomy.beard !== 'none') {
      ctx.fillStyle = '#3d2817';
      ctx.globalAlpha = 0.6;

      if (config.physiognomy.beard === 'stubble') {
        // Light stubble pattern
        for (let i = 0; i < 8; i++) {
          for (let j = 0; j < 6; j++) {
            const x = centerX - 60 + (i * 15);
            const y = centerY + 40 + (j * 8);
            ctx.fillRect(x + seededRandom(seed, i + j) * 4, y, 2, 2);
          }
        }
      } else if (config.physiognomy.beard === 'beard') {
        // Full beard
        ctx.beginPath();
        ctx.ellipse(centerX, centerY + 70, 80, 50, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (config.physiognomy.beard === 'mustache') {
        // Mustache
        ctx.beginPath();
        ctx.ellipse(centerX - 40, centerY + 30, 35, 18, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(centerX + 40, centerY + 30, 35, 18, -0.3, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1.0;
    }

    // --- GLASSES ---
    if (config.physiognomy.glasses) {
      ctx.strokeStyle = '#8b7355';
      ctx.lineWidth = 4;
      ctx.fillStyle = 'rgba(200, 180, 150, 0.2)';

      // Left lens
      ctx.beginPath();
      ctx.rect(centerX - 70, eyeY - 25, 40, 50);
      ctx.fill();
      ctx.stroke();

      // Right lens
      ctx.beginPath();
      ctx.rect(centerX + 30, eyeY - 25, 40, 50);
      ctx.fill();
      ctx.stroke();

      // Bridge
      ctx.beginPath();
      ctx.moveTo(centerX - 30, eyeY);
      ctx.lineTo(centerX + 30, eyeY);
      ctx.stroke();
    }
  };

  // --- DRAW HAIR ---
  const drawHair = (ctx: CanvasRenderingContext2D, config: any, seed: string) => {
    const centerX = 512;
    const centerY = 380;
    const faceRadius = 140;
    const hairColor = '#1a1a1a';

    ctx.fillStyle = hairColor;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;

    switch (config.physiognomy.hair) {
      case 'short':
        // Short crop
        ctx.beginPath();
        ctx.arc(centerX, centerY - 140, 100, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;

      case 'undercut':
        // Undercut with fade
        ctx.beginPath();
        ctx.arc(centerX, centerY - 140, 100, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Sides
        ctx.fillStyle = '#2a2a2a';
        ctx.beginPath();
        ctx.ellipse(centerX - 130, centerY - 80, 30, 80, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(centerX + 130, centerY - 80, 30, 80, -0.2, 0, Math.PI * 2);
        ctx.fill();
        break;

      case 'long':
        // Long hair
        ctx.beginPath();
        ctx.arc(centerX, centerY - 140, 110, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Long sides
        ctx.beginPath();
        ctx.ellipse(centerX - 120, centerY + 20, 50, 120, 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(centerX + 120, centerY + 20, 50, 120, -0.1, 0, Math.PI * 2);
        ctx.fill();
        break;

      case 'bald':
        // Bald - just the head
        ctx.beginPath();
        ctx.arc(centerX, centerY - 140, 100, Math.PI, Math.PI * 2);
        ctx.fillStyle = getSkinToneColor(config.physiognomy.skinTone);
        ctx.fill();
        ctx.strokeStyle = '#000000';
        ctx.stroke();
        break;

      case 'dreadlocks':
        // Dreadlocks
        ctx.beginPath();
        ctx.arc(centerX, centerY - 140, 110, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Individual locks
        for (let i = 0; i < 8; i++) {
          const angle = (Math.PI / 8) * i + Math.PI / 2;
          const startX = centerX + Math.cos(angle) * 110;
          const startY = centerY - 140 + Math.sin(angle) * 110;
          const endX = centerX + Math.cos(angle) * 200;
          const endY = centerY + Math.sin(angle) * 150;

          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 12;
          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.quadraticCurveTo(
            startX + Math.cos(angle + 0.3) * 50,
            startY + Math.sin(angle + 0.3) * 50,
            endX,
            endY
          );
          ctx.stroke();
        }
        break;

      case 'mohawk':
        // Cyber mohawk
        ctx.beginPath();
        ctx.arc(centerX, centerY - 140, 95, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Spiky top
        ctx.fillStyle = '#ff00ff';
        for (let i = 0; i < 6; i++) {
          const x = centerX - 80 + (i * 35);
          ctx.beginPath();
          ctx.moveTo(x, centerY - 240);
          ctx.lineTo(x - 15, centerY - 300);
          ctx.lineTo(x + 15, centerY - 300);
          ctx.closePath();
          ctx.fill();
        }
        break;

      case 'bob':
        // Bob cut
        ctx.beginPath();
        ctx.arc(centerX, centerY - 140, 105, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Sides
        ctx.beginPath();
        ctx.ellipse(centerX - 120, centerY - 20, 40, 100, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(centerX + 120, centerY - 20, 40, 100, -0.15, 0, Math.PI * 2);
        ctx.fill();
        break;
    }
  };

  // --- DRAW CLOTHING ---
  const drawClothing = (ctx: CanvasRenderingContext2D, config: any) => {
    const centerX = 512;
    const centerY = 380;

    // Hoodie
    ctx.fillStyle = '#1a1a1a';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;

    // Shoulders and chest
    ctx.beginPath();
    ctx.ellipse(centerX, centerY + 200, 200, 150, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hood opening
    ctx.fillStyle = '#0a0a0a';
    ctx.beginPath();
    ctx.ellipse(centerX, centerY + 100, 160, 120, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  const compositeAvatar = (config: any, seed: string) => {
    return new Promise<string>((resolve) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve('');
        return;
      }
      
      canvas.width = 1024;
      canvas.height = 1024;

      // --- LAYER 1: BACKGROUND ---
      ctx.fillStyle = "#F4B728";
      ctx.fillRect(0, 0, 1024, 1024);

      // --- LAYER 2: CLOTHING ---
      drawClothing(ctx, config);

      // --- LAYER 3: HAIR ---
      drawHair(ctx, config, seed);

      // --- LAYER 4: FACE FEATURES ---
      drawFaceFeatures(ctx, config, seed);

      // --- LAYER 5: THE RING ---
      const centerX = 512;
      const centerY = 400;
      const radius = 300;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx.strokeStyle = ZCASH_YELLOW;
      ctx.lineWidth = 16;
      ctx.stroke();

      // --- LAYER 6: BRANDING (Logo) ---
      const logoY = 850; 
      ctx.save();
      ctx.translate(centerX, logoY); 
      
      const drawTextLogo = (text: string, subtext: string | null = null, color = ZCASH_YELLOW) => {
         ctx.shadowColor = "rgba(0,0,0,0.8)";
         ctx.shadowBlur = 10;
         ctx.fillStyle = color;
         ctx.font = "900 36px 'Courier New', monospace";
         ctx.textAlign = "center";
         ctx.textBaseline = "middle";
         ctx.fillText(text.toUpperCase(), 0, 0);
         if (subtext) {
           ctx.font = "bold 16px sans-serif";
           ctx.fillStyle = "#000";
           ctx.fillText(subtext.toUpperCase(), 0, 30);
         }
         ctx.shadowBlur = 0;
      };

      if (config.logo === 'Zcash Core') {
         ctx.shadowColor = "rgba(0,0,0,0.5)";
         ctx.shadowBlur = 15;
         
         ctx.beginPath(); 
         ctx.arc(0, 0, 65, 0, Math.PI * 2); 
         ctx.fillStyle = "#F4B728"; 
         ctx.fill();
         ctx.lineWidth = 3; 
         ctx.strokeStyle = "#000000"; 
         ctx.stroke();
         
         ctx.save();
         ctx.fillStyle = "#000000";
         
         const scale = 1.0; 
         const w = 24;
         const h = 24;
         const t = 12;
         
         ctx.beginPath();
         ctx.moveTo(-w, -h);
         ctx.lineTo(w, -h);
         ctx.lineTo(w, -h + t);
         ctx.lineTo(-w + 16, h - t);
         ctx.lineTo(w, h - t);
         ctx.lineTo(w, h);
         ctx.lineTo(-w, h);
         ctx.lineTo(-w, h - t);
         ctx.lineTo(w - 16, -h + t);
         ctx.lineTo(-w, -h + t);
         ctx.closePath();
         ctx.fill();

         const vW = 12; 
         const vH = 34; 
         ctx.fillRect(-vW/2, -vH, vW, vH*2);
         
         ctx.restore();
         ctx.restore();

      } else if (config.logo === 'Zcash Foundation') {
         ctx.beginPath();
         ctx.moveTo(0, 45);
         ctx.bezierCurveTo(35, 40, 50, 10, 50, -25);
         ctx.lineTo(-50, -25);
         ctx.bezierCurveTo(-50, 10, -35, 40, 0, 45);
         ctx.closePath();
         
         ctx.fillStyle = "#000"; 
         ctx.fill();
         ctx.lineWidth = 3; 
         ctx.strokeStyle = ZCASH_YELLOW; 
         ctx.stroke();
         
         ctx.fillStyle = "#FFF";
         ctx.font = "900 36px sans-serif";
         ctx.textAlign = "center";
         ctx.textBaseline = "middle";
         ctx.fillText("ZF", 0, 0);

      } else if (config.logo === 'Shielded Labs') {
         ctx.fillStyle = "#003f5c"; 
         ctx.beginPath();
         ctx.roundRect(-55, -30, 110, 60, 10);
         ctx.fill();
         ctx.lineWidth = 2; 
         ctx.strokeStyle = "#FFF"; 
         ctx.stroke();
         
         ctx.fillStyle = "#FFF";
         ctx.font = "bold 28px sans-serif";
         ctx.textAlign = "center";
         ctx.textBaseline = "middle";
         ctx.fillText("ECC", 0, 0);

      } else if (config.logo === 'Zashi') {
         ctx.beginPath(); 
         ctx.arc(0, 0, 50, 0, Math.PI * 2); 
         ctx.fillStyle = "#1a051d"; 
         ctx.fill(); 
         ctx.lineWidth = 3; 
         ctx.strokeStyle = "#d630ff"; 
         ctx.stroke();
         
         ctx.fillStyle = "#d630ff"; 
         ctx.font = "italic 900 38px sans-serif";
         ctx.textAlign = "center"; 
         ctx.textBaseline = "middle"; 
         ctx.fillText("Z", 0, 2);
      
      } else if (config.logo === 'Zcash Brasil') {
         ctx.beginPath(); 
         ctx.arc(0, 0, 52, 0, Math.PI * 2); 
         ctx.fillStyle = "#009c3b"; 
         ctx.fill(); 
         ctx.lineWidth = 3; 
         ctx.strokeStyle = "#ffdf00"; 
         ctx.stroke(); 
         
         ctx.fillStyle = "#FFF";
         ctx.font = "bold 28px sans-serif";
         ctx.textAlign = "center";
         ctx.textBaseline = "middle";
         ctx.fillText("BR", 0, 0);

      } else if (config.logo === 'ZecHub') {
         ctx.fillStyle = "#121212";
         ctx.roundRect(-65, -30, 130, 60, 25);
         ctx.fill();
         ctx.lineWidth = 2; 
         ctx.strokeStyle = "#1ca4fc"; 
         ctx.stroke();
         ctx.fillStyle = "#1ca4fc";
         ctx.font = "bold 24px sans-serif";
         ctx.textAlign = "center";
         ctx.textBaseline = "middle";
         ctx.fillText("ZecHub", 0, 0);

      } else if (config.logo === 'Free2z') {
         ctx.fillStyle = "#000";
         ctx.fillRect(-65, -30, 130, 60);
         ctx.lineWidth = 2; 
         ctx.strokeStyle = "#b8ff00"; 
         ctx.stroke();
         
         ctx.fillStyle = "#b8ff00";
         ctx.font = "bold 32px sans-serif";
         ctx.textAlign = "center";
         ctx.textBaseline = "middle";
         ctx.fillText("f2z", 0, 0);
      } else {
         drawTextLogo(config.logo.replace('Zcash ', ''));
      }
      ctx.restore();

      // --- LAYER 7: USERNAME ---
      if (config.username) {
         ctx.save();
         ctx.translate(40, 980);
         
         ctx.fillStyle = "rgba(0,0,0,0.7)";
         ctx.fillRect(-10, -35, (config.username.length * 20) + 60, 50);

         ctx.fillStyle = ZCASH_YELLOW;
         ctx.font = "bold 32px 'Courier New', monospace";
         ctx.textAlign = "left";
         ctx.fillText(`> ${config.username}`, 0, 0);
         
         ctx.fillStyle = "#FFF";
         ctx.fillRect((config.username.length * 19) + 40, -25, 12, 32);
         ctx.restore();
      }

      resolve(canvas.toDataURL('image/jpeg', 0.90));
    });
  };

  const downloadImage = (url: string, sizeName: string) => {
    const link = document.createElement('a');
    link.download = `zcash-id-${sizeName}-${Date.now()}.jpg`;
    link.href = url;
    link.click();
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white font-sans selection:bg-[#F4B728] selection:text-black">
      {/* Navbar */}
      <nav className="border-b border-white/10 px-6 py-4 flex justify-between items-center sticky top-0 bg-[#050505]/90 backdrop-blur-md z-50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#F4B728] rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(244,183,40,0.3)]">
            <Shield className="text-black w-6 h-6" fill="black" />
          </div>
          <div>
            <h1 className="font-black text-xl tracking-tighter leading-none">ZCASH <span className="text-[#F4B728]">PFP GENERATOR</span></h1>
            <p className="text-[10px] uppercase tracking-[0.3em] text-white/40 font-bold">Community Identity</p>
          </div>
        </div>
        <div className="flex gap-2 bg-white/5 p-1 rounded-lg">
          <button 
            onClick={() => setActiveTab('create')} 
            className={`px-4 py-2 rounded-md text-xs font-bold uppercase transition-all flex items-center gap-2 ${activeTab === 'create' ? 'bg-[#F4B728] text-black shadow-lg' : 'text-white/50 hover:text-white'}`}
          >
            <Cpu className="w-4 h-4" /> Generator
          </button>
          <button 
            onClick={() => setActiveTab('gallery')} 
            className={`px-4 py-2 rounded-md text-xs font-bold uppercase transition-all flex items-center gap-2 ${activeTab === 'gallery' ? 'bg-[#F4B728] text-black shadow-lg' : 'text-white/50 hover:text-white'}`}
          >
            <Grid className="w-4 h-4" /> Ledger
          </button>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto p-4 lg:p-8">
        {activeTab === 'create' ? (
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            
            {/* CONTROLS */}
            <div className="lg:col-span-5 space-y-6">
              
              <div className="bg-[#121212] p-6 rounded-2xl border border-white/5 shadow-2xl relative overflow-hidden group">

                  {/* SECTION 1: ARCHETYPE */}
                  <div className="space-y-4 mb-8">
                    <div className="flex items-center gap-2 border-b border-white/10 pb-2">
                      <div className="w-6 h-6 mr-1">
                          <ZIcon className="w-full h-full" />
                      </div>
                      <h3 className="text-sm font-bold uppercase tracking-widest text-white/80">Archetype</h3>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        {AVATAR_STYLES.map(s => (
                          <button
                            key={s.id}
                            onClick={() => setPhysiognomy({...physiognomy, style: s.id})}
                            className={`p-3 rounded-lg border text-left transition-all group/btn ${physiognomy.style === s.id ? 'bg-[#F4B728] border-[#F4B728]' : 'bg-black/40 border-white/5 hover:border-white/20 hover:bg-white/5'}`}
                          >
                            <div className={`text-xs font-bold uppercase mb-1 ${physiognomy.style === s.id ? 'text-black' : 'text-white group-hover/btn:text-[#F4B728]'}`}>{s.label}</div>
                            <div className={`text-[9px] leading-tight ${physiognomy.style === s.id ? 'text-black/70' : 'text-white/30'}`}>{s.desc}</div>
                          </button>
                        ))}
                    </div>
                  </div>

                  {/* SECTION 2: PHYSIOGNOMY */}
                  <div className="space-y-4 mb-8">
                    <div className="flex items-center gap-2 border-b border-white/10 pb-2">
                       <div className="w-6 h-6 mr-1">
                          <ZIcon className="w-full h-full" />
                       </div>
                       <h3 className="text-sm font-bold uppercase tracking-widest text-white/80">Physiognomy</h3>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-3">
                       <div className="space-y-1">
                          <label className="text-[9px] uppercase font-bold text-white/30">Hair Style</label>
                          <select 
                              className="w-full bg-black border border-white/10 rounded-lg p-2 text-xs outline-none focus:border-[#F4B728] text-white"
                              value={physiognomy.hair}
                              onChange={e => setPhysiognomy({...physiognomy, hair: e.target.value})}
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
                       <div className="space-y-1">
                          <label className="text-[9px] uppercase font-bold text-white/30">Facial Hair</label>
                          <select 
                              className="w-full bg-black border border-white/10 rounded-lg p-2 text-xs outline-none focus:border-[#F4B728] text-white"
                              value={physiognomy.beard}
                              onChange={e => setPhysiognomy({...physiognomy, beard: e.target.value})}
                          >
                              <option value="none">Clean Shaven</option>
                              <option value="stubble">Heavy Stubble</option>
                              <option value="beard">Full Beard</option>
                              <option value="mustache">Mustache</option>
                          </select>
                       </div>
                       <div className="space-y-1">
                          <label className="text-[9px] uppercase font-bold text-white/30">Skin Tone</label>
                          <select 
                              className="w-full bg-black border border-white/10 rounded-lg p-2 text-xs outline-none focus:border-[#F4B728] text-white"
                              value={physiognomy.skinTone}
                              onChange={e => setPhysiognomy({...physiognomy, skinTone: e.target.value})}
                          >
                              <option value="light">Light</option>
                              <option value="medium">Medium</option>
                              <option value="dark">Dark</option>
                              <option value="pale">Pale</option>
                          </select>
                       </div>
                       
                       <button 
                        onClick={() => setPhysiognomy({...physiognomy, glasses: !physiognomy.glasses})}
                        className={`mt-4 rounded-lg border flex items-center justify-center gap-2 text-xs font-bold transition-all ${physiognomy.glasses ? 'bg-white text-black border-white' : 'bg-black border-white/10 text-white/50'}`}
                       >
                         <Eye className="w-3 h-3" /> Glasses
                       </button>
                    </div>
                  </div>

                  {/* SECTION 3: AFFILIATION */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 border-b border-white/10 pb-2">
                       <div className="w-6 h-6 mr-1">
                          <ZIcon className="w-full h-full" />
                       </div>
                       <h3 className="text-sm font-bold uppercase tracking-widest text-white/80">Affiliation</h3>
                    </div>

                    <div>
                       <label className="text-[9px] uppercase text-white/30 font-bold mb-2 block">Organization Patch</label>
                       <div className="flex flex-wrap gap-2">
                          {LOGOS.map(l => (
                             <button 
                                key={l}
                                onClick={() => setLogo(l)}
                                className={`px-2 py-1.5 rounded text-[10px] font-bold border transition-all ${logo === l ? 'bg-[#F4B728] text-black border-[#F4B728]' : 'bg-black text-white/50 border-white/10 hover:border-white/30'}`}
                             >
                                {l.replace('Zcash ', '')}
                             </button>
                          ))}
                       </div>
                    </div>
                    
                    <div className="pt-2">
                        <label className="text-[9px] uppercase text-white/30 font-bold mb-2 block">Terminal Alias</label>
                        <div className="relative">
                            <span className="absolute left-3 top-3 text-[#F4B728] font-mono text-sm">&gt;</span>
                            <input 
                               type="text" 
                               maxLength={15}
                               placeholder="username"
                               value={username}
                               onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                               className="w-full bg-black border border-white/10 rounded-lg pl-8 pr-4 py-3 text-sm text-[#F4B728] font-mono placeholder:text-white/20 focus:border-[#F4B728] outline-none"
                            />
                        </div>
                    </div>
                  </div>
              </div>

              <button
                onClick={generatePFP}
                disabled={loading}
                className="w-full py-4 bg-[#F4B728] text-black font-black uppercase tracking-[0.2em] text-sm rounded-xl hover:bg-[#ffc636] active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-3 shadow-[0_0_40px_rgba(244,183,40,0.15)] hover:shadow-[0_0_60px_rgba(244,183,40,0.3)] relative overflow-hidden group"
              >
                <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 pointer-events-none" />
                {loading ? (
                    <>
                        <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"/>
                        <span>PROCESSING...</span>
                    </>
                ) : (
                    <>
                        <Camera className="w-5 h-5"/>
                        <span>Generate Identity</span>
                    </>
                )}
              </button>
            </div>

            {/* PREVIEW */}
            <div className="lg:col-span-7 flex flex-col items-center">
               <div className="sticky top-24 w-full flex flex-col items-center">
                   {/* CANVAS CONTAINER */}
                   <div className="relative aspect-square w-full max-w-[600px] bg-[#090909] rounded-3xl overflow-hidden border-2 border-[#1a1a1a] shadow-2xl mb-8 group">
                     
                     {currentPFP ? (
                        <img src={currentPFP.imageUrl} className="w-full h-full object-contain animate-in fade-in duration-700" alt="PFP" />
                     ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-white/5 relative">
                           <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-20"></div>
                           <Shield className="w-48 h-48 mb-8 opacity-5" />
                           <div className="font-mono text-xs text-[#F4B728]/30 uppercase tracking-widest">System Ready</div>
                        </div>
                     )}

                     {/* LOADING OVERLAY */}
                     {loading && (
                        <div className="absolute inset-0 bg-black/95 flex flex-col items-center justify-center z-20 backdrop-blur-sm">
                           <div className="w-16 h-16 border-4 border-[#F4B728]/20 border-t-[#F4B728] rounded-full animate-spin mb-6" />
                           <div className="text-[#F4B728] text-sm font-mono font-bold animate-pulse">{generationStep || 'INITIALIZING...'}</div>
                           <div className="mt-2 text-white/30 text-[10px] font-mono tracking-widest">DO NOT CLOSE WINDOW</div>
                        </div>
                     )}
                   </div>

                   {/* ACTIONS */}
                   {currentPFP && (
                      <div className="flex flex-wrap justify-center gap-4 w-full max-w-[600px] animate-in slide-in-from-bottom-4 fade-in duration-500">
                         <button onClick={() => downloadImage(currentPFP.imageUrl, 'hd')} className="flex-1 flex items-center justify-center gap-2 px-6 py-4 bg-[#1a1a1a] rounded-xl border border-white/10 hover:border-[#F4B728] hover:bg-[#F4B728]/10 text-xs font-bold uppercase transition-all group">
                            <Download className="w-4 h-4 text-[#F4B728] group-hover:scale-110 transition-transform" /> 
                            <span>Download 1024px</span>
                         </button>
                         <button onClick={() => downloadImage(currentPFP.imageUrl, 'pfp')} className="flex-1 flex items-center justify-center gap-2 px-6 py-4 bg-[#1a1a1a] rounded-xl border border-white/10 hover:border-[#F4B728] hover:bg-[#F4B728]/10 text-xs font-bold uppercase transition-all group">
                            <Users className="w-4 h-4 text-[#F4B728] group-hover:scale-110 transition-transform" /> 
                            <span>Twitter Ready</span>
                         </button>
                      </div>
                   )}
               </div>
            </div>
          </div>
        ) : (
          /* GALLERY VIEW */
          <div className="space-y-6">
              <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold tracking-tight">Community Ledger</h2>
                  <div className="text-xs text-white/40 font-mono">{gallery.length} IDENTITIES MINTED</div>
              </div>
              
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 animate-in fade-in">
                 {gallery.map((item, idx) => (
                    <div 
                        key={idx} 
                        onClick={() => {
                          setCurrentPFP(item);
                          setActiveTab('create');
                        }}
                        className="group relative aspect-square bg-[#121212] rounded-xl overflow-hidden border border-white/5 hover:border-[#F4B728] transition-all cursor-pointer hover:shadow-[0_0_20px_rgba(244,183,40,0.2)]"
                    >
                       <img src={item.imageUrl} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" loading="lazy" alt="Avatar" />
                       <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                           <p className="text-[#F4B728] font-mono text-[10px] font-bold truncate w-full">
                               {item.config.username ? `> ${item.config.username}` : 'ANONYMOUS'}
                           </p>
                       </div>
                    </div>
                 ))}
              </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
