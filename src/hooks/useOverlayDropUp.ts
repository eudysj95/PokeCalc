// PokeCalc — Overlay-aware dropdown direction
// Inside the overlay window, measureInWindow is window-relative (the lesson
// from the r4 debugging: it must not be mixed with keyboard screenY, which is
// screen-relative). So the direction is decided purely from the input's
// position inside the window: drop up only when the list fits between the
// window top and the input; otherwise drop down into the window's body.

import { useCallback, useState, type RefObject } from 'react';
import { PixelRatio, type TextInput } from 'react-native';
import { useIsOverlay } from '../overlay/OverlayContext';

/** Dropdown height budget (maxHeight 200) + margins, in dp. */
const DROPDOWN_DP = 220;

export interface OverlayDropUp {
  /** Overlay-only direction; true = above the input (initial default). */
  overlayDropUp: boolean;
  /** Call from the input's onFocus handler (no-op outside the overlay). */
  repositionOverlay: () => void;
}

export function useOverlayDropUp(inputRef: RefObject<TextInput | null>): OverlayDropUp {
  const isOverlay = useIsOverlay();
  const [overlayDropUp, setOverlayDropUp] = useState(true);

  const repositionOverlay = useCallback(() => {
    if (!isOverlay) return;
    const node = inputRef.current;
    if (!node?.measureInWindow) return;
    node.measureInWindow((_x, y) => {
      setOverlayDropUp(y >= DROPDOWN_DP * PixelRatio.get());
    });
  }, [isOverlay, inputRef]);

  return { overlayDropUp, repositionOverlay };
}
