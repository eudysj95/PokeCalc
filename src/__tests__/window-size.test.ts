// PokeCalc — overlay window size
// The clamp keeps the resizable overlay window usable (never smaller than the
// minimum) and on screen (never wider/taller than the screen minus the inset
// that keeps the header reachable).

import {
  clampWindowSize,
  decodeWindowSize,
  encodeWindowSize,
  DEFAULT_WINDOW_SIZE,
  MIN_WINDOW_WIDTH,
  MIN_WINDOW_HEIGHT,
  SCREEN_INSET,
} from '../overlay/windowSize';

const screen = { width: 1080, height: 1920 };

describe('clampWindowSize', () => {
  it('keeps a normal size untouched', () => {
    expect(clampWindowSize({ width: 340, height: 480 }, screen)).toEqual({
      width: 340,
      height: 480,
    });
  });

  it('clamps below the minimum', () => {
    expect(clampWindowSize({ width: 10, height: 10 }, screen)).toEqual({
      width: MIN_WINDOW_WIDTH,
      height: MIN_WINDOW_HEIGHT,
    });
  });

  it('clamps above the screen minus the inset', () => {
    expect(clampWindowSize({ width: 5000, height: 5000 }, screen)).toEqual({
      width: screen.width - SCREEN_INSET,
      height: screen.height - SCREEN_INSET,
    });
  });

  it('never drops below the minimum even on a tiny screen', () => {
    expect(clampWindowSize({ width: 400, height: 400 }, { width: 200, height: 200 })).toEqual({
      width: MIN_WINDOW_WIDTH,
      height: MIN_WINDOW_HEIGHT,
    });
  });

  it('shrinks a saved size that no longer fits the screen', () => {
    // e.g. a tablet-sized save restored on a narrow phone.
    expect(clampWindowSize(DEFAULT_WINDOW_SIZE, { width: 320, height: 480 })).toEqual({
      width: 320 - SCREEN_INSET,
      height: 480 - SCREEN_INSET,
    });
  });

  it('rounds to whole dp', () => {
    expect(clampWindowSize({ width: 340.4, height: 480.6 }, screen)).toEqual({
      width: 340,
      height: 481,
    });
  });
});

describe('encode/decode', () => {
  it('round-trips a size', () => {
    expect(decodeWindowSize(encodeWindowSize({ width: 400, height: 520 }))).toEqual({
      width: 400,
      height: 520,
    });
  });

  it('round-trips after rounding', () => {
    expect(decodeWindowSize(encodeWindowSize({ width: 400.6, height: 519.4 }))).toEqual({
      width: 401,
      height: 519,
    });
  });

  it('rejects missing or malformed values', () => {
    expect(decodeWindowSize(null)).toBeNull();
    expect(decodeWindowSize('')).toBeNull();
    expect(decodeWindowSize('big')).toBeNull();
    expect(decodeWindowSize('340x')).toBeNull();
    expect(decodeWindowSize('340 x 480')).toBeNull();
    expect(decodeWindowSize('-340x480')).toBeNull();
  });
});
