// PokeCalc — Dropdown position vs keyboard
// Autocomplete dropdowns render below their input by default, which hides
// them behind the keyboard for inputs near the bottom of the screen.
// This hook measures the focused input when the keyboard is open and
// flips the dropdown above the input when there is not enough room below.

import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, type TextInput } from 'react-native';

/** Dropdown maxHeight (200) + margins; the minimum clear space we need. */
const DROPDOWN_MIN = 220;

export interface DropdownPosition {
  inputRef: React.RefObject<TextInput | null>;
  /** True when the dropdown should render above the input. */
  dropUp: boolean;
  /** Call from the input's onFocus handler. */
  onFocus: () => void;
  /** Re-measure the input (e.g. after layout changes). */
  reposition: () => void;
}

export function useDropdownPosition(): DropdownPosition {
  const inputRef = useRef<TextInput>(null);
  const [dropUp, setDropUp] = useState(false);
  // Top of the keyboard in screen coordinates while visible; null when hidden.
  const keyboardTopRef = useRef<number | null>(null);

  const reposition = useCallback(() => {
    const node = inputRef.current;
    if (!node?.measureInWindow) return;
    node.measureInWindow((_x, y, _w, h) => {
      const keyboardTop = keyboardTopRef.current;
      if (keyboardTop == null) {
        setDropUp(false);
        return;
      }
      const spaceBelow = keyboardTop - (y + h);
      const spaceAbove = y;
      if (spaceBelow >= DROPDOWN_MIN) setDropUp(false);
      else if (spaceAbove >= DROPDOWN_MIN) setDropUp(true);
      else setDropUp(spaceAbove > spaceBelow);
    });
  }, []);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      if (__DEV__) console.log('[PKPICK] keyboardDidShow');
      keyboardTopRef.current = e.endCoordinates.screenY;
      reposition();
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      if (__DEV__) console.log('[PKPICK] keyboardDidHide');
      keyboardTopRef.current = null;
      setDropUp(false);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [reposition]);

  const onFocus = useCallback(() => {
    // Covers focusing an input while the keyboard is already open
    // (keyboardDidShow only fires when the keyboard first appears).
    reposition();
  }, [reposition]);

  return { inputRef, dropUp, onFocus, reposition };
}
