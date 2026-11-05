import React, { useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, Platform } from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { Heart, MessageCircle, Star, Gamepad2, SmilePlus, BadgeCheck } from 'lucide-react-native';
import Avatar from '@/components/Avatar';
import PressableScale from '@/components/motion/PressableScale';
import { pinkTheme, pastel } from '@/constants/colors';
import { type, radius, elevation } from '@/constants/design';
import { formatRelativeTime } from '@/lib/format';
import { findPositionByLabel, OTHER_POSITION } from '@/constants/positions';
import { REACTIONS, type PostReactions } from '@/lib/reactions';
import { StatsCardFace, type CardSnapshot } from '@/components/StatsCard';
import type { Post, PostMilestone, ReactionEmoji } from '@/types';

const DOUBLE_TAP_MS = 260;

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
  reactions?: PostReactions;
  /** Pick an emoji, or null to remove yours. Hidden when not given. */
  onReact?: (postId: string, emoji: ReactionEmoji | null) => void;
  /** On the post's own screen: tapping the card or comment icon doesn't
   * open the post again. */
  detail?: boolean;
};

export default function PostCard({ post, currentUserId, onLike, reactions, onReact, detail = false }: PostCardProps) {
  const hasLiked = !!currentUserId && (post.likedBy || []).includes(currentUserId);
  const pin = post.content ? parsePinPost(post.content) : null;
  // Custom Other text keeps its own wording with the Other icon.
  const knownPosition = pin ? findPositionByLabel(pin.position) : null;
  const positionIcon = (knownPosition ?? OTHER_POSITION).icon;
  const positionLabel = knownPosition ? knownPosition.label : pin?.position;
  // Created once per card; state rather than a ref so it's safe to read in render.
  const [heartScale] = useState(() => new Animated.Value(1));
  const [burst] = useState(() => new Animated.Value(0));
  const [trayOpen, setTrayOpen] = useState(false);
  const lastTap = useRef(0);
  const singleTapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  const playBurst = () => {
    burst.setValue(0);
    Animated.sequence([
      Animated.spring(burst, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }),
      Animated.timing(burst, { toValue: 2, duration: 260, delay: 220, useNativeDriver: true }),
    ]).start();
  };

  // Double-tap likes (never unlikes) with a heart burst; a single tap opens
  // the post once the double-tap window has passed.
  const handleCardPress = () => {
    const now = Date.now();
    if (now - lastTap.current < DOUBLE_TAP_MS) {
      lastTap.current = 0;
      if (singleTapTimer.current) clearTimeout(singleTapTimer.current);
      playBurst();
      if (!hasLiked) handleLike();
      else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      return;
    }
    lastTap.current = now;
    if (!detail) singleTapTimer.current = setTimeout(openPost, DOUBLE_TAP_MS);
  };

  const react = (emoji: ReactionEmoji) => {
    Haptics.selectionAsync();
    setTrayOpen(false);
    onReact?.(post.id, reactions?.mine === emoji ? null : emoji);
  };

  const burstStyle = {
    opacity: burst.interpolate({ inputRange: [0, 0.3, 1, 2], outputRange: [0, 1, 1, 0] }),
    transform: [{ scale: burst.interpolate({ inputRange: [0, 1, 2], outputRange: [0.3, 1, 1.25] }) }],
  };

  return (
    <PressableScale onPress={handleCardPress} activeScale={0.985} style={styles.card}>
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

      {post.kind === 'milestone' && post.milestone ? (
        <MilestoneBody milestone={post.milestone} />
      ) : post.kind === 'card' && post.card ? (
        <View style={styles.body}>
          {post.content ? <Text style={styles.content}>{post.content}</Text> : null}
          <StatsCardFace snapshot={post.card as CardSnapshot} />
        </View>
      ) : pin ? (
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
            {!pin.singlePlayer && post.pin?.isAuthenticated && (
              <View style={styles.verifiedBadge}>
                <BadgeCheck color={pastel.mint.fg} size={13} strokeWidth={2.4} />
                <Text style={styles.verifiedBadgeText}>Verified together</Text>
              </View>
            )}
          </View>
          {post.pin && (
            <View style={styles.mapPreview} pointerEvents="none">
              <MapView
                style={StyleSheet.absoluteFill}
                provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
                initialRegion={{ latitude: post.pin.latitude, longitude: post.pin.longitude, latitudeDelta: 0.03, longitudeDelta: 0.03 }}
                scrollEnabled={false}
                zoomEnabled={false}
                rotateEnabled={false}
                pitchEnabled={false}
                toolbarEnabled={false}
                showsPointsOfInterests={false}
                liteMode
              >
                <Marker coordinate={{ latitude: post.pin.latitude, longitude: post.pin.longitude }} pinColor={pinkTheme.primary} />
              </MapView>
            </View>
          )}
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

      <Animated.View pointerEvents="none" style={[styles.burst, burstStyle]}>
        <Heart color="#FFFFFF" fill={pinkTheme.primary} size={96} strokeWidth={1.2} />
      </Animated.View>

      {trayOpen && onReact && (
        <View style={styles.tray}>
          {REACTIONS.map((emoji) => (
            <TouchableOpacity
              key={emoji}
              onPress={() => react(emoji)}
              style={[styles.trayItem, reactions?.mine === emoji && { backgroundColor: pastel.blush.bg }]}
              accessibilityRole="button"
              accessibilityLabel={`React ${emoji}`}
            >
              <Text style={styles.trayEmoji}>{emoji}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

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
        {onReact && (
          <TouchableOpacity
            style={styles.action}
            onPress={() => {
              Haptics.selectionAsync();
              setTrayOpen((open) => !open);
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="React"
          >
            {reactions?.mine ? (
              <Text style={styles.myReaction}>{reactions.mine}</Text>
            ) : (
              <SmilePlus color={pinkTheme.text} size={22} strokeWidth={1.9} />
            )}
          </TouchableOpacity>
        )}
        {reactions && reactions.counts.length > 0 && (
          <View style={styles.reactionSummary}>
            {reactions.counts.slice(0, 3).map(({ emoji, count }) => (
              <View key={emoji} style={[styles.reactionChip, reactions.mine === emoji && { backgroundColor: pastel.blush.bg }]}>
                <Text style={styles.reactionChipEmoji}>{emoji}</Text>
                <Text style={styles.reactionChipCount}>{count}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </PressableScale>
  );
}

const MILESTONE_STYLE: Record<PostMilestone['type'], { emoji: string; colors: readonly [string, string]; accent: string }> = {
  cities: { emoji: '🌍', colors: [pastel.mint.bg, pastel.sky.bg], accent: pastel.mint.fg },
  streak: { emoji: '🔥', colors: [pastel.butter.bg, pastel.peach.bg], accent: pastel.peach.fg },
};

function MilestoneBody({ milestone }: { milestone: PostMilestone }) {
  const look = MILESTONE_STYLE[milestone.type];
  const title = milestone.type === 'cities'
    ? `${milestone.count} cities explored`
    : `${milestone.count}-week streak`;
  const subtitle = milestone.type === 'cities' ? `Newest: ${milestone.city}` : 'A pin every week, no misses';
  return (
    <View style={styles.body}>
      <LinearGradient colors={look.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.milestone}>
        <Text style={styles.milestoneEmoji}>{look.emoji}</Text>
        <Text style={[styles.milestoneLabel, { color: look.accent }]}>Milestone</Text>
        <Text style={styles.milestoneTitle}>{title}</Text>
        <Text style={styles.milestoneSubtitle}>{subtitle}</Text>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  milestone: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16,
    borderRadius: radius.lg,
    gap: 4,
  },
  milestoneEmoji: {
    fontSize: 44,
    marginBottom: 4,
  },
  milestoneLabel: {
    ...type.overline,
  },
  milestoneTitle: {
    ...type.title2,
    color: pinkTheme.text,
    textAlign: 'center',
  },
  milestoneSubtitle: {
    ...type.subhead,
    color: pinkTheme.textSecondary,
    textAlign: 'center',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: pastel.mint.bg,
  },
  verifiedBadgeText: {
    ...type.caption,
    color: pastel.mint.fg,
  },
  mapPreview: {
    height: 120,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: pinkTheme.surfaceMuted,
  },
  burst: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tray: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    gap: 4,
    marginHorizontal: 12,
    marginBottom: 6,
    padding: 6,
    borderRadius: radius.pill,
    backgroundColor: pinkTheme.cardBg,
    ...elevation.raised,
  },
  trayItem: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trayEmoji: {
    fontSize: 24,
  },
  myReaction: {
    fontSize: 20,
  },
  reactionSummary: {
    flexDirection: 'row',
    gap: 6,
    marginLeft: 'auto',
  },
  reactionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: pinkTheme.surfaceMuted,
  },
  reactionChipEmoji: {
    fontSize: 13,
  },
  reactionChipCount: {
    ...type.caption,
    color: pinkTheme.text,
  },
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
