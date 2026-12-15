// PokeCalc — Floating overlay bubble renderer
// Rendered by expo-draw-over-apps inside the Android overlay surface (a
// separate React root that floats over other apps).
// Collapsed: a small "PC" bubble. Expanded: the calculator in a window.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  ReactNativeWindowContainer,
  setBubbleFocusable,
  type BubbleRendererProps,
} from 'expo-draw-over-apps';
import { CalculatorProvider } from '../context/CalculatorContext';
import { OverlayProvider } from './OverlayContext';
import CalculatorPanel from '../components/CalculatorPanel';
import Colors from '@/constants/Colors';
// Bump on every overlay fix round — proves which code the device runs.
const CODE_VERSION = 'r5';
console.log(`[OverlayBubble] code ${CODE_VERSION} loaded`);

import { useColorScheme } from '@/components/useColorScheme';

const BUBBLE_SIZE = 56;
const EXPANDED_WIDTH = 340;
const EXPANDED_HEIGHT = 480;
// Brand blue for the bubble/header — fixed so it stays visible in both
// light and dark themes (Colors.dark.tint is #fff, which would make a
// white-on-white invisible bubble).
const BRAND_BLUE = '#2f95dc';

/**
 * Bubble content shown when collapsed: a round "PC" button that expands
 * the overlay into the calculator window.
 */
function BubbleContent({ onPress }: { onPress: () => void }) {
  return (
    <TouchableOpacity
      style={styles.bubbleTouch}
      onPressIn={() => console.log('[OverlayBubble] onPressIn')}
      onPressOut={() => console.log('[OverlayBubble] onPressOut')}
      onPress={() => {
        console.log('[OverlayBubble] TouchableOpacity onPress fired');
        onPress();
      }}
      activeOpacity={0.85}
    >
      <Text style={styles.bubbleText}>PC</Text>
    </TouchableOpacity>
  );
}

/**
 * Window header shown when expanded: title plus open/minimize/close actions.
 */
function WindowHeader({
  title,
  onOpenApp,
  onMinimize,
  onClose,
}: {
  title: string;
  onOpenApp: () => void;
  onMinimize: () => void;
  onClose: () => void;
}) {
  return (
    <View style={styles.header}>
      <Text style={styles.headerTitle} numberOfLines={1}>
        {title}
      </Text>
      <View style={styles.headerActions}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={onOpenApp}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.headerButtonText}>Open</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={onMinimize}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.headerButtonText}>–</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.headerButton, styles.closeButton]}
          onPress={onClose}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={[styles.headerButtonText, styles.closeButtonText]}>×</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

/**
 * Floating bubble renderer for the Android overlay.
 *
 * The bubble expands into a calculator window using the animated
 * ReactNativeWindowContainer so size changes transition smoothly.
 * Calculator state lives in this renderer's own React tree (the overlay
 * surface is a separate React root from the main app).
 */
export default function OverlayBubble({ bubbleId, close, openApp }: BubbleRendererProps) {
  const [expanded, setExpanded] = useState(false);
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  // The expanded calculator needs a focusable window so TextInputs can show
  // the soft keyboard; the collapsed bubble must stay non-focusable so it
  // never steals focus from the game behind it.
  //
  // The native action goes through startService, which Android12+ rejects
  // while the app is backgrounded (BackgroundServiceStartNotAllowedException)
  // — the overlay is used precisely while backgrounded, so failures are
  // expected and swallowed here, then re-applied when the app returns to
  // the foreground (AppState listener below).
  const expandedRef = useRef(expanded);
  useEffect(() => {
    expandedRef.current = expanded;
  }, [expanded]);

  useEffect(() => {
    const applyFocusable = () => {
      try {
        setBubbleFocusable(bubbleId, expanded);
      } catch (e) {
        console.log('[OverlayBubble] setBubbleFocusable failed:', String(e));
      }
    };
    applyFocusable();
    // The first native pass runs while the size animation still reports the
    // collapsed view, so the window never re-measures the expanded content —
    // the first tap "does nothing" until a drag forces another updateViewLayout.
    // A delayed second pass resizes the window right after the animation.
    const relayoutTimer = setTimeout(applyFocusable, 350);
    return () => {
      clearTimeout(relayoutTimer);
      try {
        setBubbleFocusable(bubbleId, false);
      } catch (e) {
        console.log('[OverlayBubble] setBubbleFocusable cleanup failed:', String(e));
      }
    };
  }, [bubbleId, expanded]);

  // Self-heal: re-apply the desired focusable state whenever the app is back
  // in the foreground (service starts are allowed then).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') return;
      try {
        setBubbleFocusable(bubbleId, expandedRef.current);
      } catch (e) {
        console.log('[OverlayBubble] setBubbleFocusable re-apply failed:', String(e));
      }
    });
    return () => sub.remove();
  }, [bubbleId]);

  const handleExpand = useCallback(() => setExpanded(true), []);
  const handleMinimize = useCallback(() => setExpanded(false), []);
  const handleOpenApp = useCallback(() => {
    void openApp();
  }, [openApp]);

  return (
    <ReactNativeWindowContainer
      width={expanded ? EXPANDED_WIDTH : BUBBLE_SIZE}
      height={expanded ? EXPANDED_HEIGHT : BUBBLE_SIZE}
      borderRadius={expanded ? 12 : BUBBLE_SIZE / 2}
      backgroundColor={expanded ? colors.background : BRAND_BLUE}
      animationConfig={{ duration: 220 }}
      style={styles.window}
      contentContainerStyle={styles.windowContent}
    >
      {expanded ? (
        <View style={styles.expanded}>
          <WindowHeader
            title="PokeCalc"
            onOpenApp={handleOpenApp}
            onMinimize={handleMinimize}
            onClose={close}
          />
          <View style={[styles.calculator, { backgroundColor: colors.background }]}>
            <OverlayProvider>
              <CalculatorProvider>
                <CalculatorPanel />
              </CalculatorProvider>
            </OverlayProvider>
          </View>
        </View>
      ) : (
        <BubbleContent onPress={handleExpand} />
      )}
    </ReactNativeWindowContainer>
  );
}

const styles = StyleSheet.create({
  window: {
    overflow: 'hidden',
  },
  windowContent: {
    flex: 1,
  },
  bubbleTouch: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  expanded: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 8,
    backgroundColor: BRAND_BLUE,
  },
  headerTitle: {
    flex: 1,
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerButton: {
    minWidth: 28,
    paddingHorizontal: 6,
    paddingVertical: 2,
    alignItems: 'center',
  },
  headerButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  closeButton: {
    minWidth: 24,
  },
  closeButtonText: {
    fontSize: 16,
    lineHeight: 18,
  },
  calculator: {
    flex: 1,
  },
});
