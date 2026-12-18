// PokeCalc — Generic searchable picker for items and abilities
// Shows the selected value as a badge; tapping opens a search input with
// an autocomplete dropdown (English or Spanish query).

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
import { UI } from '../i18n/es';
import { useDropdownPosition } from '../hooks/useDropdownPosition';
import { useIsOverlay } from '../overlay/OverlayContext';
import DropdownLayer from './DropdownLayer';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

export interface PickerOption {
  /** Canonical (English) name — this is the stored value */
  name: string;
  /** Spanish display name, if it differs */
  nameEs?: string;
  description?: string;
}

interface SearchPickerProps {
  /** Full option list (small: items/abilities) */
  options: PickerOption[];
  /** Currently selected value ('' = none) */
  value: string;
  /** Called when the user selects an option or clears the value */
  onChange: (value: string) => void;
  /** Placeholder for the search input */
  placeholder: string;
}

const MAX_RESULTS = 20;

function displayName(option: PickerOption): string {
  return option.nameEs ?? option.name;
}

/**
 * Searchable single-select picker.
 * Selected state shows a badge (ES name + EN name/description) with a clear
 * button; focused state shows a text input with autocomplete results.
 */
export default function SearchPicker({
  options,
  value,
  onChange,
  placeholder,
}: SearchPickerProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PickerOption[]>([]);
  const [isFocused, setIsFocused] = useState(false);
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const { inputRef, dropUp, onFocus: onDropdownFocus } = useDropdownPosition();
  const isOverlay = useIsOverlay();

  const selected: PickerOption | null = value
    ? options.find((o) => o.name === value) ?? { name: value }
    : null;

  const runSearch = useCallback(
    (text: string) => {
      const q = text.toLowerCase();
      const matches = options
        .filter(
          (o) =>
            o.name.toLowerCase().includes(q) ||
            (o.nameEs != null && o.nameEs.toLowerCase().includes(q)),
        )
        .sort((a, b) => displayName(a).localeCompare(displayName(b)))
        .slice(0, MAX_RESULTS);
      setResults(matches);
    },
    [options],
  );

  const handleChangeText = useCallback(
    (text: string) => {
      setQuery(text);
      if (text.length > 0) runSearch(text);
      else setResults([]);
    },
    [runSearch],
  );

  const handleSelect = useCallback(
    (option: PickerOption) => {
      onChange(option.name);
      setQuery('');
      setResults([]);
      setIsFocused(false);
      Keyboard.dismiss();
    },
    [onChange],
  );

  const handleClear = useCallback(() => {
    onChange('');
    setQuery('');
    setResults([]);
  }, [onChange]);

  const handleFocus = useCallback(() => {
    setIsFocused(true);
    onDropdownFocus();
    if (query.length > 0) runSearch(query);
  }, [query, runSearch, onDropdownFocus]);

  const handleBlur = useCallback(() => {
    // Delay so a tap on a dropdown row registers before it unmounts
    setTimeout(() => setIsFocused(false), 150);
  }, []);

  const showDropdown = isFocused && results.length > 0;
  const selectedEsDiffers = selected != null && selected.nameEs != null && selected.nameEs !== selected.name;

  return (
    <DropdownLayer active={showDropdown} style={styles.container}>
      {selected && !isFocused ? (
        <View
          style={[
            styles.selectedBadge,
            { backgroundColor: colors.tint + '20', borderColor: colors.tint },
          ]}
        >
          <TouchableOpacity
            style={styles.selectedMain}
            activeOpacity={0.7}
            onPress={() => {
              setQuery('');
              setIsFocused(true);
              inputRef.current?.focus();
            }}
          >
            <Text style={[styles.selectedText, { color: colors.tint }]} numberOfLines={1}>
              {displayName(selected)}
            </Text>
            {(selectedEsDiffers || selected.description) && (
              <Text style={[styles.selectedMeta, { color: colors.text }]} numberOfLines={1}>
                {selectedEsDiffers ? selected.name : selected.description}
              </Text>
            )}
            <Text style={[styles.changeHint, { color: colors.tabIconDefault }]}>
              {UI.calculator.tapToChange}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.clearButton}
            onPress={handleClear}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel={UI.stats.tapToClear}
          >
            <Text style={[styles.clearText, { color: colors.tabIconDefault }]}>×</Text>
          </TouchableOpacity>
        </View>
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
          placeholder={selected ? displayName(selected) : placeholder}
          placeholderTextColor={colors.tabIconDefault}
          autoCapitalize="none"
          autoCorrect={false}
        />
      )}

      {showDropdown && (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={[
            styles.dropdown,
            isOverlay || dropUp ? styles.dropdownUp : styles.dropdownDown,
            { backgroundColor: colors.background, borderColor: colors.tabIconDefault },
          ]}
        >
          {results.map((option) => (
            <TouchableOpacity
              key={option.name}
              style={[styles.resultItem, { borderBottomColor: colors.tabIconDefault + '30' }]}
              onPress={() => handleSelect(option)}
              activeOpacity={0.6}
            >
              <Text style={[styles.resultName, { color: colors.text }]} numberOfLines={1}>
                {displayName(option)}
              </Text>
              {(option.nameEs != null && option.nameEs !== option.name) || option.description ? (
                <Text style={[styles.resultMeta, { color: colors.tabIconDefault }]} numberOfLines={1}>
                  {option.nameEs != null && option.nameEs !== option.name
                    ? option.name
                    : option.description}
                </Text>
              ) : null}
            </TouchableOpacity>
          ))}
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
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectedMain: {
    flex: 1,
  },
  selectedText: {
    fontSize: 16,
    fontWeight: '600',
  },
  selectedMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  changeHint: {
    fontSize: 11,
    marginTop: 2,
  },
  clearButton: {
    paddingLeft: 8,
  },
  clearText: {
    fontSize: 22,
    fontWeight: '600',
    lineHeight: 24,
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
  },
  resultName: {
    fontSize: 15,
    fontWeight: '500',
  },
  resultMeta: {
    fontSize: 12,
    marginTop: 2,
  },
});
