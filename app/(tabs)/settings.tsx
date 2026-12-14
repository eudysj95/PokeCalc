// PokeCalc — Settings screen
// Overlay toggle, export placeholder, ads preference

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  Switch,
  ScrollView,
  StyleSheet,
  Platform,
  TouchableOpacity,
  Alert,
} from 'react-native';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { OVERLAY_ENABLED, ADS_ENABLED } from '@/src/config/featureFlags';
import { useOverlay } from '@/src/overlay/OverlayManager';
import { UI } from '@/src/i18n/es';

// ── Settings state (simple AsyncStorage-backed for now) ────────────────────

interface SettingsState {
  adsEnabled: boolean;
}

const DEFAULT_SETTINGS: SettingsState = {
  adsEnabled: ADS_ENABLED,
};

/**
 * Load settings from AsyncStorage.
 * Falls back to defaults if storage is unavailable.
 */
async function loadSettings(): Promise<SettingsState> {
  try {
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    const raw = await AsyncStorage.getItem('pokecalc-settings');
    if (raw) {
      const stored = JSON.parse(raw);
      return { ...DEFAULT_SETTINGS, ...stored };
    }
  } catch {
    // AsyncStorage not available — use defaults
  }
  return DEFAULT_SETTINGS;
}

/**
 * Persist settings to AsyncStorage.
 */
async function saveSettings(settings: SettingsState): Promise<void> {
  try {
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    await AsyncStorage.setItem('pokecalc-settings', JSON.stringify(settings));
  } catch {
    // Best-effort save — silently fail if storage unavailable
  }
}

// ── Settings screen ────────────────────────────────────────────────────────

