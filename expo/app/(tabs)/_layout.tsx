import { Tabs, withLayoutContext } from "expo-router";
import { createMaterialTopTabNavigator } from "expo-router/js-top-tabs";
import type { MaterialTopTabBarProps } from "expo-router/js-top-tabs";
import { MapPin, Users, Trophy, User, ChartColumn } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import { Animated, Platform, StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent } from "react-native";
import * as Haptics from "expo-haptics";
import { TAB_ISLAND_HEIGHT, useTabIslandBottom } from "@/hooks/useTabBarInset";
import { useApp } from "@/contexts/AppContext";
import { chromeIconActive, chromeIconInactive, pinkTheme } from "@/constants/colors";
import GlowIsland from "@/components/GlowIsland";
import PopOnSelect from "@/components/motion/PopOnSelect";
import { springs } from "@/components/motion/springs";
import { useReducedMotion } from "@/hooks/useReducedMotion";

const { Navigator } = createMaterialTopTabNavigator();
// Pager-based tabs: real finger-following swipes between tab screens with
// adjacent-page animation, backed by react-native-pager-view (bundled in
// Expo Go). Falls back to regular bottom tabs on web, where pager-view has
// no native implementation.
const MaterialTopTabs = withLayoutContext(Navigator);

const ACTIVE_PILL_WIDTH = 46;

const tabConfig = [
  { name: "index", title: "Map", Icon: MapPin },
  { name: "social", title: "Social", Icon: Users },
  { name: "rankings", title: "Rankings", Icon: Trophy },
  { name: "analytics", title: "Analytics", Icon: ChartColumn },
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
  const reducedMotion = useReducedMotion();
  const [rowWidth, setRowWidth] = useState(0);
  const [iconY, setIconY] = useState(0);
  const [slide] = useState(() => new Animated.Value(0));
  const tabWidth = rowWidth / Math.max(1, state.routes.length);
  const pillLeft = (index: number) => index * tabWidth + (tabWidth - ACTIVE_PILL_WIDTH) / 2;

  // One shared highlight that glides between tabs, rather than each tab
  // drawing its own.
  useEffect(() => {
    if (!tabWidth) return;
    const toValue = pillLeft(state.index);
    if (reducedMotion) {
      slide.setValue(toValue);
    } else {
      Animated.spring(slide, { toValue, ...springs.slide, useNativeDriver: true }).start();
    }
  }, [state.index, tabWidth, reducedMotion]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRowLayout = (e: LayoutChangeEvent) => {
    const width = e.nativeEvent.layout.width;
    if (!rowWidth) slide.setValue(state.index * (width / state.routes.length) + (width / state.routes.length - ACTIVE_PILL_WIDTH) / 2);
    setRowWidth(width);
  };

  return (
    <View style={[styles.tabBarPositioner, { bottom: islandBottom }]}>
      <GlowIsland borderRadius={30} style={styles.tabBarInner}>
        <View style={StyleSheet.absoluteFill} onLayout={handleRowLayout} pointerEvents="none">
          {rowWidth > 0 && (
            <Animated.View style={[styles.activeIconGlow, { top: iconY, transform: [{ translateX: slide }] }]} />
          )}
        </View>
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
              <View
                style={styles.iconStack}
                onLayout={index === 0 ? (e) => setIconY(e.nativeEvent.layout.y) : undefined}
              >
                <PopOnSelect selected={focused}>
                  <config.Icon
                    color={focused ? chromeIconActive : chromeIconInactive}
                    size={22}
                    strokeWidth={focused ? 2.4 : 1.9}
                  />
                </PopOnSelect>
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
          name="analytics"
          options={{ title: "Analytics", tabBarIcon: ({ color, size }) => <ChartColumn color={color} size={size} /> }}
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
      <MaterialTopTabs.Screen name="analytics" options={{ title: "Analytics", swipeEnabled: true }} />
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
    alignSelf: "stretch",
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
    left: 0,
    width: ACTIVE_PILL_WIDTH,
    height: 34,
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
