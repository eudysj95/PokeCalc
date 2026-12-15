// PokeCalc — Expo Router tab layout
// Calculator, Sets, History, Settings

import { SymbolView } from 'expo-symbols';
import { Tabs } from 'expo-router';

import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { UI } from '@/src/i18n/es';

export default function TabLayout() {
  const colorScheme = useColorScheme();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors[colorScheme].tint,
        headerShown: true,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: UI.tabs.calculator,
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{
                ios: 'function',
                android: 'calculate',
                web: 'calculate',
              }}
              tintColor={color}
              size={28}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="teams"
        options={{
          title: UI.tabs.teams,
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{
                ios: 'person.3',
                android: 'people',
                web: 'people',
              }}
              tintColor={color}
              size={28}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="sets"
        options={{
          title: UI.tabs.sets,
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{
                ios: 'list.bullet',
                android: 'list',
                web: 'list',
              }}
              tintColor={color}
              size={28}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: UI.tabs.history,
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{
                ios: 'clock',
                android: 'history',
                web: 'history',
              }}
              tintColor={color}
              size={28}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: UI.tabs.settings,
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{
                ios: 'gearshape',
                android: 'settings',
                web: 'settings',
              }}
              tintColor={color}
              size={28}
            />
          ),
        }}
      />
    </Tabs>
  );
}
