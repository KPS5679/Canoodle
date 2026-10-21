import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { healthStyles } from '@/components/health/shared';
import { pastel, pinkTheme, type PastelName } from '@/constants/colors';
import { type } from '@/constants/design';

export type Highlight = { Icon: LucideIcon; tone: PastelName; label: string; value: string };

/** All-time patterns for the mode, as Settings-style rows. */
export default function HighlightsCard({ items }: { items: Highlight[] }) {
  return (
    <View style={[healthStyles.card, styles.card]}>
      {items.map(({ Icon, tone, label, value }, index) => (
        <View key={label} style={[styles.row, index > 0 && styles.rowDivider]}>
          <View style={[styles.icon, { backgroundColor: pastel[tone].bg }]}>
            <Icon color={pastel[tone].fg} size={16} strokeWidth={2.3} />
          </View>
          <Text style={styles.label}>{label}</Text>
          <Text style={styles.value} numberOfLines={1}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: 2,
    paddingHorizontal: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  rowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: pinkTheme.hairline,
  },
  icon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    ...type.headline,
    fontWeight: '500',
    color: pinkTheme.text,
    flex: 1,
  },
  value: {
    ...type.subhead,
    color: pinkTheme.textSecondary,
    maxWidth: '45%',
  },
});
