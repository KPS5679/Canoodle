import React from 'react';
import { View, StyleSheet, Text, Pressable, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Check, Crown } from 'lucide-react-native';
import { CARD_THEMES, type CardTheme } from '@/constants/card-themes';
import { pastel } from '@/constants/colors';
import { radius, type } from '@/constants/design';
import { usePremium } from '@/lib/premium';

/**
 * Swatches for the stats card colour. A premium feature: while everything
 * is unlocked (lib/premium.ts) any theme can be picked; once premium is
 * real, free users keep the default and see the others marked Premium.
 */
export default function CardThemePicker({
  selectedId,
  onSelect,
  textColor,
  mutedColor,
}: {
  selectedId: string;
  onSelect: (id: string) => void;
  textColor: string;
  mutedColor: string;
}) {
  const isPremium = usePremium();

  const choose = (theme: CardTheme, locked: boolean) => {
    if (locked) {
      Alert.alert('Premium', `${theme.name} and the other card colours are part of Canoodle Premium.`);
      return;
    }
    Haptics.selectionAsync();
    onSelect(theme.id);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: mutedColor }]}>Card Colour</Text>
        <View style={[styles.badge, { backgroundColor: pastel.butter.bg }]}>
          <Crown color={pastel.butter.fg} size={11} strokeWidth={2.6} />
          <Text style={[styles.badgeText, { color: pastel.butter.fg }]}>Premium</Text>
        </View>
      </View>
      <View style={styles.row}>
        {CARD_THEMES.map((theme, index) => {
          const locked = !isPremium && index > 0;
          const selected = theme.id === selectedId;
          return (
            <Pressable
              key={theme.id}
              onPress={() => choose(theme, locked)}
              style={styles.option}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${theme.name} card colour${locked ? ', Premium' : ''}`}
              testID={`card-theme-${theme.id}`}
            >
              <View style={[styles.ring, selected && { borderColor: theme.together.accent }]}>
                <LinearGradient
                  colors={[theme.together.colors[0], theme.together.colors[2], theme.solo.colors[2]]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.swatch, locked && styles.locked]}
                >
                  {selected && <Check color={theme.together.accent} size={18} strokeWidth={3} />}
                  {locked && <Crown color={theme.together.accent} size={14} strokeWidth={2.6} />}
                </LinearGradient>
              </View>
              <Text style={[styles.name, { color: selected ? textColor : mutedColor }]}>{theme.name}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    ...type.overline,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  badgeText: {
    ...type.caption,
    fontSize: 11,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  option: {
    alignItems: 'center',
    gap: 6,
  },
  ring: {
    padding: 3,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatch: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locked: {
    opacity: 0.55,
  },
  name: {
    ...type.caption,
  },
});
