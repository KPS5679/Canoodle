import React, { useState, useCallback } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, ScrollView, TextInput, Alert, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Camera, PenLine, Settings as SettingsIcon, BadgeCheck, History, ChevronRight, Globe, Users, EyeOff, Share2, Heart } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import ScreenHeader from '@/components/ScreenHeader';
import { pastel } from '@/constants/colors';
import PastelBackdrop from '@/components/PastelBackdrop';
import Avatar from '@/components/Avatar';
import ProfileBadges from '@/components/ProfileBadges';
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
  const { theme, currentUser, updateProfile, myPins: pins, refetchPins } = useApp();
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

  const totalExperiences = (currentUser?.shagsCount || 0) + (currentUser?.singlePlayerCount || 0);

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

  const stats = [
    { label: 'Total', value: totalExperiences, tone: pastel.blush },
    { label: 'Shags', value: currentUser?.shagsCount || 0, tone: pastel.peach },
    { label: 'Solo', value: currentUser?.singlePlayerCount || 0, tone: pastel.lavender },
    { label: 'Verified', value: currentUser?.authenticatedShagsCount || 0, verified: true, tone: pastel.butter },
  ];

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
          <TouchableOpacity
            onPress={pickImage}
            style={styles.avatarWrap}
            accessibilityRole="button"
            accessibilityLabel="Change profile photo"
          >
            <Avatar uri={currentUser?.profileImage} name={currentUser?.username} size={104} ring />
            <View style={[styles.cameraBadge, { backgroundColor: theme.text, borderColor: theme.background }]}>
              <Camera color="#FFFFFF" size={14} strokeWidth={2.4} />
            </View>
          </TouchableOpacity>

          {isEditing ? (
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
          ) : (
            <>
              <Text style={[styles.username, { color: theme.text }]}>{currentUser?.username}</Text>
              {currentUser?.bio ? (
                <Text style={[styles.bio, { color: theme.textSecondary }]}>{currentUser.bio}</Text>
              ) : null}
              <ProfileBadges relationshipStatus={currentUser?.relationshipStatus} isSample={currentUser?.isSample} />
              <TouchableOpacity
                style={[styles.privacyChip, { backgroundColor: theme.cardBg }]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  router.push('/settings');
                }}
                accessibilityRole="button"
                accessibilityLabel={`Privacy: ${privacy.label}. Change in Settings`}
              >
                <privacy.Icon color={theme.textSecondary} size={13} strokeWidth={2.2} />
                <Text style={[styles.privacyChipText, { color: theme.textSecondary }]}>{privacy.label}</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        <FadeInView delay={60}>
        <View style={[styles.statsCard, { backgroundColor: theme.cardBg }]}>
          {stats.map((stat, index) => (
            <View key={stat.label} style={[styles.stat, index > 0 && { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: theme.hairline }]}>
              <View style={styles.statValueRow}>
                {stat.verified && <BadgeCheck color={stat.tone.fg} size={17} strokeWidth={2.4} />}
                <Text style={[styles.statValue, { color: stat.tone.fg }]}>{stat.value}</Text>
              </View>
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>{stat.label}</Text>
            </View>
          ))}
        </View>

        </FadeInView>

        <FadeInView delay={120}>
        <PressableScale
          activeScale={0.98}
          style={[styles.historyRow, { backgroundColor: theme.cardBg }]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push('/history');
          }}
          testID="open-history"
          accessibilityRole="button"
        >
          <View style={[styles.historyIcon, { backgroundColor: pastel.peach.bg }]}>
            <History color={pastel.peach.fg} size={22} strokeWidth={2.2} />
          </View>
          <View style={styles.historyText}>
            <Text style={[styles.historyTitle, { color: theme.text }]}>Experience History</Text>
            <Text style={[styles.historySubtitle, { color: theme.textSecondary }]}>
              {pins.length} {pins.length === 1 ? 'pin' : 'pins'} · {myPosts.length} {myPosts.length === 1 ? 'post' : 'posts'}
            </Text>
          </View>
          <ChevronRight color={theme.textTertiary} size={20} />
        </PressableScale>
        {([
          { title: 'Share Your Stats', subtitle: 'A card for your Stories', Icon: Share2, tone: pastel.lavender, href: '/share-stats', testID: 'open-share-stats' },
          { title: 'Invite Partner', subtitle: 'Get them on Canoodle to confirm pins', Icon: Heart, tone: pastel.blush, href: '/invite', testID: 'open-invite' },
        ] as const).map((row) => (
          <PressableScale
            key={row.href}
            activeScale={0.98}
            style={[styles.historyRow, { backgroundColor: theme.cardBg }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push(row.href);
            }}
            testID={row.testID}
            accessibilityRole="button"
          >
            <View style={[styles.historyIcon, { backgroundColor: row.tone.bg }]}>
              <row.Icon color={row.tone.fg} size={22} strokeWidth={2.2} />
            </View>
            <View style={styles.historyText}>
              <Text style={[styles.historyTitle, { color: theme.text }]}>{row.title}</Text>
              <Text style={[styles.historySubtitle, { color: theme.textSecondary }]}>{row.subtitle}</Text>
            </View>
            <ChevronRight color={theme.textTertiary} size={20} />
          </PressableScale>
        ))}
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
    alignItems: 'center',
    paddingTop: 8,
    paddingHorizontal: 24,
    paddingBottom: 22,
  },
  avatarWrap: {
    marginBottom: 14,
  },
  cameraBadge: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  username: {
    ...type.title1,
    textAlign: 'center',
  },
  bio: {
    ...type.callout,
    fontWeight: '400',
    textAlign: 'center',
    marginTop: 6,
    maxWidth: 300,
  },
  privacyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    ...elevation.card,
  },
  privacyChipText: {
    ...type.caption,
  },
  editCard: {
    alignSelf: 'stretch',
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
  statsCard: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 24,
    paddingVertical: 16,
    borderRadius: radius.xl,
    ...elevation.card,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    ...type.title2,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    ...type.caption,
    fontWeight: '500',
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginHorizontal: 16,
    marginTop: 12,
    padding: 16,
    borderRadius: radius.xl,
    ...elevation.card,
  },
  historyIcon: {
    width: 46,
    height: 46,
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
