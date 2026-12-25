// PokeCalc — Team detail screen
// Shows one team's 6 slots; tap a slot to add/edit its Pokemon.

import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  Modal,
  Share,
  StyleSheet,
  ScrollView,
} from 'react-native';
import {
  getTeam,
  deleteTeam,
  clearTeamMember,
  type Team,
  type TeamMember,
} from '../../storage/teams';
import { lookupPokemon } from '../../data/pokemon';
import { lookupMove } from '../../data/moves';
import { trMove, UI } from '../../i18n/es';
import { buildTeamPaste } from '../../import-export/teamTransfer';
import TeamMemberEditor from './TeamMemberEditor';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

interface TeamDetailProps {
  teamId: number;
  /** Called after leaving the detail (list should reload). */
  onBack: () => void;
}

function movesSummary(member: TeamMember): string {
  if (member.moves.length === 0) return UI.teams.emptySlot;
  return member.moves
    .map((m) => trMove(lookupMove(m.moveId, m.isStar)?.name ?? `#${m.moveId}`))
    .join(' · ');
}

export default function TeamDetail({ teamId, onBack }: TeamDetailProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const [team, setTeam] = useState<Team | null>(null);
  const [editorSlot, setEditorSlot] = useState<number | null>(null);
  const [exportedPaste, setExportedPaste] = useState<string | null>(null);

  const reload = useCallback(() => {
    setTeam(getTeam(teamId));
  }, [teamId]);

  useEffect(() => {
    reload();
  }, [reload]);

  const handleDeleteTeam = useCallback(() => {
    if (!team) return;
    Alert.alert(UI.teams.deleteTitle, UI.teams.deleteMessage.replace('{name}', team.name), [
      { text: UI.teams.cancel, style: 'cancel' },
      {
        text: UI.teams.delete,
        style: 'destructive',
        onPress: () => {
          deleteTeam(teamId);
          onBack();
        },
      },
    ]);
  }, [team, teamId, onBack]);

  const handleClearSlot = useCallback(
    (slot: number, member: TeamMember) => {
      const species = lookupPokemon(member.pokemon.speciesId);
      const name = species?.nameEs ?? species?.name ?? `#${member.pokemon.speciesId}`;
      Alert.alert(UI.teams.removeTitle, UI.teams.removeMessage.replace('{name}', name), [
        { text: UI.teams.cancel, style: 'cancel' },
        {
          text: UI.teams.remove,
          style: 'destructive',
          onPress: () => {
            clearTeamMember(teamId, slot);
            reload();
          },
        },
      ]);
    },
    [teamId, reload],
  );

  const handleExport = useCallback(() => {
    if (!team) return;
    const paste = buildTeamPaste(team);
    if (!paste) {
      Alert.alert(UI.teams.exportTitle, UI.teams.exportEmpty, [
        { text: UI.teams.exportClose },
      ]);
      return;
    }
    setExportedPaste(paste);
    Share.share({ message: paste, title: team.name }).catch(() => {});
  }, [team]);

  if (!team) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <TouchableOpacity style={styles.back} onPress={onBack}>
          <Text style={[styles.backText, { color: colors.tint }]}>‹</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const filled = team.members.filter(Boolean).length;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.topBar, { borderBottomColor: colors.tabIconDefault + '30' }]}>
        <TouchableOpacity style={styles.back} onPress={onBack} hitSlop={{ top: 8, bottom: 8 }}>
          <Text style={[styles.backText, { color: colors.tint }]}>‹</Text>
        </TouchableOpacity>
        <View style={styles.topTitles}>
          <Text style={[styles.teamName, { color: colors.text }]} numberOfLines={1}>
            {team.name}
          </Text>
          <Text style={[styles.teamMeta, { color: colors.tabIconDefault }]}>
            {UI.teams.membersCount.replace('{filled}', String(filled))}
          </Text>
        </View>
        <TouchableOpacity onPress={handleExport} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={[styles.exportTeam, { color: colors.tint }]}>{UI.teams.export}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={handleDeleteTeam} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={[styles.deleteTeam, { color: '#FF4444' }]}>{UI.teams.delete}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.list}>
        {team.members.map((member, index) => {
          const slot = index + 1;
          const species = member ? lookupPokemon(member.pokemon.speciesId) : undefined;
          const name = species?.nameEs ?? species?.name;
          return (
            <View
              key={slot}
              style={[styles.slotCard, { borderColor: colors.tabIconDefault + '30' }]}
            >
              <TouchableOpacity
                style={styles.slotMain}
                onPress={() => setEditorSlot(slot)}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.slotNumber,
                    { backgroundColor: member ? colors.tint : colors.tabIconDefault + '30' },
                  ]}
                >
                  <Text
                    style={[styles.slotNumberText, { color: member ? colors.background : colors.text }]}
                  >
                    {slot}
                  </Text>
                </View>
                <View style={styles.slotInfo}>
                  <Text style={[styles.slotName, { color: colors.text }]} numberOfLines={1}>
                    {member && name ? name : UI.teams.emptySlot}
                  </Text>
                  {member ? (
                    <>
                      <Text
                        style={[styles.slotMeta, { color: colors.tabIconDefault }]}
                        numberOfLines={1}
                      >
                        {`Nv ${member.pokemon.level} · ${member.pokemon.nature}${
                          member.pokemon.item ? ` · ${member.pokemon.item}` : ''
                        }`}
                      </Text>
                      <Text
                        style={[styles.slotMoves, { color: colors.tabIconDefault }]}
                        numberOfLines={1}
                      >
                        {movesSummary(member)}
                      </Text>
                    </>
                  ) : (
                    <Text style={[styles.slotHint, { color: colors.tabIconDefault }]}>
                      {UI.teams.editorNew}
                    </Text>
                  )}
                </View>
                <Text style={[styles.editHint, { color: colors.tint }]}>
                  {member ? UI.teams.editorEdit : '+'}
                </Text>
              </TouchableOpacity>
              {member && (
                <TouchableOpacity
                  style={styles.removeBtn}
                  onPress={() => handleClearSlot(slot, member)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={[styles.removeText, { color: '#FF4444' }]}>
                    {UI.teams.remove}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}
        <Text style={[styles.footerHint, { color: colors.tabIconDefault }]}>
          {UI.teams.emptyHint}
        </Text>
      </ScrollView>

      <TeamMemberEditor
        visible={editorSlot !== null}
        teamId={teamId}
        slot={editorSlot ?? 1}
        initialMember={editorSlot !== null ? team.members[editorSlot - 1] : null}
        onClose={() => {
          setEditorSlot(null);
          reload();
        }}
      />

      <Modal
        visible={exportedPaste !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setExportedPaste(null)}
      >
        <View style={styles.exportBackdrop}>
          <View style={[styles.exportDialog, { backgroundColor: colors.background }]}>
            <Text style={[styles.exportTitle, { color: colors.text }]}>
              {UI.teams.exportTitle}
            </Text>
            <ScrollView
              style={[styles.exportScroll, { borderColor: colors.tabIconDefault + '50' }]}
            >
              <Text selectable style={[styles.exportPaste, { color: colors.text }]}>
                {exportedPaste ?? ''}
              </Text>
            </ScrollView>
            <TouchableOpacity
              style={styles.exportCloseBtn}
              onPress={() => setExportedPaste(null)}
            >
              <Text style={[styles.exportCloseText, { color: colors.tint }]}>
                {UI.teams.exportClose}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  back: {
    paddingHorizontal: 6,
  },
  backText: {
    fontSize: 28,
    lineHeight: 30,
    fontWeight: '600',
  },
  topTitles: {
    flex: 1,
  },
  teamName: {
    fontSize: 16,
    fontWeight: '700',
  },
  teamMeta: {
    fontSize: 12,
  },
  deleteTeam: {
    fontSize: 13,
    fontWeight: '600',
  },
  exportTeam: {
    fontSize: 13,
    fontWeight: '600',
  },
  list: {
    padding: 12,
    gap: 8,
    paddingBottom: 32,
  },
  slotCard: {
    borderWidth: 1,
    borderRadius: 10,
    paddingRight: 8,
  },
  slotMain: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingLeft: 10,
    gap: 10,
  },
  slotNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotNumberText: {
    fontSize: 13,
    fontWeight: '700',
  },
  slotInfo: {
    flex: 1,
    gap: 1,
  },
  slotName: {
    fontSize: 15,
    fontWeight: '700',
  },
  slotMeta: {
    fontSize: 12,
  },
  slotMoves: {
    fontSize: 11,
  },
  slotHint: {
    fontSize: 12,
    fontStyle: 'italic',
  },
  editHint: {
    fontSize: 12,
    fontWeight: '700',
  },
  removeBtn: {
    alignSelf: 'flex-start',
    paddingLeft: 48,
    paddingBottom: 10,
  },
  removeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  footerHint: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 16,
  },
  exportBackdrop: {
    flex: 1,
    backgroundColor: '#00000088',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  exportDialog: {
    borderRadius: 14,
    padding: 18,
    gap: 12,
    maxHeight: '80%',
  },
  exportTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  exportScroll: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    maxHeight: 320,
  },
  exportPaste: {
    fontSize: 13,
    lineHeight: 18,
  },
  exportCloseBtn: {
    alignSelf: 'flex-end',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  exportCloseText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
