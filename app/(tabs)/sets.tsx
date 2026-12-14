// PokeCalc — Saved Sets screen
// Lists saved Pokemon sets with load and delete actions

import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Alert,
  StyleSheet,
} from 'react-native';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { listSets, deleteSet, type SavedSet } from '@/src/storage/sets';
import { initDatabase } from '@/src/storage/database';
import { lookupPokemon } from '@/src/data/pokemon';
import { lookupMove } from '@/src/data/moves';
import { trMove, UI } from '@/src/i18n/es';

const DB_NAME = 'pokecalc.db';

// ── Inner component (inside SQLiteProvider) ──────────────────────────────────

function SetsContent() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const db = useSQLiteContext();
  const [sets, setSets] = useState<SavedSet[]>([]);

  // Reload sets from database
  const reload = useCallback(() => {
    // listSets uses getDatabase() singleton — but since we're inside SQLiteProvider,
    // the DB is already open. We query directly for reliability.
    const rows = db.getAllSync<{
      id: number;
      name: string;
      description: string | null;
      attacker_json: string;
      defender_json: string;
      move_json: string;
      field_json: string;
      created_at: string;
      updated_at: string;
    }>(
      `SELECT id, name, description, attacker_json, defender_json, move_json, field_json, created_at, updated_at
       FROM saved_sets ORDER BY created_at DESC`,
    );
    const parsed = rows.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      attacker: JSON.parse(r.attacker_json),
      defender: JSON.parse(r.defender_json),
      move: JSON.parse(r.move_json),
      field: JSON.parse(r.field_json),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
    setSets(parsed);
  }, [db]);

  React.useEffect(() => {
    reload();
  }, [reload]);

  const handleDelete = useCallback(
    (item: SavedSet) => {
      Alert.alert(
        UI.sets.deleteTitle,
        UI.sets.deleteMessage.replace('{name}', item.name),
        [
          { text: UI.sets.cancel, style: 'cancel' },
          {
            text: UI.sets.delete,
            style: 'destructive',
            onPress: () => {
              deleteSet(item.id);
              reload();
            },
          },
        ],
      );
    },
    [reload],
  );

  // Resolve display names for each set
  const renderedSets = useMemo(() => {
    return sets.map((s) => {
      const atkName = lookupPokemon(s.attacker.speciesId)?.name ?? `#${s.attacker.speciesId}`;
      const defName = lookupPokemon(s.defender.speciesId)?.name ?? `#${s.defender.speciesId}`;
      const moveName = trMove(lookupMove(s.move.moveId, s.move.isStar)?.name ?? `#${s.move.moveId}`);
      const summary = `${atkName} vs ${defName} — ${moveName}`;
      return { ...s, summary };
    });
  }, [sets]);

  const renderItem = useCallback(
    ({ item }: { item: SavedSet & { summary: string } }) => (
      <TouchableOpacity
        style={[styles.card, { borderColor: colors.tabIconDefault + '30' }]}
        activeOpacity={0.7}
      >
        <View style={styles.cardContent}>
          <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={[styles.cardSummary, { color: colors.tabIconDefault }]} numberOfLines={1}>
            {item.summary}
          </Text>
          {item.description ? (
            <Text style={[styles.cardDesc, { color: colors.tabIconDefault }]} numberOfLines={1}>
              {item.description}
            </Text>
          ) : null}
          <Text style={[styles.cardDate, { color: colors.tabIconDefault }]}>
            {item.createdAt}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.deleteBtn}
          onPress={() => handleDelete(item)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={[styles.deleteBtnText, { color: '#FF4444' }]}>{UI.sets.delete}</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    ),
    [colors, handleDelete],
  );

  const keyExtractor = useCallback((item: SavedSet) => item.id.toString(), []);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {renderedSets.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={[styles.emptyText, { color: colors.tabIconDefault }]}>
            {UI.sets.empty}
          </Text>
          <Text style={[styles.emptyHint, { color: colors.tabIconDefault }]}>
            {UI.sets.emptyHint}
          </Text>
        </View>
      ) : (
        <FlatList
          data={renderedSets}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      )}
    </View>
  );
}

// ── Screen entry ────────────────────────────────────────────────────────────

export default function SetsScreen() {
  return (
    <SQLiteProvider databaseName={DB_NAME} onInit={initDatabase}>
      <SetsContent />
    </SQLiteProvider>
  );
}

// ── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  list: {
    padding: 12,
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
  cardSummary: {
    fontSize: 13,
  },
  cardDesc: {
    fontSize: 12,
    fontStyle: 'italic',
  },
  cardDate: {
    fontSize: 11,
    marginTop: 2,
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
});
