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

  // --- PROFESSIONAL FACE DRAWING ---
  const drawProfessionalFace = (ctx: CanvasRenderingContext2D, config: any, seed: string) => {
    const centerX = 512;
    const centerY = 380;
    const faceRadius = 145;
    const skinColor = getSkinToneColor(config.physiognomy.skinTone);

    // Draw face - main shape
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.arc(centerX, centerY, faceRadius, 0, Math.PI * 2);
    ctx.fill();

    // Face outline - strong black stroke
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(centerX, centerY, faceRadius, 0, Math.PI * 2);
    ctx.stroke();

    // --- EARS ---
    ctx.fillStyle = skinColor;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;
    
    // Left ear
    ctx.beginPath();
    ctx.ellipse(centerX - 160, centerY - 20, 35, 60, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    
    // Right ear
    ctx.beginPath();
    ctx.ellipse(centerX + 160, centerY - 20, 35, 60, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // --- EYES - PROFESSIONAL ---
    const eyeY = centerY - 50;
    const eyeLeftX = centerX - 60;
    const eyeRightX = centerX + 60;

    // Eye whites with outline
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#000000';
    
    // Left eye
    ctx.beginPath();
    ctx.ellipse(eyeLeftX, eyeY, 28, 38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    
    // Right eye
    ctx.beginPath();
    ctx.ellipse(eyeRightX, eyeY, 28, 38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pupils - large and expressive
    ctx.fillStyle = '#000000';
    const pupilOffsetX = seededRandom(seed, 1) * 8 - 4;
    const pupilOffsetY = seededRandom(seed, 2) * 6 - 3;
    
    ctx.beginPath();
    ctx.arc(eyeLeftX + pupilOffsetX, eyeY + pupilOffsetY, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(eyeRightX + pupilOffsetX, eyeY + pupilOffsetY, 16, 0, Math.PI * 2);
    ctx.fill();

    // Eye highlights - reflective and bright
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(eyeLeftX + pupilOffsetX + 6, eyeY + pupilOffsetY - 6, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(eyeRightX + pupilOffsetX + 6, eyeY + pupilOffsetY - 6, 6, 0, Math.PI * 2);
    ctx.fill();

    // --- EYEBROWS ---
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    
    // Left eyebrow
    ctx.beginPath();
    ctx.arc(eyeLeftX - 5, eyeY - 45, 35, 0.2, Math.PI - 0.2, false);
    ctx.stroke();
    
    // Right eyebrow
    ctx.beginPath();
    ctx.arc(eyeRightX + 5, eyeY - 45, 35, Math.PI + 0.2, Math.PI * 2 - 0.2, false);
    ctx.stroke();

    // --- NOSE ---
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(centerX, centerY - 15);
    ctx.lineTo(centerX, centerY + 20);
    ctx.stroke();

    // Nose nostrils
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(centerX - 10, centerY + 20, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(centerX + 10, centerY + 20, 4, 0, Math.PI * 2);
    ctx.fill();

    // --- MOUTH ---
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(centerX, centerY + 75, 45, 0, Math.PI, false);
    ctx.stroke();

    // Mouth fill (lip color)
    ctx.fillStyle = 'rgba(139, 69, 19, 0.2)';
    ctx.beginPath();
    ctx.arc(centerX, centerY + 75, 45, 0, Math.PI, false);
    ctx.fill();

    // --- FACIAL HAIR - PROFESSIONAL ---
    if (config.physiognomy.beard !== 'none') {
      if (config.physiognomy.beard === 'stubble') {
        // Heavy stubble with realistic texture
        ctx.fillStyle = '#5a4a3a';
        for (let i = 0; i < 14; i++) {
          for (let j = 0; j < 10; j++) {
            const x = centerX - 80 + (i * 11);
            const y = centerY + 35 + (j * 6);
            const rand = seededRandom(seed, i * 100 + j);
            if (rand > 0.35) {
              ctx.fillRect(x + rand * 2, y, 2.5, 2.5);
            }
          }
        }
      } else if (config.physiognomy.beard === 'beard') {
        // Full beard with depth and texture
        ctx.fillStyle = '#3d2817';
        ctx.beginPath();
        ctx.ellipse(centerX, centerY + 80, 100, 65, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Beard outline
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(centerX, centerY + 80, 100, 65, 0, 0, Math.PI * 2);
        ctx.stroke();
        
        // Beard texture
        ctx.strokeStyle = '#2a1810';
        ctx.lineWidth = 1;
        for (let i = 0; i < 20; i++) {
          const angle = (Math.PI / 20) * i;
          const x1 = centerX + Math.cos(angle) * 50;
          const y1 = centerY + 80 + Math.sin(angle) * 40;
          const x2 = centerX + Math.cos(angle) * 95;
          const y2 = centerY + 80 + Math.sin(angle) * 60;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      } else if (config.physiognomy.beard === 'mustache') {
        // Styled mustache
        ctx.fillStyle = '#3d2817';
        ctx.beginPath();
        ctx.ellipse(centerX - 50, centerY + 28, 45, 22, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(centerX + 50, centerY + 28, 45, 22, -0.3, 0, Math.PI * 2);
        ctx.fill();
        
        // Mustache outline
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(centerX - 50, centerY + 28, 45, 22, 0.3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(centerX + 50, centerY + 28, 45, 22, -0.3, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // --- PROFESSIONAL GLASSES ---
    if (config.physiognomy.glasses) {
      // Metallic frame style
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 6;
      ctx.fillStyle = 'rgba(100, 100, 100, 0.15)';

      // Left lens
      ctx.beginPath();
      ctx.ellipse(eyeLeftX - 5, eyeY - 5, 38, 42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Right lens
      ctx.beginPath();
      ctx.ellipse(eyeRightX + 5, eyeY - 5, 38, 42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bridge
      ctx.beginPath();
      ctx.moveTo(eyeLeftX + 33, eyeY);
      ctx.lineTo(eyeRightX - 33, eyeY);
      ctx.stroke();

      // Lens shine - reflective
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.arc(eyeLeftX - 15, eyeY - 20, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(eyeRightX + 15, eyeY - 20, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1.0;

      // Temple arms
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(eyeLeftX - 40, eyeY - 5);
      ctx.quadraticCurveTo(eyeLeftX - 80, eyeY + 20, eyeLeftX - 100, eyeY + 60);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(eyeRightX + 40, eyeY - 5);
      ctx.quadraticCurveTo(eyeRightX + 80, eyeY + 20, eyeRightX + 100, eyeY + 60);
      ctx.stroke();
    }
  };

  // --- PROFESSIONAL HAIR DRAWING ---
  const drawProfessionalHair = (ctx: CanvasRenderingContext2D, config: any, seed: string) => {
    const centerX = 512;
    const centerY = 380;
    const hairColor = '#1a1a1a';

    ctx.fillStyle = hairColor;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;

    switch (config.physiognomy.hair) {
      case 'short':
        // Short crop with texture
        ctx.beginPath();
        ctx.arc(centerX, centerY - 150, 120, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Hair texture lines
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        for (let i = 0; i < 10; i++) {
          const angle = Math.PI + (Math.PI / 10) * i;
          const x1 = centerX + Math.cos(angle) * 120;
          const y1 = centerY - 150 + Math.sin(angle) * 120;
          const x2 = centerX + Math.cos(angle) * 155;
          const y2 = centerY - 150 + Math.sin(angle) * 155;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        break;

      case 'undercut':
        // Undercut with fade and volume on top
        ctx.beginPath();
        ctx.arc(centerX, centerY - 150, 125, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Sides fade - shorter
        ctx.fillStyle = '#2a2a2a';
        ctx.beginPath();
        ctx.ellipse(centerX - 150, centerY - 70, 40, 110, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(centerX + 150, centerY - 70, 40, 110, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;

      case 'long':
        // Long hair with volume and flow
        ctx.beginPath();
        ctx.arc(centerX, centerY - 150, 130, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Long sides with flow
        ctx.beginPath();
        ctx.ellipse(centerX - 140, centerY + 60, 70, 160, 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(centerX + 140, centerY + 60, 70, 160, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Hair strands for flow
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 3;
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.moveTo(centerX - 140 + i * 25, centerY - 100);
          ctx.quadraticCurveTo(
            centerX - 150 + i * 25,
            centerY + 120,
            centerX - 140 + i * 25,
            centerY + 240
          );
          ctx.stroke();
        }
        break;

      case 'bald':
        // Bald - just the head
        ctx.beginPath();
        ctx.arc(centerX, centerY - 150, 120, Math.PI, Math.PI * 2);
        ctx.fillStyle = getSkinToneColor(config.physiognomy.skinTone);
        ctx.fill();
        ctx.strokeStyle = '#000000';
        ctx.stroke();
        break;

      case 'dreadlocks':
        // Dreadlocks with individual locks and volume
        ctx.beginPath();
        ctx.arc(centerX, centerY - 150, 125, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Individual locks with volume
        for (let i = 0; i < 12; i++) {
          const angle = (Math.PI / 12) * i + Math.PI / 2;
          const startX = centerX + Math.cos(angle) * 125;
          const startY = centerY - 150 + Math.sin(angle) * 125;
          const endX = centerX + Math.cos(angle) * 240;
          const endY = centerY + 100 + Math.sin(angle) * 200;

          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 16;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.quadraticCurveTo(
            startX + Math.cos(angle + 0.5) * 80,
            startY + Math.sin(angle + 0.5) * 80,
            endX,
            endY
          );
          ctx.stroke();
          
          // Lock highlight
          ctx.strokeStyle = '#2a2a2a';
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.moveTo(startX + 4, startY + 4);
          ctx.quadraticCurveTo(
            startX + Math.cos(angle + 0.5) * 80 + 4,
            startY + Math.sin(angle + 0.5) * 80 + 4,
            endX + 4,
            endY + 4
          );
          ctx.stroke();
        }
        break;

      case 'mohawk':
        // Cyber mohawk with style
        ctx.beginPath();
        ctx.arc(centerX, centerY - 150, 120, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Spiky top with gradient effect
        ctx.fillStyle = '#1a1a1a';
        for (let i = 0; i < 8; i++) {
          const x = centerX - 100 + (i * 30);
          ctx.beginPath();
          ctx.moveTo(x, centerY - 260);
          ctx.lineTo(x - 20, centerY - 340);
          ctx.lineTo(x + 20, centerY - 340);
          ctx.closePath();
          ctx.fill();
          
          // Spike outline
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 3;
          ctx.stroke();
        }
        break;

      case 'bob':
        // Bob cut with style and volume
        ctx.beginPath();
        ctx.arc(centerX, centerY - 150, 125, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Sides with curve
        ctx.beginPath();
        ctx.ellipse(centerX - 140, centerY + 10, 60, 140, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(centerX + 140, centerY + 10, 60, 140, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
    }
  };

  // --- PROFESSIONAL CLOTHING DRAWING ---
  const drawProfessionalClothing = (ctx: CanvasRenderingContext2D, config: any) => {
    const centerX = 512;
    const centerY = 380;

    // Hoodie/Jacket body
    ctx.fillStyle = '#1a1a1a';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 5;

    // Main body
    ctx.beginPath();
    ctx.moveTo(centerX - 160, centerY + 140);
    ctx.quadraticCurveTo(centerX - 180, centerY + 280, centerX - 120, centerY + 380);
    ctx.lineTo(centerX + 120, centerY + 380);
    ctx.quadraticCurveTo(centerX + 180, centerY + 280, centerX + 160, centerY + 140);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hoodie hood
    ctx.beginPath();
    ctx.arc(centerX, centerY - 50, 155, 0.3, Math.PI - 0.3);
    ctx.lineTo(centerX + 155 * Math.cos(Math.PI - 0.3), centerY - 50 + 155 * Math.sin(Math.PI - 0.3));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hood outline
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(centerX, centerY - 50, 155, 0.3, Math.PI - 0.3);
    ctx.stroke();

    // Hoodie drawstrings
    ctx.strokeStyle = ZCASH_YELLOW;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    
    // Left drawstring
    ctx.beginPath();
    ctx.moveTo(centerX - 40, centerY + 70);
    ctx.quadraticCurveTo(centerX - 80, centerY + 120, centerX - 100, centerY + 160);
    ctx.stroke();
    
    // Right drawstring
    ctx.beginPath();
    ctx.moveTo(centerX + 40, centerY + 70);
    ctx.quadraticCurveTo(centerX + 80, centerY + 120, centerX + 100, centerY + 160);
    ctx.stroke();

    // Hoodie zipper/opening
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(centerX, centerY + 70);
    ctx.lineTo(centerX, centerY + 140);
    ctx.stroke();

    // Chest pocket area
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(centerX - 30, centerY + 180, 60, 50);
    ctx.stroke();

    // Shoulder details
    ctx.strokeStyle = '#2a2a2a';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(centerX - 160 + i * 80, centerY + 140);
      ctx.lineTo(centerX - 160 + i * 80, centerY + 200);
      ctx.stroke();
    }
  };

  // --- COMPOSITE AVATAR ---
  async function compositeAvatar(config: any, seed: string): Promise<string> {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d')!;

    // Background - Zcash Yellow
    ctx.fillStyle = ZCASH_YELLOW;
    ctx.fillRect(0, 0, 1024, 1024);

    // Draw layers in order
    drawProfessionalClothing(ctx, config);
    drawProfessionalHair(ctx, config, seed);
    drawProfessionalFace(ctx, config, seed);

    // --- AFFILIATION LOGO ---
    const logoRadius = 50;
    const logoX = 512;
    const logoY = 680;

    // Logo circle background
    ctx.fillStyle = ZCASH_YELLOW;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(logoX, logoY, logoRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Z Logo
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 60px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Z', logoX, logoY);

    // --- OUTER RING ---
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(512, 380, 280, 0, Math.PI * 2);
    ctx.stroke();

    // --- USERNAME ---
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 28px Courier New';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`> ${config.username || 'anon'}`, 512, 750);

    return canvas.toDataURL('image/png');
  }

  // --- RENDER ---
  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <div className="border-b border-yellow-400 bg-black p-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-yellow-400 rounded-lg flex items-center justify-center">
              <span className="text-black font-black text-xl">Z</span>
            </div>
            <div>
              <h1 className="text-2xl font-black text-yellow-400">ZCASH PFP GENERATOR</h1>
              <p className="text-xs text-gray-400">COMMUNITY IDENTITY</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab('create')}
              className={`px-4 py-2 font-bold rounded ${
                activeTab === 'create'
                  ? 'bg-yellow-400 text-black'
                  : 'border border-yellow-400 text-yellow-400'
              }`}
            >
              ⚙ GENERATOR
            </button>
            <button
              onClick={() => setActiveTab('gallery')}
              className={`px-4 py-2 font-bold rounded ${
                activeTab === 'gallery'
                  ? 'bg-yellow-400 text-black'
                  : 'border border-yellow-400 text-yellow-400'
              }`}
            >
              📋 LEDGER
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto p-6">
        {activeTab === 'create' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Controls */}
            <div className="space-y-6">
              {/* Archetype Selection */}
              <div className="border border-yellow-400 rounded-lg p-4 bg-gray-900">
                <h2 className="text-yellow-400 font-black text-lg mb-4">⚡ ARCHETYPE</h2>
                <div className="grid grid-cols-2 gap-3">
                  {AVATAR_STYLES.map(style => (
                    <button
                      key={style.id}
                      onClick={() => setPhysiognomy({ ...physiognomy, style: style.id })}
                      className={`p-3 rounded text-left text-sm ${
                        physiognomy.style === style.id
                          ? 'bg-yellow-400 text-black'
                          : 'border border-gray-600 text-gray-300 hover:border-yellow-400'
                      }`}
                    >
                      <div className="font-bold">{style.label}</div>
                      <div className="text-xs">{style.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Physiognomy */}
              <div className="border border-yellow-400 rounded-lg p-4 bg-gray-900">
                <h2 className="text-yellow-400 font-black text-lg mb-4">🧬 PHYSIOGNOMY</h2>
                
                <div className="space-y-3">
                  <div>
                    <label className="text-gray-400 text-sm">HAIR STYLE</label>
                    <select
                      value={physiognomy.hair}
                      onChange={(e) => setPhysiognomy({ ...physiognomy, hair: e.target.value })}
                      className="w-full bg-gray-800 border border-gray-600 rounded p-2 text-white"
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
                    <label className="text-gray-400 text-sm">FACIAL HAIR</label>
                    <select
                      value={physiognomy.beard}
                      onChange={(e) => setPhysiognomy({ ...physiognomy, beard: e.target.value })}
                      className="w-full bg-gray-800 border border-gray-600 rounded p-2 text-white"
                    >
                      <option value="none">Clean Shaven</option>
                      <option value="stubble">Heavy Stubble</option>
                      <option value="beard">Full Beard</option>
                      <option value="mustache">Mustache</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-gray-400 text-sm">SKIN TONE</label>
                    <select
                      value={physiognomy.skinTone}
                      onChange={(e) => setPhysiognomy({ ...physiognomy, skinTone: e.target.value })}
                      className="w-full bg-gray-800 border border-gray-600 rounded p-2 text-white"
                    >
                      <option value="light">Light</option>
                      <option value="medium">Medium</option>
                      <option value="dark">Dark</option>
                      <option value="pale">Pale</option>
                    </select>
                  </div>

                  <button
                    onClick={() => setPhysiognomy({ ...physiognomy, glasses: !physiognomy.glasses })}
                    className={`w-full p-2 rounded font-bold ${
                      physiognomy.glasses
                        ? 'bg-white text-black'
                        : 'border border-gray-600 text-gray-300'
                    }`}
                  >
                    👓 Glasses
                  </button>
                </div>
              </div>

              {/* Affiliation */}
              <div className="border border-yellow-400 rounded-lg p-4 bg-gray-900">
                <h2 className="text-yellow-400 font-black text-lg mb-4">🏛️ AFFILIATION</h2>
                <div className="grid grid-cols-2 gap-2">
                  {LOGOS.map(l => (
                    <button
                      key={l}
                      onClick={() => setLogo(l)}
                      className={`p-2 rounded text-xs font-bold ${
                        logo === l
                          ? 'bg-yellow-400 text-black'
                          : 'border border-gray-600 text-gray-300'
                      }`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>

              {/* Username */}
              <div className="border border-yellow-400 rounded-lg p-4 bg-gray-900">
                <label className="text-gray-400 text-sm">TERMINAL ALIAS</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="username"
                  className="w-full bg-gray-800 border border-gray-600 rounded p-2 text-white mt-2"
                />
              </div>

              {/* Generate Button */}
              <button
                onClick={generatePFP}
                disabled={loading}
                className="w-full bg-yellow-400 text-black font-black py-3 rounded hover:bg-yellow-300 disabled:opacity-50"
              >
                {loading ? `⚡ ${generationStep}...` : '⚡ GENERATE IDENTITY'}
              </button>
            </div>

            {/* Avatar Preview */}
            <div className="flex flex-col items-center justify-center">
              {currentPFP ? (
                <div className="space-y-4 w-full">
                  <div className="border-4 border-yellow-400 rounded-lg overflow-hidden bg-black">
                    <img src={currentPFP.imageUrl} alt="Avatar" className="w-full" />
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        const link = document.createElement('a');
                        link.href = currentPFP.imageUrl;
                        link.download = `zcash-pfp-${username}.png`;
                        link.click();
                      }}
                      className="flex-1 bg-gray-800 border border-yellow-400 text-yellow-400 font-bold py-2 rounded hover:bg-gray-700"
                    >
                      📥 DOWNLOAD 1024PX
                    </button>
                    <button className="flex-1 bg-gray-800 border border-yellow-400 text-yellow-400 font-bold py-2 rounded hover:bg-gray-700">
                      🐦 TWITTER READY
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center text-gray-500">
                  <Camera className="w-16 h-16 mx-auto mb-4 opacity-50" />
                  <p>Generate an identity to see preview</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div>
            <h2 className="text-2xl font-black text-yellow-400 mb-6">Community Ledger</h2>
            <p className="text-gray-400 mb-4">{gallery.length} IDENTITIES MINTED</p>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {gallery.map((pfp, idx) => (
                <div key={idx} className="border-2 border-yellow-400 rounded-lg overflow-hidden bg-black hover:shadow-lg hover:shadow-yellow-400 transition">
                  <img src={pfp.imageUrl} alt={pfp.config.username} className="w-full" />
                  <div className="p-2 text-center text-sm text-yellow-400 font-bold">
                    {`> ${pfp.config.username}`}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;
