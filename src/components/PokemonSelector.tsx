// PokeCalc — Searchable Pokemon picker with autocomplete
// Uses the data layer's searchPokemon for <200ms lookup

import React, { useState, useCallback } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  Text,
  StyleSheet,
  Keyboard,
  ScrollView,
} from 'react-native';
import { searchPokemon, getAllPokemon } from '../data/pokemon';
import { PokemonData } from '../engine/types';
import { trType, UI } from '../i18n/es';
import { useDropdownPosition } from '../hooks/useDropdownPosition';
import { useIsOverlay } from '../overlay/OverlayContext';
import DropdownLayer from './DropdownLayer';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
const CODE_VERSION = 'r6';
console.log(`[PKSEL-DBG] code ${CODE_VERSION} loaded`);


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
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PokemonData[]>([]);
  const [isFocused, setIsFocused] = useState(false);
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const { inputRef, dropUp, onFocus: onDropdownFocus } = useDropdownPosition();
  const isOverlay = useIsOverlay();

  // Selected Pokemon name for display
  const selectedPokemon = selectedId > 0 ? getAllPokemon().find((p) => p.id === selectedId) : null;

  const handleChangeText = useCallback((text: string) => {
    setQuery(text);
    if (text.length > 0) {
      const matches = searchPokemon(text);
      console.log(`[PKSEL-DBG] change q="${text}" results=${matches.length}`);
      setResults(matches);
    } else {
      console.log('[PKSEL-DBG] change q="" cleared');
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

  const handleFocus = useCallback(() => {
    console.log('[PKSEL-DBG] focus');
    setIsFocused(true);
    onDropdownFocus();
    inputRef.current?.measureInWindow((x, y, w, h) =>
      console.log(
        `[PKSEL-DBG] input inWindow x=${Math.round(x)} y=${Math.round(y)} w=${Math.round(w)} h=${Math.round(h)}`,
      ),
    );
    if (query.length > 0) {
      setResults(searchPokemon(query));
    }
  }, [query, onDropdownFocus, inputRef]);

  const handleBlur = useCallback(() => {
    console.log('[PKSEL-DBG] blur');
    // Delay to allow tap on list item to register
    setTimeout(() => setIsFocused(false), 150);
  }, []);

  const showDropdown = isFocused && results.length > 0;
  console.log(`[PKSEL-DBG] render focused=${isFocused} results=${results.length} show=${showDropdown} overlay=${isOverlay}`);

  const resultRows = results.map((item) => (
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
  ));


  return (
    <DropdownLayer active={showDropdown} style={styles.container}>
      {/* Display selected Pokemon or search input */}
      {selectedPokemon && !isFocused ? (
        <TouchableOpacity
          style={[styles.selectedBadge, { backgroundColor: colors.tint + '20', borderColor: colors.tint }]}
          onPress={() => {
            setQuery('');
            setIsFocused(true);
            inputRef.current?.focus();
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

      {/* Results — inline in the overlay (absolute lists get clipped there),
          floating dropdown in the main app. */}
      {showDropdown && isOverlay && (
        <View
          onLayout={(e) => {
            console.log(
              `[PKSEL-DBG] dropdown layout x=${Math.round(e.nativeEvent.layout.x)} y=${Math.round(e.nativeEvent.layout.y)} w=${Math.round(e.nativeEvent.layout.width)} h=${Math.round(e.nativeEvent.layout.height)}`,
            );
            containerRef.current?.measureInWindow((cx, cy) =>
              console.log(
                `[PKSEL-DBG] dropdown inWindow x=${Math.round(cx + e.nativeEvent.layout.x)} y=${Math.round(cy + e.nativeEvent.layout.y)} w=${Math.round(e.nativeEvent.layout.width)} h=${Math.round(e.nativeEvent.layout.height)}`,
              ),
            );
          }}
          style={[
            styles.dropdownInline,
            { backgroundColor: colors.background, borderColor: colors.tabIconDefault },
          ]}
        >
          {resultRows}
        </View>
      )}
      {showDropdown && !isOverlay && (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={[
            styles.dropdown,
            dropUp ? styles.dropdownUp : styles.dropdownDown,
            { backgroundColor: colors.background, borderColor: colors.tabIconDefault },
          ]}
        >
          {resultRows}
        </ScrollView>
      )}
    </DropdownLayer>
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
  dropdown: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderWidth: 1,
    borderRadius: 8,
    maxHeight: 200,
    overflow: 'hidden',
    zIndex: 10,
    elevation: 12,
  },
  dropdownInline: {
    marginTop: 4,
    borderWidth: 1,
    borderRadius: 8,
    maxHeight: 200,
    overflow: 'hidden',
  },
  dropdownDown: {
    top: '100%',
    marginTop: 4,
  },
  dropdownUp: {
    bottom: '100%',
    marginBottom: 4,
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
