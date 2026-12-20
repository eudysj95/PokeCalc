// PokeCalc — Teams screen
// Lists the user's teams; tap one to manage its 6 Pokemon slots.

import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  StyleSheet,
} from 'react-native';
import { listTeams, createTeam, deleteTeam, type Team } from '@/src/storage/teams';
import { UI } from '@/src/i18n/es';
import TeamDetail from '@/src/components/teams/TeamDetail';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

export default function TeamsScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const [createVisible, setCreateVisible] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');

  const reload = useCallback(() => {
    setTeams(listTeams());
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const handleCreate = useCallback(() => {
    const id = createTeam(newTeamName);
    setNewTeamName('');
    setCreateVisible(false);
    reload();
    // Jump straight into the new team so registration starts immediately.
    setSelectedTeamId(id);
  }, [newTeamName, reload]);

  const handleDelete = useCallback(
    (team: Team) => {
      Alert.alert(UI.teams.deleteTitle, UI.teams.deleteMessage.replace('{name}', team.name), [
        { text: UI.teams.cancel, style: 'cancel' },
        {
          text: UI.teams.delete,
          style: 'destructive',
          onPress: () => {
            deleteTeam(team.id);
            reload();
          },
        },
      ]);
    },
    [reload],
  );

  if (selectedTeamId !== null) {
    return (
      <TeamDetail
        teamId={selectedTeamId}
        onBack={() => {
          setSelectedTeamId(null);
          reload();
        }}
      />
    );
  }

  const renderItem = ({ item }: { item: Team }) => {
    const filled = item.members.filter(Boolean).length;
    return (
      <TouchableOpacity
        style={[styles.card, { borderColor: colors.tabIconDefault + '30' }]}
        activeOpacity={0.7}
        onPress={() => setSelectedTeamId(item.id)}
      >
        <View style={styles.cardContent}>
          <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={[styles.cardMeta, { color: colors.tabIconDefault }]}>
            {UI.teams.membersCount.replace('{filled}', String(filled))}
          </Text>
          <Text style={[styles.cardDate, { color: colors.tabIconDefault }]}>
            {item.updatedAt}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.deleteBtn}
          onPress={() => handleDelete(item)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={[styles.deleteBtnText, { color: '#FF4444' }]}>{UI.teams.delete}</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <TouchableOpacity
        style={[styles.createBtn, { backgroundColor: colors.tint }]}
        onPress={() => setCreateVisible(true)}
        activeOpacity={0.8}
      >
        <Text style={[styles.createBtnText, { color: colors.background }]}>+ {UI.teams.create}</Text>
      </TouchableOpacity>

      {teams.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={[styles.emptyText, { color: colors.tabIconDefault }]}>
            {UI.teams.empty}
          </Text>
          <Text style={[styles.emptyHint, { color: colors.tabIconDefault }]}>
            {UI.teams.emptyHint}
          </Text>
        </View>
      ) : (
        <FlatList
          data={teams}
          renderItem={renderItem}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      )}

      <Modal visible={createVisible} transparent animationType="fade" onRequestClose={() => setCreateVisible(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.dialog, { backgroundColor: colors.background }]}>
            <Text style={[styles.dialogTitle, { color: colors.text }]}>
              {UI.teams.createTitle}
            </Text>
            <TextInput
              style={[
                styles.dialogInput,
                {
                  color: colors.text,
                  borderColor: colors.tabIconDefault + '50',
                  backgroundColor: colors.background,
                },
              ]}
              value={newTeamName}
              onChangeText={setNewTeamName}
              placeholder={UI.teams.createPlaceholder}
              placeholderTextColor={colors.tabIconDefault}
              autoFocus
              maxLength={40}
            />
            <View style={styles.dialogActions}>
              <TouchableOpacity
                style={styles.dialogBtn}
                onPress={() => {
                  setNewTeamName('');
                  setCreateVisible(false);
                }}
              >
                <Text style={[styles.dialogBtnText, { color: colors.tabIconDefault }]}>
                  {UI.teams.cancel}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.dialogBtn} onPress={handleCreate}>
                <Text style={[styles.dialogBtnText, { color: colors.tint, fontWeight: '700' }]}>
                  {UI.teams.createConfirm}
                </Text>
              </TouchableOpacity>
            </View>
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
  createBtn: {
    margin: 12,
    marginBottom: 4,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  createBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  list: {
    padding: 12,
    paddingTop: 4,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
  },
  cardContent: {
    flex: 1,
    gap: 4,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  cardMeta: {
    fontSize: 13,
  },
  cardDate: {
    fontSize: 11,
  },
  deleteBtn: {
    marginLeft: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  deleteBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  separator: {
    height: 8,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptyHint: {
    fontSize: 13,
    textAlign: 'center',
  },
  backdrop: {
    flex: 1,
    backgroundColor: '#00000088',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  dialog: {
    borderRadius: 14,
    padding: 20,
    gap: 14,
  },
  dialogTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  dialogInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  dialogActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  dialogBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  dialogBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
