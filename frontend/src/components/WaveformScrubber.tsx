import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { clampSeekFrame, formatFrames } from '../utils/musicLogic';

interface WaveformScrubberProps {
  fileId: string | null;
  displayedFrame: number;
  totalFrames: number;
  sampleRate: number;
  disabled?: boolean;
  variant?: 'player' | 'inline' | 'focus';
  label?: string;
  onSeekFrame: (frame: number) => void;
}

function drawRoundedBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
) {
  if (h <= 0 || w <= 0) return;
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
}

export function WaveformScrubber({
  fileId,
  displayedFrame,
  totalFrames,
  sampleRate,
  disabled = false,
  variant = 'player',
  label = 'Playback position',
  onSeekFrame,
}: WaveformScrubberProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [size, setSize] = useState({ width: 320, height: variant === 'focus' ? 68 : variant === 'inline' ? 28 : 34 });
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);
  const [dragRatio, setDragRatio] = useState<number | null>(null);
  const draggingRef = useRef(false);

  const barCount = variant === 'focus' ? 112 : variant === 'inline' ? 64 : 88;
  const peaks = useMemo(
    () => Array<number>(barCount).fill(0.3),
    [barCount],
  );

  // Observe container width for crisp HiDPI rendering
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const updateSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize((prev) =>
          Math.abs(prev.width - rect.width) > 0.5 || Math.abs(prev.height - rect.height) > 0.5
            ? { width: rect.width, height: rect.height }
            : prev,
        );
      }
    };

    updateSize();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateSize);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  const liveProgress =
    totalFrames > 0 ? Math.max(0, Math.min(1, displayedFrame / totalFrames)) : 0;
  const effectiveProgress = dragRatio !== null ? dragRatio : liveProgress;

  // Render waveform, played/unplayed contrast, hover preview, and canvas-drawn timestamp tooltip
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(80, Math.floor(size.width));
    const height = Math.max(22, Math.floor(size.height));

    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const styles = getComputedStyle(canvas);
    const accent =
      styles.getPropertyValue('--hm-wave-played').trim() ||
      styles.getPropertyValue('--hm-accent').trim() ||
      '#22d3ee';
    const unplayedCol =
      styles.getPropertyValue('--hm-wave-unplayed').trim() || 'rgba(255, 255, 255, 0.18)';
    const hoverCol =
      styles.getPropertyValue('--hm-wave-hover').trim() || 'rgba(255, 255, 255, 0.45)';
    const textCol = styles.getPropertyValue('--hm-text').trim() || '#f3f5f8';
    const surfaceCol = styles.getPropertyValue('--hm-surface').trim() || '#171b24';
    const borderCol = styles.getPropertyValue('--hm-border').trim() || 'rgba(255, 255, 255, 0.07)';

    const count = peaks.length;
    const gap = variant === 'inline' ? 1.5 : 2;
    const barWidth = Math.max(1.6, (width - gap * (count - 1)) / count);
    const isDual = variant !== 'inline';
    const baselineY = isDual ? Math.round(height * 0.68) : height - 2;
    const topMax = isDual ? baselineY - (variant === 'focus' ? 14 : 6) : height - 4;
    const bottomMax = isDual ? height - baselineY - 3 : 0;

    // Subtle horizon line for SoundCloud silhouette
    if (isDual) {
      ctx.fillStyle = borderCol;
      ctx.globalAlpha = 1;
      ctx.fillRect(0, baselineY, width, 1);
    }

    const isHoveringCanvas = !disabled && hoverRatio !== null;

    for (let i = 0; i < count; i += 1) {
      const ratio = (i + 0.5) / count;
      const x = i * (barWidth + gap);
      const amp = peaks[i];
      const upperH = Math.max(2, amp * topMax);
      const lowerH = isDual ? Math.max(1.5, amp * bottomMax * 0.9) : 0;

      const isPlayed = !disabled && ratio <= effectiveProgress;
      const isHoverBetween =
        isHoveringCanvas &&
        hoverRatio !== null &&
        ((hoverRatio > effectiveProgress && ratio > effectiveProgress && ratio <= hoverRatio) ||
          (hoverRatio < effectiveProgress && ratio >= hoverRatio && ratio <= effectiveProgress));

      if (isPlayed) {
        ctx.fillStyle = accent;
        ctx.globalAlpha = isHoverBetween ? 0.68 : 1;
      } else if (isHoverBetween) {
        ctx.fillStyle = hoverCol;
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = isHoveringCanvas ? hoverCol : unplayedCol;
        ctx.globalAlpha = disabled ? 0.45 : isHoveringCanvas ? 0.62 : 1;
      }

      drawRoundedBar(ctx, x, baselineY - upperH, barWidth, upperH, 1.5);

      if (isDual) {
        ctx.globalAlpha = isPlayed ? 0.34 : isHoverBetween ? 0.45 : 0.45;
        drawRoundedBar(ctx, x, baselineY + 1.5, barWidth, lowerH, 1.2);
      }
    }

    ctx.globalAlpha = 1;

    // Active playhead hairline
    if (!disabled && totalFrames > 0) {
      const playheadX = Math.max(1, Math.min(width - 1, effectiveProgress * width));
      ctx.fillStyle = textCol;
      ctx.globalAlpha = 0.88;
      ctx.fillRect(playheadX - 0.75, 2, 1.5, height - 4);
      ctx.globalAlpha = 1;
    }

    // Hover preview cursor & canvas-drawn timestamp tooltip (zero inline styles!)
    const activePreviewRatio = dragRatio !== null ? dragRatio : hoverRatio;
    if (!disabled && activePreviewRatio !== null && totalFrames > 0 && sampleRate > 0) {
      const cursorX = Math.max(1, Math.min(width - 1, activePreviewRatio * width));
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.9;
      ctx.fillRect(cursorX - 0.75, 0, 1.5, height);
      ctx.globalAlpha = 1;

      const previewFrame = clampSeekFrame(activePreviewRatio * totalFrames, totalFrames);
      const timeText = formatFrames(previewFrame, sampleRate);
      ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      const textWidth = ctx.measureText(timeText).width;
      const pillW = textWidth + 10;
      const pillH = 16;
      const pillX = Math.max(2, Math.min(width - pillW - 2, cursorX - pillW / 2));
      const pillY = 1;

      ctx.fillStyle = surfaceCol;
      ctx.globalAlpha = 0.96;
      drawRoundedBar(ctx, pillX, pillY, pillW, pillH, 4);
      ctx.globalAlpha = 1;

      ctx.strokeStyle = accent;
      ctx.lineWidth = 1;
      ctx.strokeRect(pillX + 0.5, pillY + 0.5, pillW - 1, pillH - 1);

      ctx.fillStyle = textCol;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(timeText, pillX + pillW / 2, pillY + pillH / 2 + 0.5);
    }
  }, [peaks, size, effectiveProgress, hoverRatio, dragRatio, disabled, totalFrames, sampleRate, variant]);

  const computeRatioFromClientX = useCallback((clientX: number): number => {
    const canvas = canvasRef.current;
    if (!canvas) return 0;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  }, []);

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (disabled || totalFrames <= 0) return;
    e.stopPropagation();
    const ratio = computeRatioFromClientX(e.clientX);
    draggingRef.current = true;
    setDragRatio(ratio);
    setHoverRatio(ratio);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (disabled || totalFrames <= 0) return;
    const ratio = computeRatioFromClientX(e.clientX);
    setHoverRatio(ratio);
    if (draggingRef.current) {
      setDragRatio(ratio);
    }
  };

  const commitSeekFromPointer = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    const ratio = computeRatioFromClientX(e.clientX);
    setDragRatio(null);
    if (totalFrames > 0) {
      onSeekFrame(clampSeekFrame(ratio * totalFrames, totalFrames));
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLCanvasElement>) => {
    if (disabled || totalFrames <= 0 || sampleRate <= 0) return;
    const stepFrames = sampleRate * 5;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onSeekFrame(clampSeekFrame(displayedFrame + stepFrames, totalFrames));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onSeekFrame(clampSeekFrame(displayedFrame - stepFrames, totalFrames));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onSeekFrame(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      onSeekFrame(totalFrames - 1);
    }
  };

  const shownFrame =
    dragRatio !== null ? clampSeekFrame(dragRatio * totalFrames, totalFrames) : displayedFrame;
  const elapsedLabel = formatFrames(shownFrame, sampleRate);
  const durationLabel = formatFrames(totalFrames, sampleRate);

  return (
    <div className={`hm-waveform-wrap is-${variant} ${disabled ? 'is-disabled' : ''}`}>
      <canvas
        ref={canvasRef}
        className="hm-waveform-canvas"
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        title="Illustrative waveform · seek by playback time"
        aria-valuemin={0}
        aria-valuemax={Math.max(0, totalFrames)}
        aria-valuenow={Math.max(0, shownFrame)}
        aria-valuetext={`${elapsedLabel} of ${durationLabel}`}
        aria-disabled={disabled}
        data-testid="waveform-scrubber"
        data-variant={variant}
        data-file-id={fileId ?? ''}
        data-progress={Math.round(effectiveProgress * 100)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={commitSeekFromPointer}
        onPointerCancel={() => {
          draggingRef.current = false;
          setDragRatio(null);
        }}
        onPointerLeave={() => {
          if (!draggingRef.current) setHoverRatio(null);
        }}
        onKeyDown={handleKeyDown}
      />
    </div>
  );
}
