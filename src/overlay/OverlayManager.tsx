// PokeCalc — Android overlay lifecycle manager
// Manages bubble → expand → minimize transitions using expo-draw-over-apps
// Only functional on Android; gracefully no-ops on iOS/Web

import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
  Platform,
  UIManager,
} from 'react-native';
import { OVERLAY_ENABLED } from '../config/featureFlags';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

// ── Overlay state machine ──────────────────────────────────────────────────

export type OverlayState = 'idle' | 'bubble' | 'expanded';

export interface OverlayContextValue {
  /** Current overlay state */
  state: OverlayState;
  /** Whether overlay permission has been granted */
  hasPermission: boolean;
  /** Request overlay permission from the user */
  requestPermission: () => Promise<boolean>;
  /** Show the overlay as a floating bubble */
  showBubble: () => void;
  /** Expand the overlay to full calculator view */
  expand: () => void;
  /** Minimize the overlay back to a bubble */
  minimize: () => void;
  /** Dismiss the overlay entirely */
  dismiss: () => void;
}

// ── Permission helpers (Android-only) ──────────────────────────────────────

/**
 * Check if the app has SYSTEM_ALERT_WINDOW permission.
 * Returns false on non-Android platforms.
 */
async function checkOverlayPermission(): Promise<boolean> {
  if (Platform.OS !== 'android' || !OVERLAY_ENABLED) return false;

  try {
    // expo-draw-over-apps: checkPermission / canDrawOverApps
    const DrawOverApps = require('expo-draw-over-apps');
    if (typeof DrawOverApps.canDrawOverApps === 'function') {
      return await DrawOverApps.canDrawOverApps();
    }
    if (typeof DrawOverApps.checkPermission === 'function') {
      return await DrawOverApps.checkPermission();
    }
    return false;
  } catch {
    // Library not available or not linked — treat as no permission
    return false;
  }
}

/**
 * Request SYSTEM_ALERT_WINDOW permission from the user.
 * Opens the system settings page on Android.
 * Returns true if permission was granted after the request.
 */
async function requestOverlayPermission(): Promise<boolean> {
  if (Platform.OS !== 'android' || !OVERLAY_ENABLED) return false;

  try {
    const DrawOverApps = require('expo-draw-over-apps');
    if (typeof DrawOverApps.requestPermission === 'function') {
      await DrawOverApps.requestPermission();
    }
    // Re-check after request
    return await checkOverlayPermission();
  } catch {
    return false;
  }
}

/**
 * Start the overlay service (renders a floating view).
 */
