// PokeCalc — Floating overlay bubble renderer
// Rendered by expo-draw-over-apps inside the Android overlay surface (a
// separate React root that floats over other apps).
// Collapsed: a small "PC" bubble. Expanded: the calculator in a window.

import React, { Profiler, useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  Dimensions,
  Image,
  Keyboard,
  PixelRatio,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ReactNativeWindowContainer,
  nudgeBubbleRedraw,
  setBubbleDragHandle,
  setBubbleDraggable,
  setBubbleSize,
  setBubbleFocusable,
  type BubbleRendererProps,
} from 'expo-draw-over-apps';
import { CalculatorProvider } from '../context/CalculatorContext';
import { OverlayProvider } from './OverlayContext';
import { setOverlayRepaintSize } from './useOverlayRepaint';
import { registerOverlayFocusApplier, releaseOverlayWindowFocus } from './overlayWindowFocus';
import CalculatorPanel from '../components/CalculatorPanel';
import { getSetting, setSetting, SETTING_OVERLAY_WINDOW_SIZE } from '../storage/settings';
import { UI } from '../i18n/es';
import ResizeGrip from './ResizeGrip';
import {
  clampWindowSize,
  decodeWindowSize,
  DEFAULT_WINDOW_SIZE,
  encodeWindowSize,
  type WindowSize,
} from './windowSize';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

const BUBBLE_SIZE = 56;
// Brand blue for the bubble/header — fixed so it stays visible in both
// light and dark themes (Colors.dark.tint is #fff, which would make a
// white-on-white invisible bubble).
const BRAND_BLUE = '#2f95dc';

/**
 * Bubble content shown when collapsed: a round image button that expands
 * the overlay into the calculator window.
 */
