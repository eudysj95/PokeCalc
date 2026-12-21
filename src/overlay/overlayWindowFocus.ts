// PokeCalc — Overlay window focus while editing text.
//
// The expanded overlay window must be FLAG_NOT_FOCUSABLE most of the time:
// a focusable overlay steals Android window focus from the app behind it
// (the MMO), and games commonly ignore input while unfocused. Keyboards,
// however, only attach to a focusable window — so the window takes focus
// exactly while a TextInput inside it is focused and releases it right
// after the keyboard closes.
//
// Focus is ref-counted and debounced so switching input→input never drops
// the keyboard mid-edit. Outside the overlay (no applier registered) every
// call is a no-op.

let focusedInputs = 0;
let releaseTimer: ReturnType<typeof setTimeout> | null = null;
let applier: ((focused: boolean) => void) | null = null;

/** OverlayBubble registers the native bridge here while mounted. */
export function registerOverlayFocusApplier(
  apply: ((focused: boolean) => void) | null,
): void {
  applier = apply;
}

function clearReleaseTimer(): void {
  if (releaseTimer != null) {
    clearTimeout(releaseTimer);
    releaseTimer = null;
  }
}

function applyFocus(focused: boolean): void {
  clearReleaseTimer();
  try {
    applier?.(focused);
  } catch {
    // Native side unavailable — nothing to do.
  }
}

/** Called from TextInput onFocus/onBlur inside the overlay tree. */
export function overlayInputFocused(focused: boolean): void {
  if (!applier) return;
  focusedInputs = Math.max(0, focusedInputs + (focused ? 1 : -1));
  if (focusedInputs > 0) {
    applyFocus(true);
  } else if (releaseTimer == null) {
    // Debounce: an input→input move blurs first and focuses next within
    // the same tick; releasing here would flicker the keyboard.
    releaseTimer = setTimeout(() => {
      releaseTimer = null;
      if (focusedInputs === 0) {
        try {
          applier?.(false);
        } catch {
          // Native side unavailable — nothing to do.
        }
      }
    }, 150);
  }
}

/**
 * Force-release window focus (keyboardDidHide): the input may still hold
 * view focus after the IME closes, which would keep the window focusable
 * and the game behind unfocused until the next tap.
 */
export function releaseOverlayWindowFocus(): void {
  if (!applier) return;
  focusedInputs = 0;
  applyFocus(false);
}
