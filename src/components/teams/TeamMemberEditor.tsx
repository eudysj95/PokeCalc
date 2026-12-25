// PokeCalc — Team member editor
// Modal form to register one Pokemon slot of a team: species, set stats
// (level/nature/EVs/IVs/item/ability) and its 4 moves.

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import type { NatureName, StatName, PokemonInput, MoveInput, TypeName } from '../../engine/types';
import { lookupPokemon } from '../../data/pokemon';
import { lookupMove } from '../../data/moves';
import { MAX_TEAM_MOVES, saveTeamMember, type TeamMember } from '../../storage/teams';
import PokemonSelector from '../PokemonSelector';
import StatInputs from '../StatInputs';
import MovePicker from '../MovePicker';
import HiddenPowerTypePicker from '../HiddenPowerTypePicker';
import { UI } from '../../i18n/es';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

interface TeamMemberEditorProps {
  visible: boolean;
  teamId: number;
  /** Slot being edited (1..6). */
  slot: number;
  /** Existing member for the slot, or null when adding a new one. */
  initialMember: TeamMember | null;
  onClose: () => void;
}

interface EditorState {
  speciesId: number;
  level: number;
  nature: NatureName;
  evs: Partial<Record<StatName, number>>;
  ivs: Partial<Record<StatName, number>>;
  item: string;
  ability: string;
  /** Four move slots; moveId 0 marks an empty slot. Keeps each move's
   *  battle-time flags (star move, Hidden Power chosen type) while editing. */
  moves: MoveInput[];
}

/** Four empty move slots. */
function emptyMoveSlots(): MoveInput[] {
  return Array.from({ length: MAX_TEAM_MOVES }, () => ({ moveId: 0 }));
}

const EMPTY_STATE: EditorState = {
  speciesId: 0,
  level: 50,
  nature: 'hardy',
  evs: {},
  ivs: {},
  item: '',
  ability: '',
  moves: emptyMoveSlots(),
};

function toEditorState(member: TeamMember | null): EditorState {
  if (!member) return { ...EMPTY_STATE, moves: emptyMoveSlots() };
  const moves = member.moves.map((m) => ({ ...m }));
  while (moves.length < MAX_TEAM_MOVES) moves.push({ moveId: 0 });
  return {
    speciesId: member.pokemon.speciesId,
    level: member.pokemon.level,
    nature: member.pokemon.nature,
    evs: { ...member.pokemon.evs },
    ivs: { ...member.pokemon.ivs },
    item: member.pokemon.item ?? '',
    ability: member.pokemon.ability ?? '',
    moves: moves.slice(0, MAX_TEAM_MOVES),
  };
}

