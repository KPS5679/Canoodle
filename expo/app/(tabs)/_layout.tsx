import { Tabs, withLayoutContext } from "expo-router";
import { createMaterialTopTabNavigator } from "expo-router/js-top-tabs";
import type { MaterialTopTabBarProps } from "expo-router/js-top-tabs";
import { MapPin, Users, Trophy, User } from "lucide-react-native";
import React from "react";
import { Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import * as Haptics from "expo-haptics";
import { TAB_ISLAND_HEIGHT, useTabIslandBottom } from "@/hooks/useTabBarInset";
import { useApp } from "@/contexts/AppContext";
import { chromeIconActive, chromeIconInactive, pinkTheme } from "@/constants/colors";
import GlowIsland from "@/components/GlowIsland";

const { Navigator } = createMaterialTopTabNavigator();
// Pager-based tabs: real finger-following swipes between tab screens with
// adjacent-page animation, backed by react-native-pager-view (bundled in
// Expo Go). Falls back to regular bottom tabs on web, where pager-view has
// no native implementation.
const MaterialTopTabs = withLayoutContext(Navigator);

const tabConfig = [
  { name: "index", title: "Map", Icon: MapPin },
  { name: "social", title: "Social", Icon: Users },
  { name: "rankings", title: "Rankings", Icon: Trophy },
  { name: "profile", title: "Personal", Icon: User },
] as const;

type AppTabBarProps = {
  state: { index: number; routes: { name: string }[] };
  navigation: { navigate: (name: string) => void };
};

// Custom bottom bar that mirrors the previous bottom-tabs bar (same icons
// and labels) while the pager content above it slides with the swipe. Now
// a floating frosted-glass island - a real blurred pill inset from every
// edge (map/feed content shows blurred through it) instead of a solid bar
// docked edge-to-edge - with the active tab's icon in brand pink behind a
// small soft glow blob, inactive icons in a muted mauve.
//
// It's absolutely positioned, so it takes no space of its own: each tab
// screen runs to the bottom edge underneath it (the map fills the whole
// screen) and uses useTabBarInset() to keep its own bottom content clear.
function AppTabBar({ state, navigation }: AppTabBarProps) {
  const islandBottom = useTabIslandBottom();

  return (
    <View style={[styles.tabBarPositioner, { bottom: islandBottom }]}>
      <GlowIsland borderRadius={30} style={styles.tabBarInner}>
        {state.routes.map((route, index) => {
          const config = tabConfig.find((t) => t.name === route.name);
          if (!config) return null;
          const focused = state.index === index;
          return (
            <TouchableOpacity
              key={route.name}
              style={styles.tabButton}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={config.title}
              activeOpacity={0.7}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                navigation.navigate(route.name);
              }}
            >
              <View style={styles.iconStack}>
                {focused && <View style={styles.activeIconGlow} />}
                <config.Icon
                  color={focused ? chromeIconActive : chromeIconInactive}
                  size={22}
                  strokeWidth={focused ? 2.4 : 1.9}
                />
              </View>
              <Text style={[styles.tabLabel, { color: focused ? chromeIconActive : chromeIconInactive }]}>
                {config.title}
              </Text>
            </TouchableOpacity>
          );
        })}
      </GlowIsland>
    </View>
  );
}

export default function TabLayout() {
  const { theme } = useApp();

  if (Platform.OS === "web") {
    return (
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: '#FFFFFF',
          tabBarInactiveTintColor: 'rgba(255,255,255,0.6)',
          headerShown: false,
          tabBarStyle: {
            backgroundColor: theme.primary,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{ title: "Map", tabBarIcon: ({ color, size }) => <MapPin color={color} size={size} /> }}
        />
        <Tabs.Screen
          name="social"
          options={{ title: "Social", tabBarIcon: ({ color, size }) => <Users color={color} size={size} /> }}
        />
        <Tabs.Screen
          name="rankings"
          options={{ title: "Rankings", tabBarIcon: ({ color, size }) => <Trophy color={color} size={size} /> }}
        />
        <Tabs.Screen
          name="profile"
          options={{ title: "Personal", tabBarIcon: ({ color, size }) => <User color={color} size={size} /> }}
        />
      </Tabs>
    );
  }

  return (
    <MaterialTopTabs
      tabBarPosition="bottom"
      tabBar={(props: MaterialTopTabBarProps) => (
        <AppTabBar state={props.state} navigation={props.navigation} />
      )}
      screenOptions={{
        tabBarShowLabel: false,
        lazy: true,
        lazyPreloadDistance: 1,
      }}
    >
      {/* Map keeps its gestures for panning/zooming: swipe-to-change-tab is
          disabled on the map screen itself. */}
      <MaterialTopTabs.Screen name="index" options={{ title: "Map", swipeEnabled: false }} />
      <MaterialTopTabs.Screen name="social" options={{ title: "Social", swipeEnabled: true }} />
      <MaterialTopTabs.Screen name="rankings" options={{ title: "Rankings", swipeEnabled: true }} />
      <MaterialTopTabs.Screen name="profile" options={{ title: "Personal", swipeEnabled: true }} />
    </MaterialTopTabs>
  );
}

const styles = StyleSheet.create({
  tabBarPositioner: {
    position: "absolute",
    left: 24,
    right: 24,
  },
  tabBarInner: {
    flexDirection: "row",
    alignItems: "center",
    height: TAB_ISLAND_HEIGHT,
  },
  tabButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
  },
  iconStack: {
    width: 46,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  activeIconGlow: {
    position: "absolute",
    width: 46,
    height: 32,
    borderRadius: 16,
    backgroundColor: pinkTheme.secondary,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: "600" as const,
    letterSpacing: 0.1,
    marginTop: 3,
  },
});
