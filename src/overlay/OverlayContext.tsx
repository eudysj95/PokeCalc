// PokeCalc — Marks React subtrees rendered inside the Android overlay window.
// The floating bubble hosts its own React root with its own window geometry:
// dropdowns there cannot rely on screen-relative keyboard math (see
// useDropdownPosition), so pickers pin their results near the window top.

import React, { createContext, useContext } from 'react';

const OverlayContext = createContext(false);

export function OverlayProvider({ children }: { children: React.ReactNode }) {
  return <OverlayContext.Provider value={true}>{children}</OverlayContext.Provider>;
}

/** True when running inside the floating overlay window. */
export function useIsOverlay(): boolean {
  return useContext(OverlayContext);
}
