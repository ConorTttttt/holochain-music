interface ArtworkPalette {
  bgStart: string;
  bgEnd: string;
  accentA: string;
  accentB: string;
  highlight: string;
  motif: 'waves' | 'monolith' | 'rings' | 'prism' | 'botanical' | 'horizon';
  code: string;
}

const KNOWN_ARTWORKS: Record<string, ArtworkPalette> = {
  'a1010101010101010101010101010101': {
    bgStart: '#081b26',
    bgEnd: '#0f3847',
    accentA: '#38bdf8',
    accentB: '#2dd4bf',
    highlight: '#e0f7fa',
    motif: 'waves',
    code: 'HM-01',
  },
  'b2020202020202020202020202020202': {
    bgStart: '#171311',
    bgEnd: '#2e2219',
    accentA: '#f59e0b',
    accentB: '#d97706',
    highlight: '#fef3c7',
    motif: 'monolith',
    code: 'HM-02',
  },
  'c3030303030303030303030303030303': {
    bgStart: '#130f26',
    bgEnd: '#271c4a',
    accentA: '#a78bfa',
    accentB: '#60a5fa',
    highlight: '#ede9fe',
    motif: 'rings',
    code: 'HM-03',
  },
  'd4040404040404040404040404040404': {
    bgStart: '#0d1924',
    bgEnd: '#1e3242',
    accentA: '#fb923c',
    accentB: '#38bdf8',
    highlight: '#ffedd5',
    motif: 'prism',
    code: 'HM-04',
  },
  'e5050505050505050505050505050505': {
    bgStart: '#0a1f1c',
    bgEnd: '#173b35',
    accentA: '#34d399',
    accentB: '#5eead4',
    highlight: '#d1fae5',
    motif: 'botanical',
    code: 'HM-05',
  },
  'f6060606060606060606060606060606': {
    bgStart: '#1d161b',
    bgEnd: '#352430',
    accentA: '#f472b6',
    accentB: '#fbbf24',
    highlight: '#fce7f3',
    motif: 'horizon',
    code: 'HM-06',
  },
};

function paletteFromAlbumId(albumId: string): ArtworkPalette {
  if (KNOWN_ARTWORKS[albumId]) {
    return KNOWN_ARTWORKS[albumId];
  }
  const seed = parseInt(albumId.slice(0, 6), 16) || 1;
  const hue = seed % 360;
  const motifs: ArtworkPalette['motif'][] = [
    'waves',
    'monolith',
    'rings',
    'prism',
    'botanical',
    'horizon',
  ];
  return {
    bgStart: `hsl(${hue}, 38%, 11%)`,
    bgEnd: `hsl(${(hue + 28) % 360}, 34%, 20%)`,
    accentA: `hsl(${(hue + 14) % 360}, 78%, 62%)`,
    accentB: `hsl(${(hue + 52) % 360}, 72%, 58%)`,
    highlight: `hsl(${hue}, 60%, 92%)`,
    motif: motifs[seed % motifs.length],
    code: `HM-${albumId.slice(0, 2).toUpperCase()}`,
  };
}

export async function generateMockArtworkPngBlob(albumId: string): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const p = paletteFromAlbumId(albumId);

  // Base atmospheric gradient
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, p.bgStart);
  bg.addColorStop(1, p.bgEnd);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Soft directional luminance glow
  const glow = ctx.createRadialGradient(size * 0.72, size * 0.28, 12, size * 0.65, size * 0.35, size * 0.78);
  glow.addColorStop(0, p.accentA);
  glow.addColorStop(0.45, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  // Motif artwork
  ctx.save();
  if (p.motif === 'waves') {
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      const baseY = 120 + i * 24;
      for (let x = 0; x <= size; x += 12) {
        const y = baseY + Math.sin(x * 0.015 + i * 0.45) * (24 + i * 1.4) + Math.cos(x * 0.008 - i) * 10;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = i % 2 === 0 ? p.accentA : p.accentB;
      ctx.globalAlpha = 0.2 + (i / 14) * 0.55;
      ctx.lineWidth = i === 7 ? 3.5 : 1.75;
      ctx.stroke();
    }
  } else if (p.motif === 'monolith') {
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = p.bgStart;
    ctx.fillRect(92, 84, 184, 344);
    ctx.strokeStyle = p.accentA;
    ctx.lineWidth = 2;
    ctx.strokeRect(92, 84, 184, 344);

    const beam = ctx.createLinearGradient(220, 60, 440, 440);
    beam.addColorStop(0, p.accentA);
    beam.addColorStop(1, p.accentB);
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(276, 118);
    ctx.lineTo(426, 198);
    ctx.lineTo(426, 396);
    ctx.lineTo(276, 428);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = p.highlight;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(276, 256, 78, 0, Math.PI * 2);
    ctx.stroke();
  } else if (p.motif === 'rings') {
    for (let r = 34; r <= 230; r += 22) {
      ctx.beginPath();
      ctx.arc(size * 0.5, size * 0.5, r, 0, Math.PI * 2);
      ctx.strokeStyle = r % 44 === 34 ? p.accentA : p.accentB;
      ctx.globalAlpha = Math.max(0.14, 0.78 - r / 320);
      ctx.lineWidth = r === 122 ? 4 : 1.75;
      ctx.stroke();
    }
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = p.highlight;
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, 16, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.motif === 'prism') {
    ctx.globalAlpha = 0.75;
    const grad = ctx.createLinearGradient(60, 420, 460, 80);
    grad.addColorStop(0, p.accentB);
    grad.addColorStop(0.55, p.accentA);
    grad.addColorStop(1, p.highlight);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(256, 68);
    ctx.lineTo(432, 392);
    ctx.lineTo(80, 392);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = 0.88;
    ctx.fillStyle = p.bgStart;
    ctx.beginPath();
    ctx.moveTo(256, 134);
    ctx.lineTo(372, 356);
    ctx.lineTo(140, 356);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = p.highlight;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.5;
    for (let y = 160; y <= 440; y += 28) {
      ctx.beginPath();
      ctx.moveTo(44, y);
      ctx.lineTo(468, y);
      ctx.stroke();
    }
  } else if (p.motif === 'botanical') {
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.translate(size * 0.5, size * 0.52);
      ctx.rotate((i * Math.PI) / 4);
      ctx.beginPath();
      ctx.ellipse(0, -88, 36, 118, 0, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? p.accentA : p.accentB;
      ctx.globalAlpha = 0.24;
      ctx.fill();
      ctx.strokeStyle = p.highlight;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // horizon
    const sun = ctx.createRadialGradient(size * 0.5, size * 0.46, 10, size * 0.5, size * 0.46, 140);
    sun.addColorStop(0, p.highlight);
    sun.addColorStop(0.45, p.accentB);
    sun.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.46, 136, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = p.bgStart;
    ctx.globalAlpha = 0.92;
    ctx.fillRect(0, size * 0.56, size, size * 0.44);

    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = p.accentA;
      ctx.globalAlpha = 0.65 - i * 0.065;
      const y = size * 0.57 + i * 20;
      const w = 320 - i * 24;
      ctx.fillRect((size - w) / 2, y, w, Math.max(2, 7 - i * 0.6));
    }
  }
  ctx.restore();

  // Subtle architectural border & catalog mark
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, size - 48, size - 48);

  ctx.fillStyle = 'rgba(255,255,255,0.52)';
  ctx.font = '600 16px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(p.code, 42, 56);
  ctx.fillText('24-BIT PCM', size - 144, 56);
  ctx.restore();

  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}
