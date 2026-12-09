import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { reorderList } from '../utils/musicLogic';

interface UsePointerReorderOptions<T> {
  items: readonly T[];
  enabled?: boolean;
  onCommit: (nextItems: T[]) => void;
}

export function usePointerReorder<T>({
  items,
  enabled = true,
  onCommit,
}: UsePointerReorderOptions<T>) {
  const [draftItems, setDraftItems] = useState<T[] | null>(null);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);

  const listRef = useRef<HTMLDivElement | HTMLOListElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const dragIndexRef = useRef<number | null>(null);
  const draftRef = useRef<T[] | null>(null);
  const initialIndexRef = useRef<number | null>(null);

  const displayedItems = draftItems ?? items;

  const commitAndReset = useCallback(() => {
    const finalDraft = draftRef.current;
    const startIdx = initialIndexRef.current;
    const endIdx = dragIndexRef.current;
    activePointerIdRef.current = null;
    dragIndexRef.current = null;
    initialIndexRef.current = null;
    draftRef.current = null;
    setDraggingIndex(null);
    setDraftItems(null);

    if (finalDraft && startIdx !== null && endIdx !== null && startIdx !== endIdx) {
      onCommit(finalDraft);
    }
  }, [onCommit]);

  useEffect(() => {
    if (draggingIndex === null) return;

    const handleMove = (e: PointerEvent) => {
      if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) {
        return;
      }
      const container = listRef.current;
      const currentIdx = dragIndexRef.current;
      const currentDraft = draftRef.current;
      if (!container || currentIdx === null || !currentDraft) return;

      const rowNodes = Array.from(
        container.querySelectorAll<HTMLElement>('[data-reorder-index]'),
      );
      if (rowNodes.length < 2) return;

      let targetIndex = currentIdx;
      for (const node of rowNodes) {
        const idx = Number(node.getAttribute('data-reorder-index'));
        if (!Number.isFinite(idx)) continue;
        const rect = node.getBoundingClientRect();
        const midpoint = rect.top + rect.height / 2;
        if (idx < currentIdx && e.clientY < midpoint) {
          targetIndex = Math.min(targetIndex, idx);
        } else if (idx > currentIdx && e.clientY > midpoint) {
          targetIndex = Math.max(targetIndex, idx);
        }
      }

      if (targetIndex !== currentIdx) {
        const swapped = reorderList(currentDraft, currentIdx, targetIndex);
        draftRef.current = swapped;
        dragIndexRef.current = targetIndex;
        setDraftItems(swapped);
        setDraggingIndex(targetIndex);
      }
    };

    const handleUp = (e: PointerEvent) => {
      if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) {
        return;
      }
      commitAndReset();
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [draggingIndex, commitAndReset]);

  const handlePointerDown = useCallback(
    (index: number, e: ReactPointerEvent<HTMLElement>) => {
      if (!enabled || items.length < 2) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      e.stopPropagation();

      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }

      const snapshot = [...items];
      activePointerIdRef.current = e.pointerId;
      initialIndexRef.current = index;
      dragIndexRef.current = index;
      draftRef.current = snapshot;
      setDraftItems(snapshot);
      setDraggingIndex(index);
    },
    [enabled, items],
  );

  const handleKeyDown = useCallback(
    (index: number, e: ReactKeyboardEvent<HTMLElement>) => {
      if (!enabled || !e.altKey) return;
      if (e.key === 'ArrowUp' && index > 0) {
        e.preventDefault();
        onCommit(reorderList(items, index, index - 1));
      } else if (e.key === 'ArrowDown' && index < items.length - 1) {
        e.preventDefault();
        onCommit(reorderList(items, index, index + 1));
      }
    },
    [enabled, items, onCommit],
  );

  return {
    listRef,
    displayedItems,
    draggingIndex,
    handlePointerDown,
    handleKeyDown,
  };
}
