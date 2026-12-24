// PokeCalc — overlay window size
// Pure geometry and persistence format for the resizable overlay window.
// Everything here is free of React Native and native modules so the clamp
// limits can be unit tested.

/** Expanded window size in dp (the native window gets it × PixelRatio). */
export interface WindowSize {
  width: number;
  height: number;
}

/** Size the window starts with when nothing was saved. */
export const DEFAULT_WINDOW_SIZE: WindowSize = { width: 340, height: 480 };

/** Smallest useful expanded window: search field + team row + one section. */
export const MIN_WINDOW_WIDTH = 280;
export const MIN_WINDOW_HEIGHT = 360;

/**
 * Keep a small inset from the screen edges so the header (drag handle and
 * close button) always stays reachable after a resize.
 */
export const SCREEN_INSET = 16;

/**
 * Clamp a size to [min, screen − inset] in both axes.
 * Screen is read at call time so rotation and foldables stay correct.
 */
export function clampWindowSize(size: WindowSize, screen: WindowSize): WindowSize {
  const maxWidth = Math.max(MIN_WINDOW_WIDTH, screen.width - SCREEN_INSET);
  const maxHeight = Math.max(MIN_WINDOW_HEIGHT, screen.height - SCREEN_INSET);
  return {
    width: Math.round(Math.min(Math.max(size.width, MIN_WINDOW_WIDTH), maxWidth)),
    height: Math.round(Math.min(Math.max(size.height, MIN_WINDOW_HEIGHT), maxHeight)),
  };
}

/** Serialize for the settings table ("340x480"). */
export function encodeWindowSize(size: WindowSize): string {
  return `${Math.round(size.width)}x${Math.round(size.height)}`;
}

/**
 * Parse a persisted size. Returns null for missing or malformed values so the
 * caller can fall back to the default instead of trusting garbage.
 */
export function decodeWindowSize(raw: string | null): WindowSize | null {
  if (!raw) return null;
  const match = /^(\d+)x(\d+)$/.exec(raw.trim());
  if (!match) return null;
  return { width: Number(match[1]), height: Number(match[2]) };
}
