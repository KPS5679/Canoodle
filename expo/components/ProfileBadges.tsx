import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Sparkles } from 'lucide-react-native';
import { pastel } from '@/constants/colors';
import { type, radius } from '@/constants/design';
import { relationshipStatusLabel } from '@/constants/profile-options';

/** Relationship status (when the user shows it) and the sample-account
 * label, under the username on a profile. Renders nothing if neither. */
export default function ProfileBadges({
  relationshipStatus,
  isSample,
}: {
  relationshipStatus?: string | null;
  isSample?: boolean;
}) {
  const status = relationshipStatusLabel(relationshipStatus);
  if (!status && !isSample) return null;
  return (
    <View style={styles.row}>
      {status && (
        <View style={[styles.badge, { backgroundColor: pastel.blush.bg }]} accessibilityLabel={`Relationship status: ${status.label}`}>
          <Text style={styles.emoji}>{status.emoji}</Text>
          <Text style={[styles.text, { color: pastel.blush.fg }]}>{status.label}</Text>
        </View>
      )}
      {isSample && (
        <View style={[styles.badge, { backgroundColor: pastel.butter.bg }]} accessibilityLabel="Sample account">
          <Sparkles color={pastel.butter.fg} size={12} strokeWidth={2.4} />
          <Text style={[styles.text, { color: pastel.butter.fg }]}>Sample account</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  emoji: {
    fontSize: 12,
  },
  text: {
    ...type.caption,
  },
});
