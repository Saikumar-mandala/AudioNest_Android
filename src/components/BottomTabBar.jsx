import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Focusable from './Focusable';
import { navigationRef } from '../navigationRef';
import { colors } from '../theme';

export const TAB_ROUTES = ['Home', 'Library', 'Settings'];

const TABS = [
  { route: 'Home', label: 'Home', icon: 'home-outline', iconActive: 'home' },
  { route: 'Library', label: 'Library', icon: 'albums-outline', iconActive: 'albums' },
  { route: 'Settings', label: 'Settings', icon: 'settings-outline', iconActive: 'settings' }
];

// Bottom navigation for the three main sections. The current section is
// highlighted so the user always knows where they are in the app.
export default function BottomTabBar() {
  const insets = useSafeAreaInsets();
  const [routeName, setRouteName] = useState(() => navigationRef.current?.getCurrentRoute()?.name || null);
  useEffect(() => {
    const unsub = navigationRef.current?.addListener('state', () => {
      setRouteName(navigationRef.current?.getCurrentRoute()?.name || null);
    });
    return () => { if (typeof unsub === 'function') unsub(); };
  }, []);
  // Hidden on the full-screen player, sign-in screens and edit screen.
  if (!TAB_ROUTES.includes(routeName)) return null;

  return (
    <View
      style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 6) }]}
      accessibilityRole="tablist"
    >
      {TABS.map((tab) => {
        const active = routeName === tab.route;
        return (
          <Focusable
            key={tab.route}
            style={[styles.tab, active && styles.tabActive]}
            focusStyle={styles.tabFocus}
            onPress={() => {
              if (!active) navigationRef.current?.navigate(tab.route);
            }}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: active }}
            hitSlop={4}
          >
            {active ? <View style={styles.indicator} /> : null}
            <View style={[styles.iconWrap, active && styles.iconWrapActive]}>
              <Ionicons
                name={active ? tab.iconActive : tab.icon}
                size={22}
                color={active ? colors.accent : colors.muted}
              />
            </View>
            <Text style={[styles.label, active && styles.labelActive]}>{tab.label}</Text>
          </Focusable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 6
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    gap: 2,
    borderRadius: 14,
    marginHorizontal: 4
  },
  tabActive: { backgroundColor: 'rgba(139,92,246,0.22)' },
  tabFocus: { borderWidth: 2, borderColor: colors.accent },
  indicator: {
    position: 'absolute',
    top: 0,
    width: 28,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.accent
  },
  iconWrap: {
    width: 40,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center'
  },
  iconWrapActive: { backgroundColor: 'rgba(139,92,246,0.35)' },
  label: { color: colors.muted, fontSize: 11, fontWeight: '600' },
  labelActive: { color: colors.accent, fontWeight: '800', fontSize: 12 }
});