async function startOverlayService(): Promise<boolean> {
  if (Platform.OS !== 'android' || !OVERLAY_ENABLED) return false;

  try {
    const DrawOverApps = require('expo-draw-over-apps');
    if (typeof DrawOverApps.startService === 'function') {
      await DrawOverApps.startService();
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Stop the overlay service.
 */
async function stopOverlayService(): Promise<void> {
  if (Platform.OS !== 'android' || !OVERLAY_ENABLED) return;

  try {
    const DrawOverApps = require('expo-draw-over-apps');
    if (typeof DrawOverApps.stopService === 'function') {
      await DrawOverApps.stopService();
    }
  } catch {
    // Best-effort stop — ignore errors
  }
}

// ── Bubble component ───────────────────────────────────────────────────────

interface BubbleViewProps {
  onPress: () => void;
}

/**
 * Floating bubble that appears over other apps.
 * Rendered as part of the overlay service's view hierarchy.
 */
function BubbleView({ onPress }: BubbleViewProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  return (
    <TouchableOpacity
      style={[styles.bubble, { backgroundColor: colors.tint }]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Text style={styles.bubbleText}>PC</Text>
    </TouchableOpacity>
  );
}

// ── OverlayManager component ───────────────────────────────────────────────

interface OverlayManagerProps {
  /** Children to render inside the expanded overlay */
  children?: React.ReactNode;
  /** Callback when overlay is dismissed */
  onDismiss?: () => void;
}

/**
 * Manages the Android overlay lifecycle: idle → bubble → expanded → bubble → idle.
 *
 * - On iOS/Web, renders children normally (no overlay).
 * - On Android, manages SYSTEM_ALERT_WINDOW permission and overlay service.
 * - The OVERLAY_ENABLED feature flag acts as a kill-switch: when false,
 *   overlay functionality is completely disabled.
 *
 * Usage:
 * ```tsx
 * <OverlayManager onDismiss={() => console.log('dismissed')}>
 *   <CalculatorContent />
 * </OverlayManager>
 * ```
 */
export default function OverlayManager({ children, onDismiss }: OverlayManagerProps) {
  const [overlayState, setOverlayState] = useState<OverlayState>('idle');
  const [hasPermission, setHasPermission] = useState(false);
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  // Check permission on mount (Android only)
  useEffect(() => {
    if (Platform.OS === 'android' && OVERLAY_ENABLED) {
      checkOverlayPermission().then(setHasPermission);
    }
  }, []);

  const handleRequestPermission = useCallback(async (): Promise<boolean> => {
    const granted = await requestOverlayPermission();
    setHasPermission(granted);
    return granted;
  }, []);

  const handleShowBubble = useCallback(async () => {
    if (!OVERLAY_ENABLED || Platform.OS !== 'android') return;

    const granted = hasPermission || (await handleRequestPermission());
    if (!granted) return;

    const started = await startOverlayService();
    if (started) {
      setOverlayState('bubble');
    }
  }, [hasPermission, handleRequestPermission]);

  const handleExpand = useCallback(() => {
    setOverlayState('expanded');
  }, []);

  const handleMinimize = useCallback(() => {
    setOverlayState('bubble');
  }, []);

  const handleDismiss = useCallback(async () => {
    await stopOverlayService();
    setOverlayState('idle');
    onDismiss?.();
  }, [onDismiss]);

  // ── Non-Android: render children normally (no overlay) ──────────────────

  if (Platform.OS !== 'android' || !OVERLAY_ENABLED) {
    return <>{children}</>;
  }

  // ── Android: overlay lifecycle ─────────────────────────────────────────

  const contextValue: OverlayContextValue = {
    state: overlayState,
    hasPermission,
    requestPermission: handleRequestPermission,
    showBubble: handleShowBubble,
    expand: handleExpand,
    minimize: handleMinimize,
    dismiss: handleDismiss,
  };

  // Idle state — render nothing (overlay not active)
  if (overlayState === 'idle') {
    return <>{children}</>;
  }

  // Bubble state — render a floating bubble
  if (overlayState === 'bubble') {
    return (
      <BubbleView onPress={handleExpand} />
    );
  }

  // Expanded state — render full calculator UI with minimize button
  return (
    <View style={[styles.expandedContainer, { backgroundColor: colors.background }]}>
      {/* Minimize button */}
      <TouchableOpacity
        style={[styles.minimizeButton, { backgroundColor: colors.tint + '20' }]}
        onPress={handleMinimize}
        activeOpacity={0.7}
      >
        <Text style={[styles.minimizeText, { color: colors.tint }]}>Minimize</Text>
      </TouchableOpacity>

      {/* Dismiss button */}
      <TouchableOpacity
        style={[styles.dismissButton]}
        onPress={handleDismiss}
        activeOpacity={0.7}
      >
        <Text style={[styles.dismissText, { color: colors.tabIconDefault }]}>×</Text>
      </TouchableOpacity>

      {/* Calculator content */}
      <View style={styles.expandedContent}>
        {children}
      </View>
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  bubble: {
    position: 'absolute',
    bottom: 100,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    zIndex: 9999,
  },
  bubbleText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  expandedContainer: {
    flex: 1,
  },
  minimizeButton: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    zIndex: 10,
  },
  minimizeText: {
    fontSize: 13,
    fontWeight: '600',
  },
  dismissButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  dismissText: {
    fontSize: 22,
    fontWeight: '400',
  },
  expandedContent: {
    flex: 1,
    paddingTop: 44,
  },
});
