// PokeCalc — Team picker modal for the calculator
// Lets the user load one of their registered team members as the attacker or
// the defender without re-entering the set by hand.

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { listTeams, type Team, type TeamMember } from '../../storage/teams';
import { lookupPokemon } from '../../data/pokemon';
import { lookupMove } from '../../data/moves';
import { trMove, UI } from '../../i18n/es';
import { useCalculatorActions } from '../../context/CalculatorContext';
import { useIsOverlay } from '../../overlay/OverlayContext';
import { useOverlayRepaint } from '../../overlay/useOverlayRepaint';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

interface TeamPickerModalProps {
  visible: boolean;
  /** Which calculator side receives the loaded member. */
  side: 'attacker' | 'defender';
  onClose: () => void;
}

function memberSummary(member: TeamMember): string {
  const item = member.pokemon.item ? ` · ${member.pokemon.item}` : '';
  const ability = member.pokemon.ability ? ` · ${member.pokemon.ability}` : '';
  return `Nv ${member.pokemon.level}${item}${ability}`;
}

function memberMoves(member: TeamMember): string {
  if (member.moves.length === 0) return UI.teams.emptySlot;
  return member.moves
    .map((m) => trMove(lookupMove(m.moveId, m.isStar)?.name ?? `#${m.moveId}`))
    .join(' · ');
}

export default function TeamPickerModal({ visible, side, onClose }: TeamPickerModalProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const isOverlay = useIsOverlay();
  useOverlayRepaint();
  const { loadTeamMember } = useCalculatorActions();
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);

  // Reload on every open so edits from the Equipos tab show up immediately.
  useEffect(() => {
    if (!visible) return;
    const loaded = listTeams();
    setTeams(loaded);
    setSelectedTeamId(loaded.length > 0 ? loaded[0].id : null);
  }, [visible]);

  const selectedTeam = useMemo(
    () => teams.find((t) => t.id === selectedTeamId) ?? teams[0] ?? null,
    [teams, selectedTeamId],
  );

  const handleLoad = useCallback(
    (member: TeamMember) => {
      loadTeamMember(side, member);
      onClose();
    },
    [loadTeamMember, side, onClose],
  );

  const content = (
    <View style={styles.backdrop}>
      <View style={[styles.card, { backgroundColor: colors.background }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>{UI.teams.pickerTitle}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={[styles.close, { color: colors.tabIconDefault }]}>×</Text>
            </TouchableOpacity>
          </View>

          {teams.length === 0 ? (
            <Text style={[styles.empty, { color: colors.tabIconDefault }]}>
              {UI.teams.pickerEmpty}
            </Text>
          ) : (
            <>
              {teams.length > 1 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.teamScroller}
                >
                  {teams.map((team) => {
                    const active = team.id === selectedTeam?.id;
                    return (
                      <TouchableOpacity
                        key={team.id}
                        style={[
                          styles.teamChip,
                          {
                            backgroundColor: active ? colors.tint : 'transparent',
                            borderColor: active ? colors.tint : colors.tabIconDefault + '40',
                          },
                        ]}
                        onPress={() => setSelectedTeamId(team.id)}
                      >
                        <Text
                          style={[
                            styles.teamChipText,
                            { color: active ? colors.background : colors.text },
                          ]}
                        >
                          {team.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}

              <Text style={[styles.teamName, { color: colors.tabIconDefault }]}>
                {selectedTeam?.name ?? ''}
              </Text>

              <ScrollView style={styles.list}>
                {selectedTeam?.members.map((member, index) => {
                  const slot = index + 1;
                  if (!member) {
                    return (
                      <View
                        key={slot}
                        style={[styles.memberRow, { borderColor: colors.tabIconDefault + '20' }]}
                      >
                        <Text style={[styles.slot, { color: colors.tabIconDefault }]}>
                          {slot}
                        </Text>
                        <Text style={[styles.emptySlot, { color: colors.tabIconDefault }]}>
                          {UI.teams.emptySlot}
                        </Text>
                      </View>
                    );
                  }
                  const species = lookupPokemon(member.pokemon.speciesId);
                  return (
                    <TouchableOpacity
                      key={slot}
                      style={[styles.memberRow, { borderColor: colors.tabIconDefault + '30' }]}
                      onPress={() => handleLoad(member)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.slot, { color: colors.tabIconDefault }]}>{slot}</Text>
                      <View style={styles.memberInfo}>
                        <Text style={[styles.memberName, { color: colors.text }]} numberOfLines={1}>
                          {species?.nameEs ?? species?.name ?? `#${member.pokemon.speciesId}`}
                        </Text>
                        <Text
                          style={[styles.memberMeta, { color: colors.tabIconDefault }]}
                          numberOfLines={1}
                        >
                          {memberSummary(member)}
                        </Text>
                        <Text
                          style={[styles.memberMoves, { color: colors.tabIconDefault }]}
                          numberOfLines={1}
                        >
                          {memberMoves(member)}
                        </Text>
                      </View>
                      <Text style={[styles.loadHint, { color: colors.tint }]}>
                        {UI.teams.pickerLoad}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </>
          )}
        </View>
    </View>
  );

  if (isOverlay) {
    if (!visible) return null;
    return <View style={[StyleSheet.absoluteFill, styles.overlayHost]}>{content}</View>;
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {content}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#00000088',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  overlayHost: {
    zIndex: 50,
    elevation: 20,
    borderRadius: 12,
    overflow: 'hidden',
  },
  card: {
    borderRadius: 14,
    padding: 16,
    maxHeight: '80%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  close: {
    fontSize: 24,
    lineHeight: 26,
    paddingHorizontal: 6,
  },
  empty: {
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 24,
  },
  teamScroller: {
    flexGrow: 0,
    marginBottom: 8,
  },
  teamChip: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 6,
  },
  teamChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  teamName: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 6,
  },
  list: {
    flexGrow: 0,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 8,
    gap: 10,
  },
  slot: {
    fontSize: 13,
    fontWeight: '700',
    width: 16,
    textAlign: 'center',
  },
  emptySlot: {
    fontSize: 13,
    fontStyle: 'italic',
  },
  memberInfo: {
    flex: 1,
    gap: 1,
  },
  memberName: {
    fontSize: 15,
    fontWeight: '700',
  },
  memberMeta: {
    fontSize: 12,
  },
  memberMoves: {
    fontSize: 11,
  },
  loadHint: {
    fontSize: 12,
    fontWeight: '700',
  },
});
