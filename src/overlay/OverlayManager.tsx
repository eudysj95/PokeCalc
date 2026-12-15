// PokeCalc — Android overlay lifecycle manager
// Registers the calculator bubble renderer with expo-draw-over-apps and
// exposes permission + show/hide helpers for the app UI.
// Only functional on Android; gracefully no-ops on iOS/Web.

import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import {
  canDrawOverlays,
  closeBubble,
  isBubbleVisible,
  requestPermission,
  setBubbleRendererForBubble,
  showBubble,
  useBubbleState,
} from 'expo-draw-over-apps';
import { OVERLAY_ENABLED } from '../config/featureFlags';
import OverlayBubble from './OverlayBubble';

/** Named bubble used for the PokeCalc floating window. */
export const OVERLAY_BUBBLE_ID = 'pokecalc-calculator';

// ── Capability checks ───────────────────────────────────────────────────────

/**
 * Whether overlay is usable on this platform with the current kill-switch.
 * On iOS/Web, or when OVERLAY_ENABLED is false, all overlay APIs no-op.
 */
export function isOverlaySupported(): boolean {
  return Platform.OS === 'android' && OVERLAY_ENABLED;
}

// ── Renderer registration ───────────────────────────────────────────────────

let rendererRegistered = false;

/**
 * Registers the bubble renderer with the overlay service. Idempotent — safe
 * to call from multiple places. Must run before showOverlay().
 */
export function registerOverlayRenderer(): void {
  if (!isOverlaySupported() || rendererRegistered) return;

  setBubbleRendererForBubble(OVERLAY_BUBBLE_ID, OverlayBubble);
  rendererRegistered = true;
}

// ── Permission helpers (Android-only) ──────────────────────────────────────

/**
 * Check if the app has SYSTEM_ALERT_WINDOW permission.
 * Returns false on non-Android platforms or when the kill-switch is off.
 */
export function hasOverlayPermission(): boolean {
  if (!isOverlaySupported()) return false;

  try {
    return canDrawOverlays();
  } catch {
    return false;
  }
}

/**
 * Open the Android overlay permission settings screen and report whether
 * permission was granted after the request.
 */
export async function requestOverlayPermission(): Promise<boolean> {
  if (!isOverlaySupported()) return false;

  try {
    await requestPermission();
    return canDrawOverlays();
  } catch {
    return false;
  }
}

// ── Bubble lifecycle ────────────────────────────────────────────────────────

/**
 * Show the floating calculator bubble. Requests overlay permission first
 * when missing. Returns whether the bubble is now visible.
 */
export async function showOverlay(): Promise<boolean> {
  if (!isOverlaySupported()) return false;

  registerOverlayRenderer();

  if (!hasOverlayPermission()) {
    const granted = await requestOverlayPermission();
    if (!granted) return false;
  }

  try {
    // edgeHideEnabled off: docking to the screen edge consumed the first tap
    // (restore-dock gesture) so the bubble seemed to ignore the first touch.
    return await showBubble(OVERLAY_BUBBLE_ID, { edgeHideEnabled: false });
  } catch {
    return false;
  }
}

/**
 * Close the floating calculator bubble. Returns whether it was visible.
 */
export function hideOverlay(): boolean {
  if (!isOverlaySupported()) return false;

  try {
    return closeBubble(OVERLAY_BUBBLE_ID);
  } catch {
    return false;
  }
}

/**
 * Whether the floating bubble is currently visible.
 */
export function isOverlayVisible(): boolean {
  if (!isOverlaySupported()) return false;

  try {
    return isBubbleVisible(OVERLAY_BUBBLE_ID);
  } catch {
    return false;
  }
}

// ── React hook ──────────────────────────────────────────────────────────────

export interface OverlayController {
  /** Whether the floating bubble is currently visible. */
  isVisible: boolean;
  /** Whether SYSTEM_ALERT_WINDOW permission is granted. */
  hasPermission: boolean;
  /** True on Android when the OVERLAY_ENABLED kill-switch allows overlay. */
  isSupported: boolean;
  /** Show the floating bubble, requesting permission first if needed. */
  show: () => Promise<boolean>;
  /** Close the floating bubble. */
  hide: () => boolean;
  /** Open the Android overlay permission screen. */
  requestPermission: () => Promise<boolean>;
}

/**
 * React hook for overlay state and controls, intended for the Settings
 * screen. Rechecks the permission whenever the app returns to the
 * foreground (the user may grant it in system settings).
 */
export function useOverlay(): OverlayController {
  const bubbleState = useBubbleState(OVERLAY_BUBBLE_ID);
  const [hasPermission, setHasPermission] = useState(() => hasOverlayPermission());

  // Re-check permission on foreground — the user grants it in system settings.
  useEffect(() => {
    if (!isOverlaySupported()) return;

    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        setHasPermission(hasOverlayPermission());
      }
    });

    return () => subscription.remove();
  }, []);

  const request = useCallback(async (): Promise<boolean> => {
    const granted = await requestOverlayPermission();
    setHasPermission(granted);
    return granted;
  }, []);

  const show = useCallback(async (): Promise<boolean> => {
    const visible = await showOverlay();
    setHasPermission(hasOverlayPermission());
    return visible;
  }, []);

  const hide = useCallback((): boolean => hideOverlay(), []);

  return {
    isVisible: bubbleState.isVisible && isOverlaySupported(),
    hasPermission: hasPermission && isOverlaySupported(),
    isSupported: isOverlaySupported(),
    show,
    hide,
    requestPermission: request,
  };
}
