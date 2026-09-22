import { Tabs, withLayoutContext } from "expo-router";
import { createMaterialTopTabNavigator } from "@react-navigation/material-top-tabs";
import type { MaterialTopTabBarProps } from "@react-navigation/material-top-tabs";
import { MapPin, Users, Trophy, User } from "lucide-react-native";
import React from "react";
import { Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "@/contexts/AppContext";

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

// Custom bottom bar that mirrors the previous bottom-tabs bar (same colors,
// icons and labels) while the pager content above it slides with the swipe.
function AppTabBar({ state, navigation }: AppTabBarProps) {
  const { theme } = useApp();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.tabBar,
        {
          backgroundColor: theme.cardBg,
          borderTopColor: theme.border,
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const config = tabConfig.find((t) => t.name === route.name);
        if (!config) return null;
        const focused = state.index === index;
        const color = focused ? theme.primary : theme.textSecondary;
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
            <config.Icon color={color} size={24} />
            <Text style={[styles.tabLabel, { color }]}>{config.title}</Text>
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
          tabBarActiveTintColor: theme.primary,
          tabBarInactiveTintColor: theme.textSecondary,
          headerShown: false,
          tabBarStyle: {
            backgroundColor: theme.cardBg,
            borderTopColor: theme.border,
            borderTopWidth: 1,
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
  tabBar: {
    flexDirection: "row",
    borderTopWidth: 1,
    paddingTop: 6,
  },
  tabButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: "600" as const,
    marginTop: 2,
  },
});
