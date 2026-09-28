import React, { useState, useCallback } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, ScrollView, Image, TextInput, Alert, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Camera, Edit2, MapPin, Settings as SettingsIcon, BadgeCheck, History, ChevronRight } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import GlowIsland from '@/components/GlowIsland';
import { chromeIconActive, semanticColors } from '@/constants/colors';
import { useAuth } from '@/contexts/AuthContext';
import { router } from 'expo-router';
import ProfileAnalytics from '@/components/ProfileAnalytics';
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

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Personal</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setIsEditing(!isEditing);
            }}
          >
            <GlowIsland borderRadius={20} style={styles.iconPillInner}>
              <Edit2 color={chromeIconActive} size={20} />
            </GlowIsland>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push('/settings');
            }}
          >
            <GlowIsland borderRadius={20} style={styles.iconPillInner}>
              <SettingsIcon color={chromeIconActive} size={20} />
            </GlowIsland>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={{ paddingBottom: tabBarInset }}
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
        <View style={[styles.profileCard, { backgroundColor: theme.cardBg }]}>
          <TouchableOpacity onPress={pickImage} style={styles.avatarContainer}>
            <View style={[styles.avatar, { backgroundColor: theme.secondary }]}>
              {currentUser?.profileImage ? (
                <Image source={{ uri: currentUser.profileImage }} style={styles.avatarImage} />
              ) : (
                <Text style={[styles.avatarText, { color: theme.primary }]}>
                  {currentUser?.username[0].toUpperCase()}
                </Text>
              )}
            </View>
            <View style={[styles.cameraButton, { backgroundColor: theme.primary }]}>
              <Camera color="#FFFFFF" size={18} />
            </View>
          </TouchableOpacity>

          {isEditing ? (
            <View style={styles.editContainer}>
              <TextInput
                style={[styles.input, { color: theme.text, borderColor: theme.border }]}
                placeholder="Username"
                placeholderTextColor={theme.textSecondary}
                value={username}
                onChangeText={setUsername}
              />
              <TextInput
                style={[styles.input, styles.bioInput, { color: theme.text, borderColor: theme.border }]}
                placeholder="Bio"
                placeholderTextColor={theme.textSecondary}
                value={bio}
                onChangeText={setBio}
                multiline
              />
              <TouchableOpacity
                style={[styles.saveButton, { backgroundColor: theme.primary }]}
                onPress={handleSave}
              >
                <Text style={styles.saveButtonText}>Save Changes</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.profileInfo}>
              <Text style={[styles.username, { color: theme.text }]}>{currentUser?.username}</Text>
              {currentUser?.bio ? (
                <Text style={[styles.bio, { color: theme.textSecondary }]}>{currentUser.bio}</Text>
              ) : null}
            </View>
          )}
        </View>

        <View style={[styles.statsCard, { backgroundColor: theme.cardBg }]}>
          <Text style={[styles.statsTitle, { color: theme.text }]}>Experience Breakdown</Text>
          <View style={styles.statsGrid}>
            <View style={[styles.statItem, { backgroundColor: theme.background }]}>
              <Text style={[styles.statValue, { color: theme.primary }]}>{totalExperiences}</Text>
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Total</Text>
            </View>
            <View style={[styles.statItem, { backgroundColor: theme.background }]}>
              <Text style={[styles.statValue, { color: theme.primary }]}>
                {currentUser?.shagsCount || 0}
              </Text>
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Shags</Text>
            </View>
            <View style={[styles.statItem, { backgroundColor: theme.background }]}>
              <Text style={[styles.statValue, { color: theme.primary }]}>
                {currentUser?.singlePlayerCount || 0}
              </Text>
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Single Player</Text>
            </View>
            <View style={[styles.statItem, { backgroundColor: theme.background }]}>
              <View style={styles.statAuthenticatedValueRow}>
                <BadgeCheck color={semanticColors.medalGold} size={18} />
                <Text style={[styles.statValue, { color: semanticColors.medalGold }]}>
                  {currentUser?.authenticatedShagsCount || 0}
                </Text>
              </View>
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Authenticated</Text>
            </View>
          </View>
        </View>

        <ProfileAnalytics pins={pins} theme={theme} />

        <TouchableOpacity
          style={[styles.historyButton, { backgroundColor: theme.cardBg }]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push('/history');
          }}
          testID="open-history"
        >
          <View style={[styles.historyIcon, { backgroundColor: theme.background }]}>
            <History color={theme.primary} size={26} />
          </View>
          <View style={styles.historyText}>
            <Text style={[styles.historyTitle, { color: theme.text }]}>Experience History</Text>
            <Text style={[styles.historySubtitle, { color: theme.textSecondary }]}>
              {pins.length} {pins.length === 1 ? 'pin' : 'pins'} · {myPosts.length} {myPosts.length === 1 ? 'post' : 'posts'}
            </Text>
          </View>
          <ChevronRight color={theme.textSecondary} size={24} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.mapButton, { backgroundColor: theme.primary }]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            router.push('/');
          }}
        >
          <MapPin color="#FFFFFF" size={20} />
          <Text style={styles.mapButtonText}>View My Map</Text>
        </TouchableOpacity>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: chromeIconActive,
    textShadowColor: 'rgba(255,255,255,0.85)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconButton: {
    width: 40,
    height: 40,
  },
  iconPillInner: {
    width: 40,
    height: 40,
  },
  content: {
    flex: 1,
  },
  profileCard: {
    margin: 16,
    padding: 24,
    borderRadius: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  avatarText: {
    fontSize: 40,
    fontWeight: '700',
  },
  cameraButton: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileInfo: {
    alignItems: 'center',
    width: '100%',
  },
  username: {
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 8,
  },
  bio: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  editContainer: {
    width: '100%',
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 12,
  },
  bioInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  saveButton: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  statsCard: {
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 20,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  statsTitle: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  statItem: {
    flexBasis: '47%',
    flexGrow: 1,
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 4,
  },
  statAuthenticatedValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  mapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 12,
    paddingVertical: 16,
    borderRadius: 16,
  },
  mapButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },

  bottomSpacer: {
    height: 32,
  },

  historyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 18,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  historyIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyText: {
    flex: 1,
    gap: 3,
  },
  historyTitle: {
    fontSize: 19,
    fontWeight: '800',
  },
  historySubtitle: {
    fontSize: 15,
    fontWeight: '500',
  },
});
