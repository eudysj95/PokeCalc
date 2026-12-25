// PokeCalc — Move selector with type/power display
// Uses the data layer's searchMoves for lookup

import React, { useState, useCallback, useMemo, useEffect } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  Text,
  StyleSheet,
  Keyboard,
  ScrollView,
} from 'react-native';
import { searchMoves, lookupMove, hasStarVariant, getStarMoves } from '../data/moves';
import { MoveData, TypeName } from '../engine/types';
import { trMove, trType, trCategory, UI } from '../i18n/es';
import { useDropdownPosition } from '../hooks/useDropdownPosition';
import { useOverlayRepaint } from '../overlay/useOverlayRepaint';
import { overlayInputFocused } from '../overlay/overlayWindowFocus';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

interface MovePickerProps {
  /** Currently selected move ID (0 = none) */
  selectedId: number;
  /** Whether star mode is active */
  isStar: boolean;
  /** Called when user selects a move */
  onSelect: (move: MoveData, isStar: boolean) => void;
  /** Placeholder text */
  placeholder?: string;
  /** When set, only these move IDs are offered (the attacker's learnset). */
  learnset?: ReadonlySet<number>;
  /** Chosen Hidden Power type (PokeMMO: freely selectable). */
  hiddenPowerType?: TypeName;
}

/** Map type names to display colors */
const TYPE_COLORS: Record<TypeName, string> = {
  NORMAL: '#A8A878',
  FIRE: '#F08030',
  WATER: '#6890F0',
  GRASS: '#78C850',
  ELECTRIC: '#F8D030',
  ICE: '#98D8D8',
  FIGHTING: '#C03028',
  POISON: '#A040A0',
  GROUND: '#E0C068',
  FLYING: '#A890F0',
  PSYCHIC: '#F85888',
  BUG: '#A8B820',
  ROCK: '#B8A038',
  GHOST: '#705898',
  DRAGON: '#7038F8',
  DARK: '#705848',
  STEEL: '#B8B8D0',
};

/**
 * Move selector with type badge and power display.
 * Shows search input with autocomplete; selected move shows type color, power, and category.
 */
