// PokeCalc — Marks React subtrees rendered inside the Android overlay window.
// The floating bubble hosts its own React root with its own window geometry:
// dropdowns there cannot rely on screen-relative keyboard math (see
// useDropdownPosition), so pickers pin their results near the window top.

import React, { createContext, useContext } from 'react';

const OverlayContext = createContext(false);
const OverlayBubbleIdContext = createContext<string | undefined>(undefined);

export function OverlayProvider({
  children,
  bubbleId,
}: {
  children: React.ReactNode;
  bubbleId?: string;
}) {
  return (
    <OverlayContext.Provider value={true}>
      <OverlayBubbleIdContext.Provider value={bubbleId}>
        {children}
      </OverlayBubbleIdContext.Provider>
    </OverlayContext.Provider>
  );
}

/** True when running inside the floating overlay window. */
export function useIsOverlay(): boolean {
  return useContext(OverlayContext);
}

/** Native bubble id of the enclosing overlay window, when inside one. */
export function useOverlayBubbleId(): string | undefined {
  return useContext(OverlayBubbleIdContext);
}
