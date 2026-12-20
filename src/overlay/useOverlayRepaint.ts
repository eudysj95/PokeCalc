// PokeCalc — background repaint nudge for the Android overlay window.
//
// While the app is backgrounded (over the game), Android drops the traversal
// that would redraw the overlay when React only changes its view tree. Forcing
// a real window geometry change makes WindowManager run the traversal so newly
// mounted content becomes visible.
//
// This lives in a hook instead of a React.Profiler callback: Profiler is a
// no-op in production JS builds (__DEV__ false), which left release/preview
// APKs visually frozen. It must not use setTimeout either: React Native pauses
// JS timers while the app is backgrounded. Coalescing uses microtasks instead.

import { useEffect } from 'react';
import { AppState } from 'react-native';
import { nudgeBubbleRedraw, setBubbleSize } from 'expo-draw-over-apps';
import { useIsOverlay, useOverlayBubbleId } from './OverlayContext';

let scheduled = false;
let repaintSizePx: { widthPx: number; heightPx: number } | null = null;
let repaintToggle = false;

/**
 * OverlayBubble reports the current window size (px) whenever it changes so
 * repaints can force a real geometry update. The width alternates between
 * widthPx and widthPx + 1 on consecutive repaints, so every repaint produces a
 * real window resize without needing a restore timer (paused in background).
 */
export function setOverlayRepaintSize(widthPx: number, heightPx: number) {
  repaintSizePx = { widthPx, heightPx };
}

function flushRepaint(bubbleId: string | undefined) {
  scheduled = false;
  if (AppState.currentState === 'active') return;
  const size = repaintSizePx;
  if (size) {
    repaintToggle = !repaintToggle;
    const widthPx = repaintToggle ? size.widthPx + 1 : size.widthPx;
    try {
      setBubbleSize(bubbleId, widthPx, size.heightPx);
    } catch {
      // Older native binaries without setBubbleSize: fall through to nudge.
    }
  }
  try {
    nudgeBubbleRedraw(bubbleId);
  } catch {
    // Older native binaries without nudgeBubbleRedraw: nothing to do.
  }
}

function scheduleOverlayRepaint(bubbleId: string | undefined) {
  if (scheduled) return;
  if (AppState.currentState === 'active') return;
  scheduled = true;
  Promise.resolve().then(() => flushRepaint(bubbleId));
}

/**
 * Call from any component rendered inside the overlay that can change what is
 * visible. Runs after every render commit; microtask coalesces all renders of
 * the same commit into one repaint. No-op outside the overlay or in foreground.
 */
export function useOverlayRepaint() {
  const isOverlay = useIsOverlay();
  const bubbleId = useOverlayBubbleId();
  useEffect(() => {
    if (isOverlay) scheduleOverlayRepaint(bubbleId);
  });
}
