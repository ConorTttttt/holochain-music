export type AmbientThemeClass =
  | 'theme-ocean'
  | 'theme-amber'
  | 'theme-crimson'
  | 'theme-emerald'
  | 'theme-violet'
  | 'theme-indigo'
  | 'theme-slate';

export const AMBIENT_THEME_LABELS: Record<AmbientThemeClass, string> = {
  'theme-ocean': 'Ocean',
  'theme-amber': 'Amber',
  'theme-crimson': 'Crimson',
  'theme-emerald': 'Emerald',
  'theme-violet': 'Violet',
  'theme-indigo': 'Indigo',
  'theme-slate': 'Slate',
};

function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const waveformCache = new Map<string, number[]>();

/**
 * Deterministically synthesizes a realistic musical bar waveform from a track's file_id.
 * Output amplitudes are normalized into [0.14, 1.0].
 */
export function generateWaveformPeaks(fileId: string, barCount = 96): number[] {
  const safeCount = Math.max(12, Math.min(240, Math.floor(barCount)));
  const key = `${fileId || 'default'}:${safeCount}`;
  const cached = waveformCache.get(key);
  if (cached) return cached;

  const rand = mulberry32(hashSeed(fileId || 'holochain-music-waveform'));
  const phaseA = rand() * Math.PI * 2;
  const phaseB = rand() * Math.PI * 2;
  const freqA = 2.1 + rand() * 1.9;
  const freqB = 5.5 + rand() * 4.5;
  const peakCenter1 = 0.28 + rand() * 0.14;
  const peakCenter2 = 0.62 + rand() * 0.18;

  const raw: number[] = [];
  for (let i = 0; i < safeCount; i += 1) {
    const t = i / Math.max(1, safeCount - 1);

    // Musical macro envelope: gentle intro ramp, dual chorus swells, outro taper
    const introFade = Math.min(1, t / 0.08);
    const outroFade = Math.min(1, (1 - t) / 0.09);
    const edgeEnvelope = 0.35 + 0.65 * Math.min(introFade, outroFade);

    const swell1 = Math.exp(-Math.pow((t - peakCenter1) / 0.18, 2));
    const swell2 = Math.exp(-Math.pow((t - peakCenter2) / 0.21, 2));
    const macro = 0.38 + 0.36 * swell1 + 0.42 * swell2;

    // Harmonic phrasing + rhythmic transients
    const harmonic =
      0.5 +
      0.26 * Math.sin(t * Math.PI * freqA + phaseA) +
      0.16 * Math.cos(t * Math.PI * freqB + phaseB);
    const beatAccent = i % 4 === 0 ? 0.16 : i % 2 === 0 ? 0.07 : 0;
    const jitter = (rand() - 0.5) * 0.28;

    const value = edgeEnvelope * (macro * 0.62 + harmonic * 0.38) + beatAccent + jitter;
    raw.push(Math.max(0.14, Math.min(1, value)));
  }

  // Light 3-tap smoothing while keeping punchy transients
  const smoothed = raw.map((v, idx) => {
    const prev = raw[Math.max(0, idx - 1)];
    const next = raw[Math.min(raw.length - 1, idx + 1)];
    const blended = prev * 0.16 + v * 0.68 + next * 0.16;
    return Number(Math.max(0.14, Math.min(1, blended)).toFixed(4));
  });

  if (waveformCache.size > 400) {
    waveformCache.clear();
  }
  waveformCache.set(key, smoothed);
  return smoothed;
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = Math.max(0, Math.min(255, r)) / 255;
  const gn = Math.max(0, Math.min(255, g)) / 255;
  const bn = Math.max(0, Math.min(255, b)) / 255;

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;

  if (d === 0) {
    return { h: 0, s: 0, l };
  }

  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }
  return { h: (h * 60) % 360, s, l };
}

/**
 * Maps an RGB dominant artwork colour to one of 7 curated CSP-safe CSS theme classes.
 */
export function classifyRgbToAmbientTheme(r: number, g: number, b: number): AmbientThemeClass {
  const { h, s, l } = rgbToHsl(r, g, b);
  if (s < 0.14 || l < 0.08 || l > 0.94) {
    return 'theme-slate';
  }
  if (h >= 340 || h < 18) return 'theme-crimson';
  if (h >= 18 && h < 66) return 'theme-amber';
  if (h >= 66 && h < 168) return 'theme-emerald';
  if (h >= 168 && h < 218) return 'theme-ocean';
  if (h >= 218 && h < 258) return 'theme-indigo';
  return 'theme-violet';
}

const themeCache = new Map<string, AmbientThemeClass>();

/**
 * Samples the dominant vibrant colour from a blob: artwork image using an offscreen <canvas>.
 * Returns a curated CSS class name for zero-inline-style ambient theming.
 */
export async function extractAmbientThemeFromBlobUrl(
  blobUrl: string | null | undefined,
): Promise<AmbientThemeClass> {
  if (!blobUrl || typeof document === 'undefined') {
    return 'theme-slate';
  }
  const cached = themeCache.get(blobUrl);
  if (cached) return cached;

  return new Promise<AmbientThemeClass>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 24;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve('theme-slate');
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        // Weight pixels by saturation and mid-luminance so vibrant focal colours dominate
        let weightedR = 0;
        let weightedG = 0;
        let weightedB = 0;
        let totalWeight = 0;

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 180) continue;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const { s, l } = rgbToHsl(r, g, b);
          const lumScore = 1 - Math.abs(l - 0.52) * 1.6;
          const weight = Math.max(0.05, s * s * 2.4 + Math.max(0, lumScore) * 0.45);
          weightedR += r * weight;
          weightedG += g * weight;
          weightedB += b * weight;
          totalWeight += weight;
        }

        if (totalWeight <= 0) {
          themeCache.set(blobUrl, 'theme-slate');
          resolve('theme-slate');
          return;
        }

        const theme = classifyRgbToAmbientTheme(
          weightedR / totalWeight,
          weightedG / totalWeight,
          weightedB / totalWeight,
        );
        themeCache.set(blobUrl, theme);
        resolve(theme);
      } catch {
        resolve('theme-slate');
      }
    };
    img.onerror = () => resolve('theme-slate');
    img.src = blobUrl;
  });
}
