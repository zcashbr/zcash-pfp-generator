import React, { useState } from 'react';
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

  // --- ADVANCED FACE DRAWING ---
  const drawAdvancedFace = (ctx: CanvasRenderingContext2D, config: any, seed: string) => {
    const centerX = 512;
    const centerY = 380;
    const faceRadius = 140;
    const skinColor = getSkinToneColor(config.physiognomy.skinTone);

    // Draw face with shadow
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.arc(centerX, centerY, faceRadius, 0, Math.PI * 2);
    ctx.fill();

    // Face outline - strong black stroke
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(centerX, centerY, faceRadius, 0, Math.PI * 2);
    ctx.stroke();

    // --- EYES - DETAILED ---
    const eyeY = centerY - 45;
    const eyeLeftX = centerX - 55;
    const eyeRightX = centerX + 55;

    // Eye whites with outline
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#000000';
    
    // Left eye
    ctx.beginPath();
    ctx.ellipse(eyeLeftX, eyeY, 22, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    
    // Right eye
    ctx.beginPath();
    ctx.ellipse(eyeRightX, eyeY, 22, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pupils - larger and more expressive
    ctx.fillStyle = '#000000';
    const pupilOffsetX = seededRandom(seed, 1) * 6 - 3;
    const pupilOffsetY = seededRandom(seed, 2) * 4 - 2;
    
    ctx.beginPath();
    ctx.arc(eyeLeftX + pupilOffsetX, eyeY + pupilOffsetY, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(eyeRightX + pupilOffsetX, eyeY + pupilOffsetY, 14, 0, Math.PI * 2);
    ctx.fill();

    // Eye highlights - reflective
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(eyeLeftX + pupilOffsetX + 5, eyeY + pupilOffsetY - 5, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(eyeRightX + pupilOffsetX + 5, eyeY + pupilOffsetY - 5, 5, 0, Math.PI * 2);
    ctx.fill();

    // --- NOSE ---
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(centerX, centerY - 20);
    ctx.lineTo(centerX, centerY + 15);
    ctx.stroke();

    // Nose nostrils
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(centerX - 8, centerY + 15, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(centerX + 8, centerY + 15, 3, 0, Math.PI * 2);
    ctx.fill();

    // --- MOUTH ---
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(centerX, centerY + 65, 40, 0, Math.PI, false);
    ctx.stroke();

    // Mouth fill (lip color)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
    ctx.beginPath();
    ctx.arc(centerX, centerY + 65, 40, 0, Math.PI, false);
    ctx.fill();

    // --- FACIAL HAIR - ENHANCED ---
    if (config.physiognomy.beard !== 'none') {
      if (config.physiognomy.beard === 'stubble') {
        // Heavy stubble with texture
        ctx.fillStyle = '#5a4a3a';
        for (let i = 0; i < 12; i++) {
          for (let j = 0; j < 8; j++) {
            const x = centerX - 70 + (i * 12);
            const y = centerY + 35 + (j * 7);
            const rand = seededRandom(seed, i * 100 + j);
            if (rand > 0.3) {
              ctx.fillRect(x + rand * 3, y, 2, 2);
            }
          }
        }
      } else if (config.physiognomy.beard === 'beard') {
        // Full beard with depth
        ctx.fillStyle = '#3d2817';
        ctx.beginPath();
        ctx.ellipse(centerX, centerY + 75, 95, 60, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Beard outline
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(centerX, centerY + 75, 95, 60, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (config.physiognomy.beard === 'mustache') {
        // Styled mustache
        ctx.fillStyle = '#3d2817';
        ctx.beginPath();
        ctx.ellipse(centerX - 45, centerY + 25, 40, 20, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(centerX + 45, centerY + 25, 40, 20, -0.3, 0, Math.PI * 2);
        ctx.fill();
        
        // Mustache outline
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(centerX - 45, centerY + 25, 40, 20, 0.3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(centerX + 45, centerY + 25, 40, 20, -0.3, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // --- CYBERPUNK GLASSES/VISOR ---
    if (config.physiognomy.glasses) {
      // Visor style (like in reference image)
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 5;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';

      // Left lens
      ctx.beginPath();
      ctx.rect(centerX - 80, eyeY - 28, 45, 56);
      ctx.fill();
      ctx.stroke();

      // Right lens
      ctx.beginPath();
      ctx.rect(centerX + 35, eyeY - 28, 45, 56);
      ctx.fill();
      ctx.stroke();

      // Bridge
      ctx.beginPath();
      ctx.moveTo(centerX - 35, eyeY);
      ctx.lineTo(centerX + 35, eyeY);
      ctx.stroke();

      // Lens shine
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(centerX - 57, eyeY - 10, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(centerX + 57, eyeY - 10, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1.0;
    }
  };

  // --- ADVANCED HAIR DRAWING ---
  const drawAdvancedHair = (ctx: CanvasRenderingContext2D, config: any, seed: string) => {
    const centerX = 512;
    const centerY = 380;
    const hairColor = '#1a1a1a';

    ctx.fillStyle = hairColor;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;

    switch (config.physiognomy.hair) {
      case 'short':
        // Short crop with texture
        ctx.beginPath();
        ctx.arc(centerX, centerY - 145, 110, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Hair texture lines
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        for (let i = 0; i < 8; i++) {
          const angle = Math.PI + (Math.PI / 8) * i;
          const x1 = centerX + Math.cos(angle) * 110;
          const y1 = centerY - 145 + Math.sin(angle) * 110;
          const x2 = centerX + Math.cos(angle) * 140;
          const y2 = centerY - 145 + Math.sin(angle) * 140;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        break;

      case 'undercut':
        // Undercut with fade
        ctx.beginPath();
        ctx.arc(centerX, centerY - 145, 115, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Sides fade
        ctx.fillStyle = '#2a2a2a';
        ctx.beginPath();
        ctx.ellipse(centerX - 140, centerY - 80, 35, 95, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(centerX + 140, centerY - 80, 35, 95, -0.2, 0, Math.PI * 2);
        ctx.fill();
        
        // Outline
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(centerX - 140, centerY - 80, 35, 95, 0.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(centerX + 140, centerY - 80, 35, 95, -0.2, 0, Math.PI * 2);
        ctx.stroke();
        break;

      case 'long':
        // Long hair with volume
        ctx.beginPath();
        ctx.arc(centerX, centerY - 145, 120, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Long sides with flow
        ctx.beginPath();
        ctx.ellipse(centerX - 130, centerY + 40, 60, 140, 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(centerX + 130, centerY + 40, 60, 140, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Hair strands
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.moveTo(centerX - 130 + i * 20, centerY - 100);
          ctx.quadraticCurveTo(
            centerX - 140 + i * 20,
            centerY + 100,
            centerX - 130 + i * 20,
            centerY + 200
          );
          ctx.stroke();
        }
        break;

      case 'bald':
        // Bald - just the head
        ctx.beginPath();
        ctx.arc(centerX, centerY - 145, 110, Math.PI, Math.PI * 2);
        ctx.fillStyle = getSkinToneColor(config.physiognomy.skinTone);
        ctx.fill();
        ctx.strokeStyle = '#000000';
        ctx.stroke();
        break;

      case 'dreadlocks':
        // Dreadlocks with individual locks
        ctx.beginPath();
        ctx.arc(centerX, centerY - 145, 115, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Individual locks with volume
        for (let i = 0; i < 10; i++) {
          const angle = (Math.PI / 10) * i + Math.PI / 2;
          const startX = centerX + Math.cos(angle) * 115;
          const startY = centerY - 145 + Math.sin(angle) * 115;
          const endX = centerX + Math.cos(angle) * 220;
          const endY = centerY + Math.sin(angle) * 180;

          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 14;
          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.quadraticCurveTo(
            startX + Math.cos(angle + 0.4) * 60,
            startY + Math.sin(angle + 0.4) * 60,
            endX,
            endY
          );
          ctx.stroke();
          
          // Lock highlight
          ctx.strokeStyle = '#2a2a2a';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(startX + 3, startY + 3);
          ctx.quadraticCurveTo(
            startX + Math.cos(angle + 0.4) * 60 + 3,
            startY + Math.sin(angle + 0.4) * 60 + 3,
            endX + 3,
            endY + 3
          );
          ctx.stroke();
        }
        break;

      case 'mohawk':
        // Cyber mohawk
        ctx.beginPath();
        ctx.arc(centerX, centerY - 145, 110, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Spiky top with gradient
        ctx.fillStyle = '#ff00ff';
        for (let i = 0; i < 7; i++) {
          const x = centerX - 90 + (i * 30);
          ctx.beginPath();
          ctx.moveTo(x, centerY - 250);
          ctx.lineTo(x - 18, centerY - 320);
          ctx.lineTo(x + 18, centerY - 320);
          ctx.closePath();
          ctx.fill();
          
          // Spike outline
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        break;

      case 'bob':
        // Bob cut with style
        ctx.beginPath();
        ctx.arc(centerX, centerY - 145, 115, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Sides with curve
        ctx.beginPath();
        ctx.ellipse(centerX - 130, centerY - 10, 50, 120, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(centerX + 130, centerY - 10, 50, 120, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
    }
  };

  // --- ADVANCED CLOTHING DRAWING ---
  const drawAdvancedClothing = (ctx: CanvasRenderingContext2D, config: any) => {
    const centerX = 512;
    const centerY = 380;

    // Hoodie/Jacket body
    ctx.fillStyle = '#1a1a1a';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;

    // Main body
    ctx.beginPath();
    ctx.ellipse(centerX, centerY + 210, 220, 160, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Shoulders detail
    ctx.beginPath();
    ctx.ellipse(centerX - 180, centerY + 150, 50, 80, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(centerX + 180, centerY + 150, 50, 80, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hood opening
    ctx.fillStyle = '#0a0a0a';
    ctx.beginPath();
    ctx.ellipse(centerX, centerY + 100, 175, 140, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hoodie strings
    ctx.strokeStyle = '#F4B728';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(centerX - 60, centerY + 140);
    ctx.quadraticCurveTo(centerX - 80, centerY + 200, centerX - 100, centerY + 280);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(centerX + 60, centerY + 140);
    ctx.quadraticCurveTo(centerX + 80, centerY + 200, centerX + 100, centerY + 280);
    ctx.stroke();

    // Chest detail/zipper
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(centerX, centerY + 100);
    ctx.lineTo(centerX, centerY + 300);
    ctx.stroke();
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
      drawAdvancedClothing(ctx, config);

      // --- LAYER 3: HAIR ---
      drawAdvancedHair(ctx, config, seed);

      // --- LAYER 4: FACE FEATURES ---
      drawAdvancedFace(ctx, config, seed);

      // --- LAYER 5: THE RING ---
      const centerX = 512;
      const centerY = 400;
      const radius = 310;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 8;
      ctx.stroke();
      
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius - 8, 0, Math.PI * 2);
      ctx.strokeStyle = ZCASH_YELLOW;
      ctx.lineWidth = 4;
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
         ctx.fillStyle = "#F4B728";
         ctx.fill();
         ctx.strokeStyle = "#000000";
         ctx.lineWidth = 2;
         ctx.stroke();
         drawTextLogo("F");
      } else if (config.logo === 'Shielded Labs') {
         ctx.beginPath();
         ctx.moveTo(-30, -40);
         ctx.lineTo(30, -40);
         ctx.lineTo(30, 0);
         ctx.bezierCurveTo(30, 40, 0, 60, 0, 60);
         ctx.bezierCurveTo(0, 60, -30, 40, -30, 0);
         ctx.closePath();
         ctx.fillStyle = "#F4B728";
         ctx.fill();
         ctx.strokeStyle = "#000000";
         ctx.lineWidth = 2;
         ctx.stroke();
         drawTextLogo("S", null, "#000000");
      } else if (config.logo === 'Zashi') {
         ctx.beginPath();
         ctx.arc(0, 0, 50, 0, Math.PI * 2);
         ctx.fillStyle = "#F4B728";
         ctx.fill();
         ctx.strokeStyle = "#000000";
         ctx.lineWidth = 2;
         ctx.stroke();
         drawTextLogo("Z", null, "#000000");
      } else {
         drawTextLogo(config.logo.split(' ')[0].substring(0, 1));
      }

      ctx.restore();

      // --- LAYER 7: USERNAME ---
      if (config.username) {
        ctx.save();
        ctx.fillStyle = "#000000";
        ctx.font = "bold 24px 'Courier New', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.shadowColor = "rgba(255, 255, 255, 0.5)";
        ctx.shadowBlur = 8;
        ctx.fillText("> " + config.username, centerX, 950);
        ctx.restore();
      }

      const imageData = canvas.toDataURL('image/png');
      resolve(imageData);
    });
  };

  // --- UI COMPONENTS ---
  return (
    <div className="min-h-screen bg-black text-white font-sans">
      {/* Header */}
      <header className="border-b border-yellow-400 bg-black">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-yellow-400 rounded-lg flex items-center justify-center">
              <span className="text-black font-black text-lg">Z</span>
            </div>
            <div>
              <h1 className="text-2xl font-black text-yellow-400">ZCASH PFP GENERATOR</h1>
              <p className="text-xs text-gray-400">COMMUNITY IDENTITY</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab('create')}
              className={`px-4 py-2 rounded font-bold transition ${
                activeTab === 'create'
                  ? 'bg-yellow-400 text-black'
                  : 'bg-gray-800 text-yellow-400 border border-yellow-400'
              }`}
            >
              ⚙ GENERATOR
            </button>
            <button
              onClick={() => setActiveTab('gallery')}
              className={`px-4 py-2 rounded font-bold transition ${
                activeTab === 'gallery'
                  ? 'bg-yellow-400 text-black'
                  : 'bg-gray-800 text-yellow-400 border border-yellow-400'
              }`}
            >
              📋 LEDGER
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {activeTab === 'create' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Left Panel - Controls */}
            <div className="space-y-6">
              {/* Archetype Selection */}
              <section className="border border-yellow-400 p-6 rounded-lg bg-gray-900">
                <h2 className="text-lg font-black text-yellow-400 mb-4 flex items-center gap-2">
                  <span>⚡</span> ARCHETYPE
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  {AVATAR_STYLES.map((style) => (
                    <button
                      key={style.id}
                      onClick={() => setPhysiognomy({ ...physiognomy, style: style.id })}
                      className={`p-3 rounded text-left transition border-2 ${
                        physiognomy.style === style.id
                          ? 'bg-yellow-400 text-black border-yellow-400'
                          : 'bg-gray-800 text-white border-gray-700 hover:border-yellow-400'
                      }`}
                    >
                      <div className="font-bold">{style.label}</div>
                      <div className="text-xs opacity-75">{style.desc}</div>
                    </button>
                  ))}
                </div>
              </section>

              {/* Physiognomy */}
              <section className="border border-yellow-400 p-6 rounded-lg bg-gray-900">
                <h2 className="text-lg font-black text-yellow-400 mb-4 flex items-center gap-2">
                  <span>🧬</span> PHYSIOGNOMY
                </h2>
                
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-bold text-gray-400 block mb-2">HAIR STYLE</label>
                    <select
                      value={physiognomy.hair}
                      onChange={(e) => setPhysiognomy({ ...physiognomy, hair: e.target.value })}
                      className="w-full bg-gray-800 border border-gray-700 text-white p-2 rounded font-mono"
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
                    <label className="text-sm font-bold text-gray-400 block mb-2">FACIAL HAIR</label>
                    <select
                      value={physiognomy.beard}
                      onChange={(e) => setPhysiognomy({ ...physiognomy, beard: e.target.value })}
                      className="w-full bg-gray-800 border border-gray-700 text-white p-2 rounded font-mono"
                    >
                      <option value="none">Clean Shaven</option>
                      <option value="stubble">Heavy Stubble</option>
                      <option value="beard">Full Beard</option>
                      <option value="mustache">Mustache</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-sm font-bold text-gray-400 block mb-2">SKIN TONE</label>
                    <select
                      value={physiognomy.skinTone}
                      onChange={(e) => setPhysiognomy({ ...physiognomy, skinTone: e.target.value })}
                      className="w-full bg-gray-800 border border-gray-700 text-white p-2 rounded font-mono"
                    >
                      <option value="light">Light</option>
                      <option value="medium">Medium</option>
                      <option value="dark">Dark</option>
                      <option value="pale">Pale</option>
                    </select>
                  </div>

                  <button
                    onClick={() => setPhysiognomy({ ...physiognomy, glasses: !physiognomy.glasses })}
                    className={`w-full p-2 rounded font-bold transition border-2 ${
                      physiognomy.glasses
                        ? 'bg-white text-black border-white'
                        : 'bg-gray-800 text-white border-gray-700 hover:border-white'
                    }`}
                  >
                    👓 Glasses
                  </button>
                </div>
              </section>

              {/* Affiliation */}
              <section className="border border-yellow-400 p-6 rounded-lg bg-gray-900">
                <h2 className="text-lg font-black text-yellow-400 mb-4 flex items-center gap-2">
                  <span>🏢</span> AFFILIATION
                </h2>
                <div className="grid grid-cols-3 gap-2">
                  {LOGOS.map((l) => (
                    <button
                      key={l}
                      onClick={() => setLogo(l)}
                      className={`p-2 rounded text-xs font-bold transition border-2 ${
                        logo === l
                          ? 'bg-yellow-400 text-black border-yellow-400'
                          : 'bg-gray-800 text-white border-gray-700 hover:border-yellow-400'
                      }`}
                    >
                      {l.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </section>

              {/* Username */}
              <section className="border border-yellow-400 p-6 rounded-lg bg-gray-900">
                <label className="text-sm font-bold text-gray-400 block mb-2">TERMINAL ALIAS</label>
                <input
                  type="text"
                  placeholder="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-gray-800 border border-gray-700 text-white p-2 rounded font-mono"
                />
              </section>

              {/* Generate Button */}
              <button
                onClick={generatePFP}
                disabled={loading}
                className="w-full bg-yellow-400 text-black font-black py-3 rounded-lg hover:bg-yellow-300 transition disabled:opacity-50"
              >
                {loading ? `${generationStep}...` : '⚡ GENERATE IDENTITY'}
              </button>
            </div>

            {/* Right Panel - Preview */}
            <div className="flex flex-col items-center justify-center">
              {currentPFP ? (
                <div className="w-full max-w-md space-y-4">
                  <div className="border-4 border-yellow-400 rounded-lg overflow-hidden bg-black">
                    <img src={currentPFP.imageUrl} alt="Avatar" className="w-full" />
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        const link = document.createElement('a');
                        link.href = currentPFP.imageUrl;
                        link.download = `${username || 'avatar'}-1024px.png`;
                        link.click();
                      }}
                      className="flex-1 bg-gray-800 text-yellow-400 font-bold py-2 rounded border border-yellow-400 hover:bg-yellow-400 hover:text-black transition"
                    >
                      📥 DOWNLOAD 1024PX
                    </button>
                    <button className="flex-1 bg-gray-800 text-yellow-400 font-bold py-2 rounded border border-yellow-400 hover:bg-yellow-400 hover:text-black transition">
                      🐦 TWITTER READY
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center text-gray-500 py-20">
                  <p className="text-lg font-mono">SYSTEM READY</p>
                  <p className="text-sm">Configure your identity and generate</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          // Gallery Tab
          <div>
            <h2 className="text-2xl font-black text-yellow-400 mb-6">Community Ledger</h2>
            <p className="text-gray-400 mb-6">{gallery.length} IDENTITIES MINTED</p>
            {gallery.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {gallery.map((item, idx) => (
                  <div key={idx} className="border-2 border-yellow-400 rounded-lg overflow-hidden hover:shadow-lg hover:shadow-yellow-400 transition">
                    <img src={item.imageUrl} alt={item.config.username} className="w-full aspect-square object-cover" />
                    <div className="bg-gray-900 p-2 text-center">
                      <p className="text-xs font-mono text-yellow-400 truncate">{`> ${item.config.username}`}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center text-gray-500 py-20">
                <p>No identities minted yet</p>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
