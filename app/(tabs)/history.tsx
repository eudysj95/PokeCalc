// PokeCalc — Calculation History screen
// Lists past calculations with damage results and clear/delete actions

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
import { lookupPokemon } from '@/src/data/pokemon';
import { lookupMove } from '@/src/data/moves';
import { trMove, trDescription, UI } from '@/src/i18n/es';
import type { HistoryEntry } from '@/src/storage/history';
import { initDatabase } from '@/src/storage/database';

const DB_NAME = 'pokecalc.db';

// ── Inner component (inside SQLiteProvider) ──────────────────────────────────

function HistoryContent() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const db = useSQLiteContext();
  const [entries, setEntries] = useState<HistoryEntry[]>([]);

  const reload = useCallback(() => {
    const rows = db.getAllSync<{
      id: number;
      attacker_json: string;
      defender_json: string;
      move_json: string;
      field_json: string;
      result_json: string;
      created_at: string;
    }>(
      `SELECT id, attacker_json, defender_json, move_json, field_json, result_json, created_at
       FROM calc_history ORDER BY created_at DESC`,
    );
    const parsed = rows.map((r) => ({
      id: r.id,
      attacker: JSON.parse(r.attacker_json),
      defender: JSON.parse(r.defender_json),
      move: JSON.parse(r.move_json),
      field: JSON.parse(r.field_json),
      result: JSON.parse(r.result_json),
      createdAt: r.created_at,
    }));
    setEntries(parsed);
  }, [db]);

  React.useEffect(() => {
    reload();
  }, [reload]);

  const handleDelete = useCallback(
    (id: number) => {
      Alert.alert(UI.history.deleteEntry, UI.history.deleteMessage, [
        { text: UI.sets.cancel, style: 'cancel' },
        {
          text: UI.sets.delete,
          style: 'destructive',
          onPress: () => {
            db.runSync('DELETE FROM calc_history WHERE id = ?', id);
            reload();
          },
        },
      ]);
    },
    [db, reload],
  );

  const handleClearAll = useCallback(() => {
    Alert.alert(UI.history.clearTitle, UI.history.clearMessage, [
      { text: UI.sets.cancel, style: 'cancel' },
      {
        text: UI.history.confirmClear,
        style: 'destructive',
        onPress: () => {
          db.runSync('DELETE FROM calc_history');
          reload();
        },
      },
    ]);
  }, [db, reload]);

  // Resolve display names
  const renderedEntries = useMemo(() => {
    return entries.map((e) => {
      const atkName = lookupPokemon(e.attacker.speciesId)?.name ?? `#${e.attacker.speciesId}`;
      const defName = lookupPokemon(e.defender.speciesId)?.name ?? `#${e.defender.speciesId}`;
      const moveName = trMove(lookupMove(e.move.moveId, e.move.isStar)?.name ?? `#${e.move.moveId}`);
      return { ...e, atkName, defName, moveName };
    });
  }, [entries]);

  const renderItem = useCallback(
    ({ item }: { item: HistoryEntry & { atkName: string; defName: string; moveName: string } }) => {
      const koColor =
        item.result.koPct >= 100
          ? '#FF4444'
          : item.result.koPct >= 50
            ? '#FFaa00'
            : item.result.koPct > 0
              ? '#FFD700'
              : colors.tabIconDefault;

      return (
        <View style={[styles.card, { borderColor: colors.tabIconDefault + '30' }]}>
          <View style={styles.cardContent}>
            {/* Header: move + matchup */}
            <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>
              {item.moveName}
              {item.move.isStar ? ' ★' : ''} — {item.atkName} vs {item.defName}
            </Text>

            {/* Damage range */}
            <View style={styles.damageRow}>
              <Text style={[styles.damageText, { color: colors.text }]}>
                {item.result.min} — {item.result.max}
              </Text>
              {item.result.description ? (
                <Text style={[styles.descText, { color: colors.tabIconDefault }]} numberOfLines={1}>
                  {trDescription(item.result.description)}
                </Text>
              ) : null}
            </View>

            {/* KO% badge */}
            <View style={styles.koRow}>
              <Text style={[styles.koLabel, { color: colors.tabIconDefault }]}>KO</Text>
              <Text style={[styles.koValue, { color: koColor }]}>{item.result.koPct}%</Text>
              <View style={[styles.koBarBg, { backgroundColor: colors.tabIconDefault + '20' }]}>
                <View
                  style={[
                    styles.koBarFill,
                    { backgroundColor: koColor, width: `${item.result.koPct}%` as any },
                  ]}
                />
              </View>
            </View>

            {/* Timestamp */}
            <Text style={[styles.dateText, { color: colors.tabIconDefault }]}>
              {item.createdAt}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.deleteBtn}
            onPress={() => handleDelete(item.id)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={[styles.deleteBtnText, { color: '#FF4444' }]}>{UI.sets.delete}</Text>
          </TouchableOpacity>
        </View>
      );
    },
    [colors, handleDelete],
  );

  const keyExtractor = useCallback((item: HistoryEntry) => item.id.toString(), []);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {renderedEntries.length > 0 && (
        <TouchableOpacity style={styles.clearAllBtn} onPress={handleClearAll}>
          <Text style={[styles.clearAllText, { color: '#FF4444' }]}>{UI.history.clearAll}</Text>
        </TouchableOpacity>
      )}

      {renderedEntries.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={[styles.emptyText, { color: colors.tabIconDefault }]}>
            {UI.history.empty}
          </Text>
          <Text style={[styles.emptyHint, { color: colors.tabIconDefault }]}>
            {UI.history.emptyHint}
          </Text>
        </View>
      ) : (
        <FlatList
          data={renderedEntries}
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

export default function HistoryScreen() {
  return (
    <SQLiteProvider databaseName={DB_NAME} onInit={initDatabase}>
      <HistoryContent />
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
    fontSize: 14,
    fontWeight: '700',
  },
  damageRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  damageText: {
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  descText: {
    fontSize: 11,
    flex: 1,
  },
  koRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  koLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  koValue: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    minWidth: 32,
  },
  koBarBg: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  koBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  dateText: {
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
  clearAllBtn: {
    alignSelf: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  clearAllText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
