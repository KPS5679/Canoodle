import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import type { LucideIcon } from 'lucide-react-native';
import { pinkTheme } from '@/constants/colors';
import { type, radius } from '@/constants/design';

export type Segment<T extends string> = { value: T; label: string; Icon?: LucideIcon };

type SegmentedControlProps<T extends string> = {
  segments: Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  /** 'regular' for a screen's main switch, 'compact' for a secondary one. */
  size?: 'regular' | 'compact';
  style?: StyleProp<ViewStyle>;
};

/**
 * iOS-style segmented control: a muted track with the selected option on a
 * raised white pill. Used for every either/or switch in the app.
 */
export default function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
  size = 'regular',
  style,
}: SegmentedControlProps<T>) {
  const compact = size === 'compact';
  return (
    <View style={[styles.track, compact && styles.trackCompact, style]} accessibilityRole="tablist">
      {segments.map(({ value: segmentValue, label, Icon }) => {
        const selected = segmentValue === value;
        const color = selected ? pinkTheme.text : pinkTheme.textSecondary;
        return (
          <TouchableOpacity
            key={segmentValue}
            style={[styles.segment, compact && styles.segmentCompact, selected && styles.segmentSelected]}
            onPress={() => {
              if (selected) return;
              Haptics.selectionAsync();
              onChange(segmentValue);
            }}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={label}
          >
            {Icon && <Icon color={selected ? pinkTheme.primary : color} size={compact ? 14 : 16} strokeWidth={2.2} />}
            <Text style={[compact ? styles.labelCompact : styles.label, { color }]} numberOfLines={1}>
              {label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: pinkTheme.surfaceMuted,
    borderRadius: radius.md,
    padding: 3,
  },
  trackCompact: {
    borderRadius: radius.sm + 2,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: radius.md - 3,
  },
  segmentCompact: {
    paddingVertical: 7,
    borderRadius: radius.sm,
  },
  segmentSelected: {
    backgroundColor: pinkTheme.cardBg,
    shadowColor: '#171215',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  label: {
    ...type.subhead,
    fontWeight: '600',
  },
  labelCompact: {
    ...type.footnote,
    fontWeight: '600',
  },
});
