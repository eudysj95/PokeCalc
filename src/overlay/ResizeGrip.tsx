// PokeCalc — overlay window resize grip
// Bottom-right drag handle that resizes the floating window. It is the only
// JS-side gesture surface in the overlay: it claims a pan only when the touch
// STARTS on the grip, so the calculator's ScrollView keeps scrolling in the
// rest of the window. Callbacks are read through a ref so the PanResponder is
// created once and never swapped mid-gesture.

import React, { useEffect, useMemo, useRef } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';

interface ResizeGripProps {
  /** Gesture started: caller captures the size the drag is measured from. */
  onStart: () => void;
  /** Finger moved: cumulative delta from the gesture start, in dp. */
  onMove: (dx: number, dy: number) => void;
  /** Gesture finished (released or cancelled). */
  onEnd: () => void;
  /** Grip mark color. */
  color: string;
  accessibilityLabel: string;
}

export default function ResizeGrip({
  onStart,
  onMove,
  onEnd,
  color,
  accessibilityLabel,
}: ResizeGripProps) {
  const handlersRef = useRef({ onStart, onMove, onEnd });
  useEffect(() => {
    handlersRef.current = { onStart, onMove, onEnd };
  });

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        // Only a touch that starts on this view claims the gesture.
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        // The calculator must not take the drag back once resizing started.
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => handlersRef.current.onStart(),
        onPanResponderMove: (_event, gestureState) => {
          handlersRef.current.onMove(gestureState.dx, gestureState.dy);
        },
        onPanResponderRelease: () => handlersRef.current.onEnd(),
        // Android can terminate a responder without a release event.
        onPanResponderTerminate: () => handlersRef.current.onEnd(),
      }),
    [],
  );

  return (
    <View
      style={styles.grip}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      {...panResponder.panHandlers}
    >
      <View style={[styles.bar, { backgroundColor: color }]} />
      <View style={[styles.bar, { backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  grip: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  bar: {
    width: 12,
    height: 2,
    borderRadius: 1,
    transform: [{ rotate: '-45deg' }],
  },
});