export default function MovePicker({
  selectedId,
  isStar,
  onSelect,
  placeholder = UI.calculator.searchMove,
  learnset,
  hiddenPowerType,
}: MovePickerProps) {
  useOverlayRepaint();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<MoveData[]>([]);
  const [isFocused, setIsFocused] = useState(false);
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const { inputRef, onFocus: onDropdownFocus } = useDropdownPosition();

  // O(1) Map lookup instead of array scan + sort on every render
  const selectedMove = selectedId > 0 ? lookupMove(selectedId) : null;
  const effectiveMove = selectedMove
    ? isStar && hasStarVariant(selectedMove.id)
      ? getStarMoves(selectedMove.id)[0] ?? selectedMove
      : selectedMove
    : null;

  const handleChangeText = useCallback((text: string) => {
    setQuery(text);
    if (text.length > 0) {
      setResults(searchMoves(text, learnset));
    } else {
      setResults([]);
    }
  }, [learnset]);

  const handleSelect = useCallback(
    (move: MoveData) => {
      const starAvailable = hasStarVariant(move.id);
      onSelect(move, starAvailable ? isStar : false);
      setQuery('');
      setResults([]);
      setIsFocused(false);
      Keyboard.dismiss();
    },
    [onSelect, isStar],
  );

  const blurTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearBlurTimer = useCallback(() => {
    if (blurTimerRef.current != null) {
      clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
  }, []);

  // Cancel any pending blur timer when the component unmounts.
  useEffect(() => clearBlurTimer, [clearBlurTimer]);

  // Focus the input after it mounts when entering edit mode from the badge.
  const pendingFocusRef = React.useRef(false);

  useEffect(() => {
    if (pendingFocusRef.current && isFocused && inputRef.current) {
      pendingFocusRef.current = false;
      inputRef.current.focus();
    }
  }, [isFocused]);

  const handleFocus = useCallback(() => {
    overlayInputFocused(true);
    clearBlurTimer();
    setIsFocused(true);
    onDropdownFocus();
    if (query.length > 0) {
      setResults(searchMoves(query, learnset));
    }
  }, [query, onDropdownFocus, learnset, clearBlurTimer]);

  const handleBlur = useCallback(() => {
    overlayInputFocused(false);
    clearBlurTimer();
    blurTimerRef.current = setTimeout(() => {
      blurTimerRef.current = null;
      setIsFocused(false);
    }, 150);
  }, [clearBlurTimer]);

  // Hidden Power displays its chosen legal type instead of the base Normal.
  const displayType = useCallback(
    (move: MoveData): TypeName =>
      move.name === 'Hidden Power' && hiddenPowerType && hiddenPowerType !== 'NORMAL'
        ? hiddenPowerType
        : move.type,
    [hiddenPowerType],
  );

  const showDropdown = isFocused && results.length > 0;

  const resultRows = useMemo(
    () =>
      results.map((item) => {
        const type = displayType(item);
        return (
          <TouchableOpacity
            key={item.isStar ? `star-${item.id}` : item.id.toString()}
            style={[styles.resultItem, { borderBottomColor: colors.tabIconDefault + '30' }]}
            onPress={() => handleSelect(item)}
            activeOpacity={0.6}
          >
            <View style={styles.resultRow}>
              <View style={[styles.typeBadge, { backgroundColor: TYPE_COLORS[type] }]}>
                <Text style={styles.typeText}>{trType(type)}</Text>
              </View>
              <Text style={[styles.resultName, { color: colors.text }]}>{trMove(item.name)}</Text>
            </View>
            <Text style={[styles.resultMeta, { color: colors.tabIconDefault }]}>
              {item.basePower} BP · {trCategory(item.category)}
            </Text>
          </TouchableOpacity>
        );
      }),
    [results, colors, handleSelect, displayType],
  );

  return (
    <View style={styles.container}>
      {/* Display selected move or search input */}
      {effectiveMove && !isFocused ? (
        <TouchableOpacity
          style={[
            styles.selectedBadge,
            {
              backgroundColor: TYPE_COLORS[displayType(effectiveMove)] + '20',
              borderColor: TYPE_COLORS[displayType(effectiveMove)],
            },
          ]}
          onPress={() => {
            setQuery('');
            setResults([]);
            pendingFocusRef.current = true;
            setIsFocused(true);
          }}
          activeOpacity={0.7}
        >
          <View style={styles.selectedRow}>
            <View
              style={[styles.typeBadge, { backgroundColor: TYPE_COLORS[displayType(effectiveMove)] }]}
            >
              <Text style={styles.typeText}>{trType(displayType(effectiveMove))}</Text>
            </View>
            <Text style={[styles.selectedName, { color: colors.text }]}>
              {trMove(effectiveMove.name)}
            </Text>
            {isStar && <Text style={styles.starSymbol}>★</Text>}
          </View>
          <Text style={[styles.selectedMeta, { color: colors.tabIconDefault }]}>
            {effectiveMove.basePower} BP · {trCategory(effectiveMove.category)}
            {isStar && effectiveMove.starBasePower ? ` → ${effectiveMove.starBasePower} BP ★` : ''}
          </Text>
          <Text style={[styles.changeHint, { color: colors.tabIconDefault }]}>
            {UI.calculator.tapToChange}
          </Text>
        </TouchableOpacity>
      ) : (
        <TextInput
          ref={inputRef}
          style={[
            styles.input,
            {
              color: colors.text,
              borderColor: colors.tint,
              backgroundColor: colors.background,
            },
          ]}
          value={query}
          onChangeText={handleChangeText}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder={effectiveMove ? trMove(effectiveMove.name) : placeholder}
          placeholderTextColor={colors.tabIconDefault}
          autoCapitalize="none"
          autoCorrect={false}
        />
      )}

      {showDropdown && (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled
          style={[
            styles.dropdownInline,
            { backgroundColor: colors.background, borderColor: colors.tabIconDefault },
          ]}
        >
          {resultRows}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    zIndex: 1,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  selectedBadge: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  selectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  selectedName: {
    fontSize: 16,
    fontWeight: '600',
  },
  starSymbol: {
    fontSize: 16,
    color: '#FFD700',
  },
  selectedMeta: {
    fontSize: 13,
    marginTop: 4,
  },
  changeHint: {
    fontSize: 11,
    marginTop: 2,
  },
  typeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  typeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  dropdownInline: {
    marginTop: 4,
    borderWidth: 1,
    borderRadius: 8,
    maxHeight: 200,
    overflow: 'hidden',
  },
  resultItem: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  resultName: {
    fontSize: 15,
    fontWeight: '500',
  },
  resultMeta: {
    fontSize: 12,
  },
});