export default function SettingsScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const [settings, setSettings] = useState<SettingsState>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const overlay = useOverlay();

  // Load settings on mount
  useEffect(() => {
    loadSettings().then((s) => {
      setSettings(s);
      setLoaded(true);
    });
  }, []);

  const updateSetting = async <K extends keyof SettingsState>(
    key: K,
    value: SettingsState[K],
  ) => {
    const next = { ...settings, [key]: value };
    setSettings(next);
    await saveSettings(next);
  };

  const handleOverlayToggle = useCallback(async () => {
    if (overlay.isVisible) {
      overlay.hide();
      return;
    }

    const shown = await overlay.show();
    if (!shown && overlay.isSupported) {
      Alert.alert(
        UI.settings.overlayPermissionTitle,
        UI.settings.overlayPermissionMessage,
        [{ text: UI.settings.ok }],
      );
    }
  }, [overlay]);

  const handleExport = () => {
    Alert.alert(
      UI.settings.exportSection,
      UI.settings.exportUnavailable,
      [{ text: UI.settings.ok }],
    );
  };

  if (!loaded) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text style={[styles.loadingText, { color: colors.tabIconDefault }]}>{UI.settings.loading}</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* ── Overlay section ──────────────────────────────────────────── */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.tint }]}>{UI.settings.overlaySection}</Text>

        {overlay.isSupported ? (
          <View style={[styles.row, { borderBottomColor: colors.tabIconDefault + '30' }]}>
            <View style={styles.rowContent}>
              <Text style={[styles.rowLabel, { color: colors.text }]}>{UI.settings.floatingOverlay}</Text>
              <Text style={[styles.rowDescription, { color: colors.tabIconDefault }]}>
                {UI.settings.floatingOverlayDesc}
              </Text>
            </View>
            <Switch
              value={overlay.isVisible}
              onValueChange={handleOverlayToggle}
              trackColor={{ false: colors.tabIconDefault, true: colors.tint + '80' }}
              thumbColor={overlay.isVisible ? colors.tint : '#f4f3f4'}
            />
          </View>
        ) : (
          <View style={[styles.row, { borderBottomColor: colors.tabIconDefault + '30' }]}>
            <Text style={[styles.rowLabel, { color: colors.tabIconDefault }]}>
              {UI.settings.overlayAndroidOnly}
            </Text>
          </View>
        )}

        {!OVERLAY_ENABLED && Platform.OS === 'android' && (
          <View style={[styles.infoBox, { backgroundColor: colors.tint + '10' }]}>
            <Text style={[styles.infoText, { color: colors.tint }]}>
              {UI.settings.overlayKillSwitch}
            </Text>
          </View>
        )}

        {overlay.isSupported && !overlay.hasPermission && (
          <View style={[styles.infoBox, { backgroundColor: colors.tint + '10' }]}>
            <Text style={[styles.infoText, { color: colors.tint }]}>
              {UI.settings.overlayNoPermission}
            </Text>
          </View>
        )}
      </View>

      {/* ── Export section ───────────────────────────────────────────── */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.tint }]}>{UI.settings.exportSection}</Text>

        <TouchableOpacity
          style={[styles.row, { borderBottomColor: colors.tabIconDefault + '30' }]}
          onPress={handleExport}
          activeOpacity={0.6}
        >
          <View style={styles.rowContent}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>{UI.settings.exportPaste}</Text>
            <Text style={[styles.rowDescription, { color: colors.tabIconDefault }]}>
              {UI.settings.exportPasteDesc}
            </Text>
          </View>
          <Text style={[styles.rowArrow, { color: colors.tabIconDefault }]}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.row, { borderBottomColor: colors.tabIconDefault + '30' }]}
          onPress={() => {
            Alert.alert(
              UI.settings.importPaste,
              UI.settings.importUnavailable,
              [{ text: UI.settings.ok }],
            );
          }}
          activeOpacity={0.6}
        >
          <View style={styles.rowContent}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>{UI.settings.importPaste}</Text>
            <Text style={[styles.rowDescription, { color: colors.tabIconDefault }]}>
              {UI.settings.importPasteDesc}
            </Text>
          </View>
          <Text style={[styles.rowArrow, { color: colors.tabIconDefault }]}>›</Text>
        </TouchableOpacity>
      </View>

      {/* ── Ads section ─────────────────────────────────────────────── */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.tint }]}>{UI.settings.adsSection}</Text>

        <View style={[styles.row, { borderBottomColor: colors.tabIconDefault + '30' }]}>
          <View style={styles.rowContent}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>{UI.settings.showAds}</Text>
            <Text style={[styles.rowDescription, { color: colors.tabIconDefault }]}>
              {UI.settings.showAdsDesc}
            </Text>
          </View>
          <Switch
            value={settings.adsEnabled}
            onValueChange={(v) => updateSetting('adsEnabled', v)}
            trackColor={{ false: colors.tabIconDefault, true: colors.tint + '80' }}
            thumbColor={settings.adsEnabled ? colors.tint : '#f4f3f4'}
          />
        </View>

        {!ADS_ENABLED && (
          <View style={[styles.infoBox, { backgroundColor: colors.tint + '10' }]}>
            <Text style={[styles.infoText, { color: colors.tint }]}>
              {UI.settings.adsDisabled}
            </Text>
          </View>
        )}
      </View>

      {/* ── About section ───────────────────────────────────────────── */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.tint }]}>{UI.settings.aboutSection}</Text>
        <View style={[styles.row, { borderBottomColor: colors.tabIconDefault + '30' }]}>
          <View style={styles.rowContent}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>PokeCalc</Text>
            <Text style={[styles.rowDescription, { color: colors.tabIconDefault }]}>
              {UI.settings.aboutDescription}
            </Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingVertical: 16,
  },
  loadingText: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 40,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowContent: {
    flex: 1,
  },
  rowLabel: {
    fontSize: 16,
  },
  rowDescription: {
    fontSize: 13,
    marginTop: 2,
  },
  rowArrow: {
    fontSize: 22,
    marginLeft: 8,
  },
  infoBox: {
    marginHorizontal: 16,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  infoText: {
    fontSize: 13,
  },
});
