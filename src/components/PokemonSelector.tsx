// PokeCalc — Searchable Pokemon picker with autocomplete
// Uses the data layer's searchPokemon for <200ms lookup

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
import { searchPokemon, lookupPokemon } from '../data/pokemon';
import { PokemonData } from '../engine/types';
import { trType, UI } from '../i18n/es';
import { useDropdownPosition } from '../hooks/useDropdownPosition';
import { useOverlayRepaint } from '../overlay/useOverlayRepaint';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';


interface PokemonSelectorProps {
  /** Currently selected Pokemon ID (0 = none) */
  selectedId: number;
  /** Called when user selects a Pokemon */
  onSelect: (pokemon: PokemonData) => void;
  /** Placeholder text */
  placeholder?: string;
}

/**
 * Searchable Pokemon picker with autocomplete dropdown.
 * Shows a text input; as user types, matching Pokemon appear in a list below.
 * Tapping a result selects it and closes the list.
 */
export default function PokemonSelector({
  selectedId,
  onSelect,
  placeholder = UI.calculator.searchAttacker,
}: PokemonSelectorProps) {
  useOverlayRepaint();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PokemonData[]>([]);
  const [isFocused, setIsFocused] = useState(false);
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const { inputRef, onFocus: onDropdownFocus } = useDropdownPosition();

  // Selected Pokemon name for display (O(1) Map lookup instead of array scan)
  const selectedPokemon = selectedId > 0 ? lookupPokemon(selectedId) : null;

  const handleChangeText = useCallback((text: string) => {
    setQuery(text);
    if (text.length > 0) {
      setResults(searchPokemon(text));
    } else {
      setResults([]);
    }
  }, []);

  const handleSelect = useCallback(
    (pokemon: PokemonData) => {
      onSelect(pokemon);
      setQuery('');
      setResults([]);
      setIsFocused(false);
      Keyboard.dismiss();
    },
    [onSelect],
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
    if (__DEV__) console.log('[PKPICK] focus (pokemon)');
    clearBlurTimer();
    setIsFocused(true);
    onDropdownFocus();
    if (query.length > 0) {
      setResults(searchPokemon(query));
    }
  }, [query, onDropdownFocus, clearBlurTimer]);

  const handleBlur = useCallback(() => {
    if (__DEV__) console.log('[PKPICK] blur (pokemon) (arming 150ms timer)');
    clearBlurTimer();
    blurTimerRef.current = setTimeout(() => {
      blurTimerRef.current = null;
      if (__DEV__) console.log('[PKPICK] blur timer fired (pokemon) -> input released');
      setIsFocused(false);
    }, 150);
  }, [clearBlurTimer]);

  const showDropdown = isFocused && results.length > 0;

  const resultRows = useMemo(
    () =>
      results.map((item) => (
        <TouchableOpacity
          key={item.id.toString()}
          style={[styles.resultItem, { borderBottomColor: colors.tabIconDefault + '30' }]}
          onPress={() => handleSelect(item)}
          activeOpacity={0.6}
        >
          <Text style={[styles.resultName, { color: colors.text }]}>{item.nameEs ?? item.name}</Text>
          <Text style={[styles.resultTypes, { color: colors.tabIconDefault }]}>
            {item.types.map(trType).join(' / ')}
          </Text>
        </TouchableOpacity>
      )),
    [results, colors, handleSelect],
  );


  return (
    <View style={styles.container}>
      {/* Display selected Pokemon or search input */}
      {selectedPokemon && !isFocused ? (
        <TouchableOpacity
          style={[styles.selectedBadge, { backgroundColor: colors.tint + '20', borderColor: colors.tint }]}
          onPress={() => {
            setQuery('');
            setResults([]);
            pendingFocusRef.current = true;
            setIsFocused(true);
          }}
          activeOpacity={0.7}
        >
          <Text style={[styles.selectedText, { color: colors.tint }]}>
            {selectedPokemon.nameEs ?? selectedPokemon.name}
          </Text>
          <Text style={[styles.typesText, { color: colors.text }]}>
            {selectedPokemon.types.map(trType).join(' / ')}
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
          placeholder={selectedPokemon ? selectedPokemon.name : placeholder}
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
  selectedText: {
    fontSize: 16,
    fontWeight: '600',
  },
  typesText: {
    fontSize: 13,
    marginTop: 2,
  },
  changeHint: {
    fontSize: 11,
    marginTop: 2,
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
  resultName: {
    fontSize: 15,
    fontWeight: '500',
  },
  resultTypes: {
    fontSize: 12,
  },
});
