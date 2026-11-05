import React, { useState, useCallback } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, ScrollView, TextInput, Alert, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Camera, PenLine, Settings as SettingsIcon, History, ChevronRight, Globe, Users, EyeOff, Palette, Heart } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import ScreenHeader from '@/components/ScreenHeader';
import { pastel } from '@/constants/colors';
import PastelBackdrop from '@/components/PastelBackdrop';
import Avatar from '@/components/Avatar';
import StatsCard from '@/components/StatsCard';
import { useCardTheme } from '@/lib/card-theme';
import { relationshipStatusLabel } from '@/constants/profile-options';
import PressableScale from '@/components/motion/PressableScale';
import FadeInView from '@/components/motion/FadeInView';
import { type, radius, elevation } from '@/constants/design';
import { useAuth } from '@/contexts/AuthContext';
import { router } from 'expo-router';
import { useTabBarInset } from '@/hooks/useTabBarInset';
import { useQuery } from '@tanstack/react-query';
import { fetchPostsForUser, myPostsQueryKey } from '@/lib/supabase-data';

export default function ProfileScreen() {
  // myPins, not pins: pins follows the map's Mine/Friends/Global filter.
  const { theme, currentUser, updateProfile, myPins: pins, refetchPins, friends } = useApp();
  const { refetchUser } = useAuth();
  const tabBarInset = useTabBarInset();
  // Same query as the Experience History page, so its posts are already
  // loaded when it opens.
  const myPostsQuery = useQuery({
    queryKey: myPostsQueryKey(currentUser?.id),
    queryFn: () => fetchPostsForUser(currentUser!.id),
    enabled: !!currentUser,
  });
  const myPosts = myPostsQuery.data ?? [];
  const [isEditing, setIsEditing] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [username, setUsername] = useState(currentUser?.username || '');
  const [bio, setBio] = useState(currentUser?.bio || '');

  const handleRefresh = useCallback(async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsRefreshing(true);
    try {
      await Promise.all([refetchUser(), refetchPins()]);
    } catch (err) {
      console.error('Error refreshing profile:', err);
    } finally {
      setIsRefreshing(false);
    }
  }, [refetchUser, refetchPins]);


  const pickImage = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled) {
      const imageUri = result.assets[0].uri;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      updateProfile({ profileImage: imageUri });
    }
  };

  const handleSave = () => {
    if (!username.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Error', 'Username cannot be empty');
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    updateProfile({ username, bio });
    setIsEditing(false);
  };

  const privacy = {
    public: { label: 'Public', Icon: Globe },
    friends: { label: 'Friends only', Icon: Users },
    secret: { label: 'Secret Diary', Icon: EyeOff },
  }[currentUser?.privacyMode ?? 'public'];
  const relationship = relationshipStatusLabel(currentUser?.relationshipStatus);
  const [cardTheme] = useCardTheme(currentUser?.id);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <PastelBackdrop />
      <ScreenHeader
        title="Personal"
        actions={[
          { Icon: PenLine, onPress: () => setIsEditing(!isEditing), accessibilityLabel: isEditing ? 'Stop editing profile' : 'Edit profile' },
          { Icon: SettingsIcon, onPress: () => router.push('/settings'), accessibilityLabel: 'Settings' },
        ]}
      />

      <ScrollView
        style={styles.content}
        contentContainerStyle={{ paddingBottom: tabBarInset + 8 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
      >
        <View style={styles.hero}>
          <View style={styles.heroRow}>
            <TouchableOpacity
              onPress={pickImage}
              accessibilityRole="button"
              accessibilityLabel="Change profile photo"
            >
              <Avatar uri={currentUser?.profileImage} name={currentUser?.username} size={84} ring />
              <View style={[styles.cameraBadge, { backgroundColor: theme.text, borderColor: theme.background }]}>
                <Camera color="#FFFFFF" size={12} strokeWidth={2.4} />
              </View>
            </TouchableOpacity>
            <View style={styles.heroText}>
              <Text style={[styles.username, { color: theme.text }]} numberOfLines={1}>{currentUser?.username}</Text>
              {currentUser?.bio ? (
                <Text style={[styles.bio, { color: theme.textSecondary }]} numberOfLines={3}>{currentUser.bio}</Text>
              ) : !isEditing ? (
                <TouchableOpacity onPress={() => setIsEditing(true)} accessibilityRole="button" hitSlop={8}>
                  <Text style={[styles.bio, { color: theme.textTertiary }]}>Add a bio…</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

          {!isEditing && (
            <View style={styles.chips}>
              <TouchableOpacity
                style={[styles.chip, { backgroundColor: theme.cardBg }]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  router.push('/settings');
                }}
                accessibilityRole="button"
                accessibilityLabel={`Privacy: ${privacy.label}. Change in Settings`}
              >
                <privacy.Icon color={theme.textSecondary} size={13} strokeWidth={2.2} />
                <Text style={[styles.chipText, { color: theme.textSecondary }]}>{privacy.label}</Text>
              </TouchableOpacity>
              {relationship && (
                <TouchableOpacity
                  style={[styles.chip, { backgroundColor: pastel.blush.bg }]}
                  onPress={() => router.push('/profile-details')}
                  accessibilityRole="button"
                  accessibilityLabel={`Relationship status: ${relationship.label}. Edit in Profile Details`}
                >
                  <Text style={styles.chipEmoji}>{relationship.emoji}</Text>
                  <Text style={[styles.chipText, { color: pastel.blush.fg }]}>{relationship.label}</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[styles.chip, { backgroundColor: pastel.sky.bg }]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  router.push('/friends');
                }}
                accessibilityRole="button"
                testID="profile-friends-chip"
              >
                <Users color={pastel.sky.fg} size={13} strokeWidth={2.2} />
                <Text style={[styles.chipText, { color: pastel.sky.fg }]}>
                  {friends.length} {friends.length === 1 ? 'friend' : 'friends'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {isEditing && (
            <View style={styles.editCard}>
              <TextInput
                style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceMuted }]}
                placeholder="Username"
                placeholderTextColor={theme.textTertiary}
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
              />
              <TextInput
                style={[styles.input, styles.bioInput, { color: theme.text, backgroundColor: theme.surfaceMuted }]}
                placeholder="Write a short bio"
                placeholderTextColor={theme.textTertiary}
                value={bio}
                onChangeText={setBio}
                multiline
              />
              <TouchableOpacity style={[styles.saveButton, { backgroundColor: theme.primary }]} onPress={handleSave}>
                <Text style={styles.saveButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        <FadeInView delay={60}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>Your Stats</Text>
            <PressableScale
              activeScale={0.95}
              style={[styles.sharePill, { backgroundColor: theme.cardBg }]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push('/share-stats');
              }}
              accessibilityRole="button"
              accessibilityLabel="Customise and share your card"
              testID="open-share-stats"
            >
              <Palette color={theme.primary} size={13} strokeWidth={2.4} />
              <Text style={[styles.sharePillText, { color: theme.primary }]}>Customise & Share</Text>
            </PressableScale>
          </View>
          <StatsCard pins={pins} username={currentUser?.username ?? ''} scopeLabel="All time" theme={cardTheme} style={styles.statsCardWrap} />
        </FadeInView>

        <FadeInView delay={120}>
          <View style={[styles.group, { backgroundColor: theme.cardBg }]}>
            <PressableScale
              activeScale={0.98}
              style={styles.groupRow}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push('/invite');
              }}
              testID="open-invite"
              accessibilityRole="button"
            >
              <View style={[styles.historyIcon, { backgroundColor: pastel.blush.bg }]}>
                <Heart color={pastel.blush.fg} size={20} strokeWidth={2.2} />
              </View>
              <View style={styles.historyText}>
                <Text style={[styles.historyTitle, { color: theme.text }]}>Invite Partner</Text>
                <Text style={[styles.historySubtitle, { color: theme.textSecondary }]}>Get them on Canoodle to confirm pins</Text>
              </View>
              <ChevronRight color={theme.textTertiary} size={20} />
            </PressableScale>
            <View style={[styles.groupDivider, { backgroundColor: theme.hairline }]} />
            <PressableScale
              activeScale={0.98}
              style={styles.groupRow}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push('/history');
              }}
              testID="open-history"
              accessibilityRole="button"
            >
              <View style={[styles.historyIcon, { backgroundColor: pastel.peach.bg }]}>
                <History color={pastel.peach.fg} size={20} strokeWidth={2.2} />
              </View>
              <View style={styles.historyText}>
                <Text style={[styles.historyTitle, { color: theme.text }]}>Experience History</Text>
                <Text style={[styles.historySubtitle, { color: theme.textSecondary }]}>
                  {pins.length} {pins.length === 1 ? 'pin' : 'pins'} · {myPosts.length} {myPosts.length === 1 ? 'post' : 'posts'}
                </Text>
              </View>
              <ChevronRight color={theme.textTertiary} size={20} />
            </PressableScale>
          </View>
        </FadeInView>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  hero: {
    paddingTop: 4,
    paddingHorizontal: 20,
    paddingBottom: 8,
    gap: 14,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  heroText: {
    flex: 1,
    gap: 4,
  },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  username: {
    ...type.title2,
  },
  bio: {
    ...type.subhead,
    fontWeight: '400',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    ...elevation.card,
  },
  chipEmoji: {
    fontSize: 12,
  },
  chipText: {
    ...type.caption,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 20,
    marginTop: 14,
    marginBottom: 10,
  },
  sectionTitle: {
    ...type.overline,
  },
  sharePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    ...elevation.card,
  },
  sharePillText: {
    ...type.caption,
    fontWeight: '700',
  },
  statsCardWrap: {
    marginHorizontal: 16,
    ...elevation.raised,
  },
  editCard: {
    gap: 10,
  },
  input: {
    ...type.body,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  bioInput: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  saveButton: {
    alignItems: 'center',
    paddingVertical: 15,
    borderRadius: radius.md,
    ...elevation.accent,
  },
  saveButtonText: {
    ...type.headline,
    color: '#FFFFFF',
  },
  group: {
    marginHorizontal: 16,
    marginTop: 20,
    borderRadius: radius.xl,
    overflow: 'hidden',
    ...elevation.card,
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  groupDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 74,
  },
  historyIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyText: {
    flex: 1,
    gap: 2,
  },
  historyTitle: {
    ...type.headline,
    fontSize: 17,
  },
  historySubtitle: {
    ...type.footnote,
  },
});