export default function TeamMemberEditor({
  visible,
  teamId,
  slot,
  initialMember,
  onClose,
}: TeamMemberEditorProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const [state, setState] = useState<EditorState>(() => toEditorState(initialMember));

  // Re-hydrate every time the modal opens (slot or member may differ).
  useEffect(() => {
    if (visible) setState(toEditorState(initialMember));
  }, [visible, initialMember]);

  const species = state.speciesId > 0 ? lookupPokemon(state.speciesId) : undefined;

  const learnset = useMemo(
    () => (species && species.learnset.length > 0 ? new Set(species.learnset) : undefined),
    [species],
  );

  const handleSpeciesSelect = useCallback((pokemon: { id: number; abilities: string[] }) => {
    setState((prev) => ({
      ...prev,
      speciesId: pokemon.id,
      // Default to the species' first ability so no stale ability carries over.
      ability: pokemon.abilities[0] ?? '',
      moves: emptyMoveSlots(),
    }));
  }, []);

  const handleMoveSelect = useCallback((index: number, moveId: number) => {
    setState((prev) => {
      const moves = [...prev.moves];
      // Re-selecting the same move keeps its flags; a different move drops
      // flags that belonged to the old one.
      if (moves[index].moveId !== moveId) {
        moves[index] = { moveId };
      }
      return { ...prev, moves };
    });
  }, []);

  const handleHiddenPowerTypeChange = useCallback((index: number, type: TypeName) => {
    setState((prev) => {
      const moves = [...prev.moves];
      moves[index] = { ...moves[index], hiddenPowerType: type };
      return { ...prev, moves };
    });
  }, []);

  const handleSave = useCallback(() => {
    if (state.speciesId === 0) return;
    const pokemon: PokemonInput = {
      speciesId: state.speciesId,
      level: state.level,
      nature: state.nature,
      evs: state.evs,
      ivs: state.ivs,
      ...(state.item ? { item: state.item } : {}),
      ...(state.ability ? { ability: state.ability } : {}),
    };
    const moves: MoveInput[] = state.moves.filter((move) => move.moveId > 0);
    saveTeamMember(teamId, slot, { pokemon, moves });
    onClose();
  }, [state, teamId, slot, onClose]);

  const canSave = state.speciesId > 0;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { borderBottomColor: colors.tabIconDefault + '30' }]}>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={[styles.headerAction, { color: colors.tabIconDefault }]}>
              {UI.teams.cancel}
            </Text>
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
            {initialMember ? UI.teams.editorEdit : UI.teams.editorNew}
            {' · '}
            {UI.teams.slotLabel.replace('{n}', String(slot))}
          </Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {!canSave && (
            <Text style={[styles.hint, { color: colors.tabIconDefault }]}>
              {UI.teams.noSpecies}
            </Text>
          )}

          <PokemonSelector
            selectedId={state.speciesId}
            onSelect={handleSpeciesSelect}
            placeholder={UI.calculator.searchAttacker}
          />

          {canSave && species && (
            <>
              <StatInputs
                label=""
                level={state.level}
                nature={state.nature}
                evs={state.evs}
                ivs={state.ivs}
                item={state.item}
                ability={state.ability}
                abilities={species.abilities}
                onLevelChange={(level) => setState((prev) => ({ ...prev, level }))}
                onNatureChange={(nature) => setState((prev) => ({ ...prev, nature }))}
                onEVChange={(stat, value) =>
                  setState((prev) => ({ ...prev, evs: { ...prev.evs, [stat]: value } }))
                }
                onIVChange={(stat, value) =>
                  setState((prev) => ({ ...prev, ivs: { ...prev.ivs, [stat]: value } }))
                }
                onItemChange={(item) => setState((prev) => ({ ...prev, item }))}
                onAbilityChange={(ability) => setState((prev) => ({ ...prev, ability }))}
              />

              <View style={styles.movesSection}>
                <Text style={[styles.movesTitle, { color: colors.text }]}>
                  {UI.teams.movesSection}
                </Text>
                {state.moves.map((move, index) => {
                  const moveData = move.moveId > 0 ? lookupMove(move.moveId) : undefined;
                  const isHiddenPower = moveData?.name === 'Hidden Power';
                  return (
                  <View key={index} style={styles.moveRow}>
                    <View style={styles.movePicker}>
                      <Text style={[styles.moveSlotLabel, { color: colors.tabIconDefault }]}>
                        {UI.teams.moveSlot.replace('{n}', String(index + 1))}
                      </Text>
                      <MovePicker
                        selectedId={move.moveId}
                        isStar={move.isStar ?? false}
                        hiddenPowerType={move.hiddenPowerType}
                        onSelect={(picked) => handleMoveSelect(index, picked.id)}
                        placeholder={UI.calculator.searchMove}
                        learnset={learnset}
                      />
                      {isHiddenPower && (
                        <HiddenPowerTypePicker
                          value={move.hiddenPowerType}
                          onChange={(type) => handleHiddenPowerTypeChange(index, type)}
                        />
                      )}
                    </View>
                    {move.moveId > 0 && (
                      <TouchableOpacity
                        style={styles.clearMove}
                        onPress={() => handleMoveSelect(index, 0)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        accessibilityLabel={UI.teams.clearMove}
                      >
                        <Text style={[styles.clearMoveText, { color: '#FF4444' }]}>×</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  );
                })}
              </View>
            </>
          )}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: colors.tabIconDefault + '30' }]}>
          <TouchableOpacity
            style={[
              styles.saveBtn,
              { backgroundColor: colors.tint, opacity: canSave ? 1 : 0.4 },
            ]}
            onPress={handleSave}
            disabled={!canSave}
            activeOpacity={0.8}
          >
            <Text style={[styles.saveBtnText, { color: colors.background }]}>{UI.teams.save}</Text>
          </TouchableOpacity>
        </View>
      </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
    marginHorizontal: 8,
  },
  headerAction: {
    fontSize: 14,
  },
  headerSpacer: {
    width: 56,
  },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  saveBtn: {
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
  content: {
    padding: 16,
    gap: 16,
    paddingBottom: 48,
  },
  hint: {
    fontSize: 13,
    textAlign: 'center',
  },
  movesSection: {
    gap: 10,
  },
  movesTitle: {
    fontSize: 14,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  moveRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  movePicker: {
    flex: 1,
    gap: 4,
  },
  moveSlotLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  clearMove: {
    paddingBottom: 12,
    paddingHorizontal: 6,
  },
  clearMoveText: {
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '700',
  },
});
