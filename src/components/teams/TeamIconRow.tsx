// PokeCalc — Active team icon row
// Six sprite slots under the attacker header: one tap loads a registered
// member (set plus its four moves) straight into the calculator. Empty slots
// are dotted placeholders, and the slot matching the loaded attacker is
// highlighted so you can see which team member is currently in play.

import React, { useState } from 'react';
import { View, Image, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { spriteUrl } from '../../data/sprites';
import { lookupPokemon } from '../../data/pokemon';
import { UI } from '../../i18n/es';
import type { TeamMember } from '../../storage/teams';
import { useOverlayRepaint } from '../../overlay/useOverlayRepaint';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

interface TeamIconRowProps {
  /** Fixed length 6; null = empty slot. */
  members: (TeamMember | null)[];
  /** Species currently loaded as attacker — its slot gets the accent ring. */
  activeSpeciesId?: number;
  onLoadMember: (member: TeamMember) => void;
}

interface IconSlotProps {
  member: TeamMember | null;
  active: boolean;
  onLoadMember: (member: TeamMember) => void;
  colors: (typeof Colors)['light'];
}

function IconSlot({ member, active, onLoadMember, colors }: IconSlotProps) {
  // Sprite state is keyed by URL, not by slot: switching teams reuses the same
  // component instance, so a "failed" from the previous member must not stick
  // to the next one. 'ready' also forces a React commit so the overlay repaint
  // nudge runs — a native image decode alone does not redraw the window while
  // the game is in the foreground.
  const [loadedUri, setLoadedUri] = useState<string | null>(null);
  const [failedUri, setFailedUri] = useState<string | null>(null);
  useOverlayRepaint();

  if (!member) {
    return (
      <View
        style={[styles.slot, { borderColor: colors.tabIconDefault + '40' }]}
        accessibilityLabel={UI.teams.emptySlot}
      />
    );
  }

  const species = lookupPokemon(member.pokemon.speciesId);
  const label = species?.nameEs ?? species?.name ?? `#${member.pokemon.speciesId}`;
  const uri = spriteUrl(member.pokemon.speciesId);
  const failed = uri === null || failedUri === uri;
  const ready = uri !== null && loadedUri === uri;

  return (
    <TouchableOpacity
      style={[
        styles.slot,
        {
          borderColor: active ? colors.tint : colors.tabIconDefault + '40',
          backgroundColor: active ? colors.tint + '22' : 'transparent',
        },
      ]}
      onPress={() => onLoadMember(member)}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={UI.teams.loadAsAttacker}
    >
      {failed ? (
        <Text style={[styles.slotFallback, { color: colors.tabIconDefault }]}>?</Text>
      ) : (
        <Image
          source={{ uri: uri! }}
          style={[styles.sprite, { opacity: ready ? 1 : 0 }]}
          resizeMode="contain"
          onLoad={() => setLoadedUri(uri)}
          onError={() => setFailedUri(uri)}
        />
      )}
    </TouchableOpacity>
  );
}

export default function TeamIconRow({
  members,
  activeSpeciesId,
  onLoadMember,
}: TeamIconRowProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  useOverlayRepaint();

  return (
    <View style={styles.row}>
      {members.map((member, index) => (
        <IconSlot
          key={index}
          member={member}
          active={member !== null && member.pokemon.speciesId === activeSpeciesId}
          onLoadMember={onLoadMember}
          colors={colors}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 6,
  },
  slot: {
    flex: 1,
    maxWidth: 56,
    aspectRatio: 1,
    borderWidth: 1,
    borderStyle: 'dotted',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  sprite: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  slotFallback: {
    fontSize: 16,
    fontWeight: '700',
  },
});
