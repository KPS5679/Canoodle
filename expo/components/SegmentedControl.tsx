import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, type StyleProp, type ViewStyle, type LayoutChangeEvent } from 'react-native';
import { springs } from '@/components/motion/springs';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import type { LucideIcon } from 'lucide-react-native';
import { pinkTheme } from '@/constants/colors';
import { type, radius } from '@/constants/design';

const TRACK_PADDING = 3;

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
  const reducedMotion = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const [slide] = useState(() => new Animated.Value(0));
  const selectedIndex = Math.max(0, segments.findIndex((s) => s.value === value));
  const segmentWidth = trackWidth > 0 ? (trackWidth - TRACK_PADDING * 2) / segments.length : 0;

  // The white pill glides to the selected segment instead of jumping.
  useEffect(() => {
    if (!segmentWidth) return;
    const toValue = selectedIndex * segmentWidth;
    if (reducedMotion) {
      slide.setValue(toValue);
    } else {
      Animated.spring(slide, { toValue, ...springs.slide, useNativeDriver: true }).start();
    }
  }, [selectedIndex, segmentWidth, slide, reducedMotion]);

  // First layout: place the pill without animating it in from the left.
  const handleLayout = (e: LayoutChangeEvent) => {
    const width = e.nativeEvent.layout.width;
    if (!trackWidth) slide.setValue(selectedIndex * ((width - TRACK_PADDING * 2) / segments.length));
    setTrackWidth(width);
  };

  return (
    <View style={[styles.track, compact && styles.trackCompact, style]} onLayout={handleLayout} accessibilityRole="tablist">
      {segmentWidth > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pill,
            compact && styles.pillCompact,
            { width: segmentWidth, transform: [{ translateX: slide }] },
          ]}
        />
      )}
      {segments.map(({ value: segmentValue, label, Icon }) => {
        const selected = segmentValue === value;
        const color = selected ? pinkTheme.text : pinkTheme.textSecondary;
        return (
          <TouchableOpacity
            key={segmentValue}
            style={[styles.segment, compact && styles.segmentCompact]}
            // Callers give their own haptic feedback in onChange.
            onPress={() => {
              if (!selected) onChange(segmentValue);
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
    padding: TRACK_PADDING,
  },
  pill: {
    position: 'absolute',
    top: TRACK_PADDING,
    bottom: TRACK_PADDING,
    left: TRACK_PADDING,
    borderRadius: radius.md - 3,
    backgroundColor: pinkTheme.cardBg,
    shadowColor: '#171215',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  pillCompact: {
    borderRadius: radius.sm,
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
  label: {
    ...type.subhead,
    fontWeight: '600',
  },
  labelCompact: {
    ...type.footnote,
    fontWeight: '600',
  },
});
