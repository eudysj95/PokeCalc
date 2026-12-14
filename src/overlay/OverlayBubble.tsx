// PokeCalc — Floating overlay bubble renderer
// Rendered by expo-draw-over-apps inside the Android overlay surface (a
// separate React root that floats over other apps).
// Collapsed: a small "PC" bubble. Expanded: the calculator in a window.

import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  ReactNativeWindowContainer,
  setBubbleFocusable,
  type BubbleRendererProps,
} from 'expo-draw-over-apps';
import { CalculatorProvider } from '../context/CalculatorContext';
import CalculatorPanel from '../components/CalculatorPanel';
import Colors from '@/constants/Colors';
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
    <TouchableOpacity style={styles.bubbleTouch} onPress={onPress} activeOpacity={0.85}>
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
  useEffect(() => {
    setBubbleFocusable(bubbleId, expanded);
    return () => {
      setBubbleFocusable(bubbleId, false);
    };
  }, [bubbleId, expanded]);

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
            <CalculatorProvider>
              <CalculatorPanel />
            </CalculatorProvider>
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
