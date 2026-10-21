import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Heart, MessageCircle, Star, Gamepad2 } from 'lucide-react-native';
import Avatar from '@/components/Avatar';
import PressableScale from '@/components/motion/PressableScale';
import { pinkTheme, pastel } from '@/constants/colors';
import { type, radius, elevation } from '@/constants/design';
import { formatRelativeTime } from '@/lib/format';
import { findPositionByLabel, OTHER_POSITION } from '@/constants/positions';
import type { Post } from '@/types';

/**
 * Posts auto-created from a dropped pin (AppContext's addPin) are plain
 * text in the shape "📍 {location}\n{position} - ⭐⭐⭐[ 🎮]\n{description}".
 * Recognising that shape lets the card show a proper summary instead of
 * raw emoji. Anything else is an ordinary post.
 */
const PIN_POST = /^📍 (.+)\n(.+?) - (⭐+)( 🎮)?(?:\n([\s\S]*))?$/u;

type PinSummary = { location: string; position: string; rating: number; singlePlayer: boolean; description: string };

function parsePinPost(content: string): PinSummary | null {
  const match = content.match(PIN_POST);
  if (!match) return null;
  return {
    location: match[1],
    position: match[2],
    rating: Array.from(match[3]).length,
    singlePlayer: !!match[4],
    description: (match[5] ?? '').trim(),
  };
}

type PostCardProps = {
  post: Post;
  currentUserId?: string;
  onLike: (postId: string) => void;
  /** On the post's own screen: tapping the card or comment icon doesn't
   * open the post again. */
  detail?: boolean;
};

export default function PostCard({ post, currentUserId, onLike, detail = false }: PostCardProps) {
  const hasLiked = !!currentUserId && (post.likedBy || []).includes(currentUserId);
  const pin = post.content ? parsePinPost(post.content) : null;
  // Custom Other text keeps its own wording with the Other icon.
  const knownPosition = pin ? findPositionByLabel(pin.position) : null;
  const positionIcon = (knownPosition ?? OTHER_POSITION).icon;
  const positionLabel = knownPosition ? knownPosition.label : pin?.position;
  // Created once per card; state rather than a ref so it's safe to read in render.
  const [heartScale] = useState(() => new Animated.Value(1));

  const openPost = () => {
    if (detail) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/post/${post.id}`);
  };

  const handleLike = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    heartScale.setValue(0.7);
    Animated.spring(heartScale, { toValue: 1, friction: 3, tension: 220, useNativeDriver: true }).start();
    onLike(post.id);
  };

  return (
    <PressableScale onPress={openPost} disabled={detail} activeScale={0.985} style={styles.card}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.author}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push(`/user/${post.userId}`);
          }}
          accessibilityRole="button"
          accessibilityLabel={`${post.username}'s profile`}
        >
          <Avatar uri={post.profileImage} name={post.username} size={40} />
          <View style={styles.authorText}>
            <Text style={styles.username} numberOfLines={1}>{post.username}</Text>
            <Text style={styles.meta} numberOfLines={1}>
              {pin ? `${pin.location} · ` : ''}{formatRelativeTime(post.timestamp)}
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      {pin ? (
        <View style={styles.body}>
          <View style={styles.pinSummary}>
            <Image source={{ uri: positionIcon }} style={styles.pinSummaryIcon} contentFit="cover" />
            <View style={styles.pinSummaryText}>
              <Text style={styles.pinPosition} numberOfLines={1}>{positionLabel}</Text>
              <View style={styles.starRow} accessibilityLabel={`${pin.rating} out of 5 stars`}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    size={13}
                    color={s <= pin.rating ? pinkTheme.starRating : pinkTheme.border}
                    fill={s <= pin.rating ? pinkTheme.starRating : pinkTheme.border}
                  />
                ))}
              </View>
            </View>
            {pin.singlePlayer && (
              <View style={styles.soloBadge}>
                <Gamepad2 color={pastel.lavender.fg} size={13} />
                <Text style={styles.soloBadgeText}>Solo</Text>
              </View>
            )}
          </View>
          {pin.description ? <Text style={styles.content}>{pin.description}</Text> : null}
        </View>
      ) : post.content ? (
        <View style={styles.body}>
          <Text style={styles.content}>{post.content}</Text>
        </View>
      ) : null}

      {post.image ? (
        <Image source={{ uri: post.image }} style={styles.image} contentFit="cover" transition={200} />
      ) : null}

      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.action}
          onPress={handleLike}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel={hasLiked ? 'Unlike' : 'Like'}
          accessibilityState={{ selected: hasLiked }}
        >
          <Animated.View style={{ transform: [{ scale: heartScale }] }}>
            <Heart
              color={hasLiked ? pinkTheme.primary : pinkTheme.text}
              fill={hasLiked ? pinkTheme.primary : 'transparent'}
              size={23}
              strokeWidth={1.9}
            />
          </Animated.View>
          {post.likes > 0 && <Text style={[styles.actionCount, hasLiked && styles.actionCountActive]}>{post.likes}</Text>}
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.action}
          onPress={openPost}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Comments"
        >
          <MessageCircle color={pinkTheme.text} size={22} strokeWidth={1.9} />
          {(post.comments || []).length > 0 && (
            <Text style={styles.actionCount}>{(post.comments || []).length}</Text>
          )}
        </TouchableOpacity>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 12,
    marginTop: 12,
    backgroundColor: pinkTheme.cardBg,
    borderRadius: radius.xl,
    overflow: 'hidden',
    ...elevation.card,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
  },
  author: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  authorText: {
    flex: 1,
    gap: 1,
  },
  username: {
    ...type.headline,
    color: pinkTheme.text,
  },
  meta: {
    ...type.footnote,
    color: pinkTheme.textTertiary,
  },
  body: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 10,
  },
  content: {
    ...type.body,
    color: pinkTheme.text,
  },
  pinSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: pastel.blush.bg,
  },
  pinSummaryIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
    backgroundColor: pinkTheme.cardBg,
  },
  pinSummaryText: {
    flex: 1,
    gap: 3,
  },
  pinPosition: {
    ...type.headline,
    color: pinkTheme.text,
  },
  starRow: {
    flexDirection: 'row',
    gap: 2,
  },
  soloBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: pastel.lavender.bg,
  },
  soloBadgeText: {
    ...type.caption,
    color: pastel.lavender.fg,
  },
  image: {
    width: '100%',
    aspectRatio: 1,
    marginBottom: 10,
    backgroundColor: pinkTheme.surfaceMuted,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 22,
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 14,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionCount: {
    ...type.subhead,
    fontWeight: '600',
    color: pinkTheme.text,
  },
  actionCountActive: {
    color: pinkTheme.primary,
  },
});
