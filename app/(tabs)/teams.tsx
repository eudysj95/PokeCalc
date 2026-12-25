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
  ScrollView,
  StyleSheet,
} from 'react-native';
import {
  listTeams,
  createTeam,
  deleteTeam,
  saveTeamMember,
  type Team,
} from '@/src/storage/teams';
import { UI } from '@/src/i18n/es';
import { parseMultiPaste } from '@/src/import-export/parser';
import { resolvePokepasteInput } from '@/src/import-export/pokepaste';
import { importParsedSets } from '@/src/import-export/teamTransfer';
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
  const [importVisible, setImportVisible] = useState(false);
  const [importText, setImportText] = useState('');
  const [importName, setImportName] = useState('');
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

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

  const openImport = useCallback(() => {
    setImportText('');
    setImportName('');
    setImportErrors([]);
    setImportSuccess(null);
    setImporting(false);
    setImportVisible(true);
  }, []);

  const closeImport = useCallback(() => {
    if (importing) return;
    setImportVisible(false);
    setImportText('');
    setImportName('');
    setImportErrors([]);
    setImportSuccess(null);
  }, [importing]);

  const handleImport = useCallback(async () => {
    if (importing) return;
    setImporting(true);
    setImportErrors([]);
    setImportSuccess(null);

    const resolved = await resolvePokepasteInput(importText);
    if (!resolved.ok) {
      setImportErrors([resolved.error]);
      setImporting(false);
      return;
    }

    const result = importParsedSets(parseMultiPaste(resolved.text), importName, {
      createTeam,
      saveTeamMember,
    });
    setImportErrors(result.errors);
    if (result.savedCount > 0 && result.teamId !== null) {
      setImportSuccess(
        UI.teams.importSuccess.replace('{count}', String(result.savedCount)),
      );
      setImportText('');
      setImportName('');
      reload();
    }
    setImporting(false);
  }, [importText, importName, importing, reload]);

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
      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={[styles.createBtn, { backgroundColor: colors.tint }]}
          onPress={() => setCreateVisible(true)}
          activeOpacity={0.8}
        >
          <Text style={[styles.createBtnText, { color: colors.background }]}>+ {UI.teams.create}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.importBtn, { borderColor: colors.tint }]}
          onPress={openImport}
          activeOpacity={0.8}
        >
          <Text style={[styles.importBtnText, { color: colors.tint }]}>{UI.teams.import}</Text>
        </TouchableOpacity>
      </View>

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

      <Modal
        visible={importVisible}
        transparent
        animationType="fade"
        onRequestClose={closeImport}
      >
        <View style={styles.backdrop}>
          <View style={[styles.dialog, { backgroundColor: colors.background }]}>
            <Text style={[styles.dialogTitle, { color: colors.text }]}>
              {UI.teams.importTitle}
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
              value={importName}
              onChangeText={setImportName}
              placeholder={UI.teams.importNamePlaceholder}
              placeholderTextColor={colors.tabIconDefault}
              maxLength={40}
              editable={!importing}
            />
            <TextInput
              style={[
                styles.dialogInput,
                styles.importPasteInput,
                {
                  color: colors.text,
                  borderColor: colors.tabIconDefault + '50',
                  backgroundColor: colors.background,
                },
              ]}
              value={importText}
              onChangeText={setImportText}
              placeholder={UI.teams.importPlaceholder}
              placeholderTextColor={colors.tabIconDefault}
              multiline
              numberOfLines={6}
              textAlignVertical="top"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!importing}
            />
            {importing && (
              <Text style={[styles.importStatus, { color: colors.tabIconDefault }]}>
                {UI.teams.importing}
              </Text>
            )}
            {importSuccess && (
              <Text style={[styles.importSuccess, { color: colors.tint }]}>
                {importSuccess}
              </Text>
            )}
            {importErrors.length > 0 && (
              <ScrollView style={styles.importErrors} nestedScrollEnabled>
                {importErrors.map((error, index) => (
                  <Text
                    key={`${index}-${error}`}
                    style={[styles.importErrorText, { color: '#FF4444' }]}
                  >
                    {error}
                  </Text>
                ))}
              </ScrollView>
            )}
            <View style={styles.dialogActions}>
              <TouchableOpacity
                style={styles.dialogBtn}
                onPress={closeImport}
                disabled={importing}
              >
                <Text style={[styles.dialogBtnText, { color: colors.tabIconDefault }]}>
                  {importSuccess ? UI.teams.importClose : UI.teams.cancel}
                </Text>
              </TouchableOpacity>
              {!importSuccess && (
                <TouchableOpacity
                  style={styles.dialogBtn}
                  onPress={handleImport}
                  disabled={importing}
                >
                  <Text
                    style={[
                      styles.dialogBtnText,
                      {
                        color: importing ? colors.tabIconDefault : colors.tint,
                        fontWeight: '700',
                      },
                    ]}
                  >
                    {importing ? UI.teams.importing : UI.teams.importConfirm}
                  </Text>
                </TouchableOpacity>
              )}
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
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    margin: 12,
    marginBottom: 4,
  },
  createBtn: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  createBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  importBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  importBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  importPasteInput: {
    minHeight: 120,
  },
  importStatus: {
    fontSize: 13,
  },
  importSuccess: {
    fontSize: 14,
    fontWeight: '700',
  },
  importErrors: {
    maxHeight: 160,
  },
  importErrorText: {
    fontSize: 12,
    marginBottom: 4,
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