function BubbleContent({ onPress }: { onPress: () => void }) {
  return (
    <TouchableOpacity
      style={styles.bubbleTouch}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <Image
        source={require('../../assets/images/bubble.png')}
        style={styles.bubbleImage}
        resizeMode="cover"
      />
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
  onHeaderLayout,
}: {
  title: string;
  onOpenApp: () => void;
  onMinimize: () => void;
  onClose: () => void;
  onHeaderLayout?: (heightPx: number) => void;
}) {
  return (
    <View
      style={styles.header}
      onLayout={(e) =>
        onHeaderLayout?.(Math.round(e.nativeEvent.layout.height * PixelRatio.get()))
      }
    >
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
  // Measured header height in physical px; the native drag handle only lets a
  // drag start there when expanded, so the calculator content still scrolls.
  const [headerHeightPx, setHeaderHeightPx] = useState(() =>
    Math.round(44 * PixelRatio.get())
  );
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  // Expanded window size in dp, restored from settings so the window keeps the
  // size the user picked across sessions (clamped to the current screen).
  const [size, setSizeState] = useState<WindowSize>(() => {
    try {
      const saved = decodeWindowSize(getSetting(SETTING_OVERLAY_WINDOW_SIZE));
      return saved ? clampWindowSize(saved, Dimensions.get('screen')) : DEFAULT_WINDOW_SIZE;
    } catch {
      return DEFAULT_WINDOW_SIZE;
    }
  });
  const sizeRef = useRef(size);
  const setSize = useCallback((next: WindowSize) => {
    sizeRef.current = next;
    setSizeState(next);
  }, []);

  // While a resize gesture runs, size changes must snap (no 220ms animation
  // trailing the finger). Expand/minimize keeps the smooth transition.
  const [resizing, setResizing] = useState(false);
  const resizeStartRef = useRef<WindowSize>(size);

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

  // The expanded window stays FLAG_NOT_FOCUSABLE except while a text input
  // inside it is focused (see overlayWindowFocus): a focusable overlay
  // steals window focus from the game behind it, and games commonly ignore
  // input while unfocused. Keyboards only attach to a focusable window, so
  // the applier flips the flag on typing and keyboardDidHide releases it
  // the moment the IME closes — focus returns to the game automatically.
  useEffect(() => {
    const applyFocusable = (focused: boolean) => {
      try {
        setBubbleFocusable(bubbleId, focused);
      } catch {
        // Older native binaries may not support it.
      }
    };
    applyFocusable(false);
    registerOverlayFocusApplier(applyFocusable);
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      releaseOverlayWindowFocus();
    });
    return () => {
      hideSub.remove();
      registerOverlayFocusApplier(null);
      applyFocusable(false);
    };
  }, [bubbleId, expanded]);

  // Dragging: the collapsed bubble is draggable from anywhere. When expanded,
  // only the blue header bar starts a drag (drag handle height); the content
  // below passes through so the calculator's ScrollView can scroll. Older
  // native binaries lack setBubbleDragHandle, so fall back to toggling drag off
  // entirely while expanded.
  useEffect(() => {
    try {
      const handleOk = setBubbleDragHandle(bubbleId, expanded ? headerHeightPx : -1);
      if (handleOk) {
        setBubbleDraggable(bubbleId, true);
      } else {
        setBubbleDraggable(bubbleId, !expanded);
      }
    } catch {
      // Older native binaries may not support it.
    }
  }, [bubbleId, expanded, headerHeightPx]);

  // Explicit window size in px: the WRAP_CONTENT overlay surface can measure
  // larger than the visible bubble (an invisible touch-eating strip below it,
  // which also blocked keys when the bubble sat near the keyboard). Pinning the
  // window to the exact bubble/expanded size removes that strip.
  //
  // This effect MUST run on every size change: setOverlayRepaintSize is what
  // background repaints use to re-apply the window size, so a stale value would
  // snap a resized window back to its previous dimensions.
  useEffect(() => {
    const dpr = PixelRatio.get();
    const widthPx = Math.round((expanded ? size.width : BUBBLE_SIZE) * dpr);
    const heightPx = Math.round((expanded ? size.height : BUBBLE_SIZE) * dpr);
    setOverlayRepaintSize(widthPx, heightPx);
    const applySize = () => {
      try {
        setBubbleSize(bubbleId, widthPx, heightPx);
      } catch {
        // ignore
      }
    };
    applySize();
    // Re-apply after the inner resize animation settles.
    const sizeTimer = setTimeout(applySize, 260);
    return () => clearTimeout(sizeTimer);
  }, [bubbleId, expanded, size.width, size.height]);

  // Resize gesture: the grip reports deltas from the gesture start; the size is
  // measured from the size it had when the drag began so the window tracks the
  // finger exactly, clamped to the screen on every move.
  const handleResizeStart = useCallback(() => {
    resizeStartRef.current = sizeRef.current;
    setResizing(true);
  }, []);

  const handleResizeMove = useCallback(
    (dx: number, dy: number) => {
      const start = resizeStartRef.current;
      const next = clampWindowSize(
        { width: start.width + dx, height: start.height + dy },
        Dimensions.get('screen'),
      );
      if (next.width === sizeRef.current.width && next.height === sizeRef.current.height) {
        return;
      }
      setSize(next);
    },
    [setSize],
  );

  const handleResizeEnd = useCallback(() => {
    setResizing(false);
    try {
      setSetting(SETTING_OVERLAY_WINDOW_SIZE, encodeWindowSize(sizeRef.current));
    } catch {
      // Storage problems must never break the overlay.
    }
  }, []);

  // Self-heal: re-apply the desired focusable state whenever the app is back
  // in the foreground (service starts are allowed then).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') return;
      try {
        setBubbleFocusable(bubbleId, expandedRef.current);
      } catch {
        // ignore
      }
    });
    return () => sub.remove();
  }, [bubbleId]);

  // Background repaint nudge. When the host Activity is paused (the overlay is
  // used over the game), Android drops invalidate-driven traversals for this
  // window, so React commits alone do not make it repaint — taps/search render
  // only after a drag forces a window move. Moving the window 1px and back
  // forces a WindowManager traversal that draws the pending content. Triggered
  // from a React.Profiler wrapping the overlay so it fires on ANY descendant
  // commit (typing in a child picker does not re-render OverlayBubble).
  // Leading-edge throttled and timer-free (JS timers pause in background).
  const lastNudgeRef = useRef(0);
  const triggerNudge = useCallback(() => {
    if (AppState.currentState === 'active') return;
    const now = Date.now();
    if (now - lastNudgeRef.current < 100) return;
    lastNudgeRef.current = now;
    try {
      nudgeBubbleRedraw(bubbleId);
    } catch {
      // Older native binaries may not support it.
    }
  }, [bubbleId]);
  useEffect(() => {
    triggerNudge();
  });

  const handleExpand = useCallback(() => setExpanded(true), []);
  const handleMinimize = useCallback(() => setExpanded(false), []);
  const handleOpenApp = useCallback(() => {
    void openApp();
  }, [openApp]);

  return (
    <Profiler id="overlay-bubble" onRender={triggerNudge}>
      <OverlayProvider bubbleId={bubbleId}>
        <CalculatorProvider>
      <ReactNativeWindowContainer
        width={expanded ? size.width : BUBBLE_SIZE}
        height={expanded ? size.height : BUBBLE_SIZE}
        borderRadius={expanded ? 12 : BUBBLE_SIZE / 2}
        backgroundColor={expanded ? colors.background : BRAND_BLUE}
        animationConfig={{ duration: resizing ? 0 : 220 }}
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
              onHeaderLayout={setHeaderHeightPx}
            />
            <View style={[styles.calculator, { backgroundColor: colors.background }]}>
              <CalculatorPanel />
            </View>
            <ResizeGrip
              onStart={handleResizeStart}
              onMove={handleResizeMove}
              onEnd={handleResizeEnd}
              color={colors.tabIconDefault}
              accessibilityLabel={UI.overlay.resizeWindow}
            />
          </View>
        ) : (
          <BubbleContent onPress={handleExpand} />
        )}
      </ReactNativeWindowContainer>
        </CalculatorProvider>
      </OverlayProvider>
    </Profiler>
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
  bubbleImage: {
    width: '100%',
    height: '100%',
    borderRadius: BUBBLE_SIZE / 2,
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
