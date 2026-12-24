// PokeCalc — Team switcher
// Short picker: choose WHICH team the calculator's icon row shows. Loading an
// individual member happens from the icon row itself; the full member-list
// picker stays available on the defender side.

import React from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import type { Team } from '../../storage/teams';
import { UI } from '../../i18n/es';
import { useIsOverlay } from '../../overlay/OverlayContext';
import { useOverlayRepaint } from '../../overlay/useOverlayRepaint';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

interface TeamSwitcherModalProps {
  visible: boolean;
  teams: Team[];
  activeTeamId: number | null;
  onSelect: (teamId: number) => void;
  onClose: () => void;
}

export default function TeamSwitcherModal({
  visible,
  teams,
  activeTeamId,
  onSelect,
  onClose,
}: TeamSwitcherModalProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const isOverlay = useIsOverlay();
  useOverlayRepaint();

  const content = (
    <View style={styles.backdrop}>
      <View style={[styles.card, { backgroundColor: colors.background }]}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>{UI.teams.switcherTitle}</Text>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={[styles.close, { color: colors.tabIconDefault }]}>×</Text>
          </TouchableOpacity>
        </View>

        {teams.length === 0 ? (
          <Text style={[styles.empty, { color: colors.tabIconDefault }]}>
            {UI.teams.pickerEmpty}
          </Text>
        ) : (
          <ScrollView style={styles.list}>
            {teams.map((team) => {
              const active = team.id === activeTeamId;
              return (
                <TouchableOpacity
                  key={team.id}
                  style={[
                    styles.teamRow,
                    {
                      borderColor: active ? colors.tint : colors.tabIconDefault + '30',
                      backgroundColor: active ? colors.tint + '18' : 'transparent',
                    },
                  ]}
                  onPress={() => {
                    onSelect(team.id);
                    onClose();
                  }}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={team.name}
                  accessibilityState={{ selected: active }}
                >
                  <Text
                    style={[styles.teamName, { color: active ? colors.tint : colors.text }]}
                    numberOfLines={1}
                  >
                    {team.name}
                  </Text>
                  {active && <Text style={[styles.check, { color: colors.tint }]}>✓</Text>}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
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
  list: {
    flexGrow: 0,
  },
  teamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 8,
    gap: 8,
  },
  teamName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
  },
  check: {
    fontSize: 15,
    fontWeight: '700',
  },
});
