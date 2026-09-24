import { Tabs, withLayoutContext } from "expo-router";
import { createMaterialTopTabNavigator } from "expo-router/js-top-tabs";
import type { MaterialTopTabBarProps } from "expo-router/js-top-tabs";
import { MapPin, Users, Trophy, User, Heart } from "lucide-react-native";
import React from "react";
import { Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "@/contexts/AppContext";
import { activeTabGlow } from "@/constants/colors";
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
  { name: "profile", title: "Profile", Icon: User },
] as const;

type AppTabBarProps = {
  state: { index: number; routes: { name: string }[] };
  navigation: { navigate: (name: string) => void };
};

// Custom bottom bar that mirrors the previous bottom-tabs bar (same icons
// and labels) while the pager content above it slides with the swipe. Now
// a floating "soft-fade island" - a short pink-glow pill inset from every
// edge (map/feed content shows around it) instead of a solid bar docked
// edge-to-edge - with the active tab keeping its soft white heart-shaped
// glow behind its icon, a small thematic nod (this app is, after all, a
// dating/hookup map) rather than a plain highlight circle.
function AppTabBar({ state, navigation }: AppTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.tabBarWrap, { marginBottom: Math.max(insets.bottom, 14) }]}>
      <GlowIsland borderRadius={30} />
      {state.routes.map((route, index) => {
        const config = tabConfig.find((t) => t.name === route.name);
        if (!config) return null;
        const focused = state.index === index;
        return (
          <TouchableOpacity
            key={route.name}
            style={styles.tabButton}
            activeOpacity={0.7}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              navigation.navigate(route.name);
            }}
          >
            <View style={styles.iconStack}>
              {focused && (
                <Heart
                  color="#FFFFFF"
                  fill="#FFFFFF"
                  size={38}
                  style={[styles.activeHeartGlow, activeTabGlow]}
                />
              )}
              <config.Icon color="#FFFFFF" size={22} strokeWidth={focused ? 2.5 : 2} opacity={focused ? 1 : 0.7} />
            </View>
            <Text style={[styles.tabLabel, { color: '#FFFFFF', opacity: focused ? 1 : 0.7 }]}>{config.title}</Text>
          </TouchableOpacity>
        );
      })}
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
          options={{ title: "Profile", tabBarIcon: ({ color, size }) => <User color={color} size={size} /> }}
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
      <MaterialTopTabs.Screen name="profile" options={{ title: "Profile", swipeEnabled: true }} />
    </MaterialTopTabs>
  );
}

const styles = StyleSheet.create({
  tabBarWrap: {
    flexDirection: "row",
    marginHorizontal: 20,
    borderRadius: 30,
    paddingVertical: 10,
  },
  tabButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
  },
  iconStack: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  activeHeartGlow: {
    position: "absolute",
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: "600" as const,
    marginTop: 2,
  },
});
