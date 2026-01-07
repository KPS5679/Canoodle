import React, { useState } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, ScrollView, Image, TextInput, Alert, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Camera, Edit2, MapPin, Lock, Unlock, Users, Calendar, LogOut } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { uploadProfileImage } from '@/lib/storage';
import { router } from 'expo-router';

const positions = [
  { id: 'missionary', label: 'Missionary', icon: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/wjlzk8ke65lz2v49gdtq3' },
  { id: 'doggy', label: 'Doggy', icon: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/7hrn6wsf79k5lby6zkp59' },
  { id: 'cowgirl', label: 'Cowgirl', icon: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/4gkzwx9g8178azhzxqoty' },
  { id: '69', label: '69', icon: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/5p61150ij4fmouf31sxvx' },
  { id: 'other', label: 'Other', icon: 'https://r2-pub.rork.com/generated-images/46c8dba9-de01-4fbd-9075-65a500d0d247.png' },
];

export default function ProfileScreen() {
  const { theme, currentUser, updateProfile, pins } = useApp();
  const { logout } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [username, setUsername] = useState(currentUser?.username || '');
  const [bio, setBio] = useState(currentUser?.bio || '');

  const totalExperiences = (currentUser?.shagsCount || 0) + (currentUser?.singlePlayerCount || 0);
  const totalRatings = currentUser
    ? currentUser.starRatings.one +
      currentUser.starRatings.two +
      currentUser.starRatings.three +
      currentUser.starRatings.four +
      currentUser.starRatings.five
    : 0;

  const getStarPercentage = (count: number) => {
    if (totalRatings === 0) return 0;
    return Math.round((count / totalRatings) * 100);
  };

  const getPositionStats = () => {
    const stats: Record<string, number> = {};
    pins.forEach((pin) => {
      if (!pin.position) return;
      const positionKey = positions.find(p => p.id === pin.position.toLowerCase()) ? pin.position.toLowerCase() : 'other';
      stats[positionKey] = (stats[positionKey] || 0) + 1;
    });
    return stats;
  };

  const positionStats = getPositionStats();
  const totalPositionCount = Object.values(positionStats).reduce((sum, count) => sum + count, 0);

  const getPositionPercentage = (count: number) => {
    if (totalPositionCount === 0) return 0;
    return Math.round((count / totalPositionCount) * 100);
  };

  const getPositionIcon = (positionName: string) => {
    if (!positionName) return positions[4].icon;
    const pos = positions.find(p => p.id === positionName.toLowerCase() || p.label.toLowerCase() === positionName.toLowerCase());
    return pos?.icon || positions[4].icon;
  };

  const sortedPins = [...pins].sort((a, b) => b.timestamp - a.timestamp);

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const pickImage = async () => {
    if (!currentUser?.id) return;
    
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled) {
      try {
        console.log('Uploading profile image to Firebase Storage...');
        const imageUrl = await uploadProfileImage(
          currentUser.id,
          result.assets[0].uri
        );
        console.log('Profile image uploaded successfully:', imageUrl);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        updateProfile({ profileImage: imageUrl });
      } catch (error) {
        console.error('Error uploading profile image:', error);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        Alert.alert('Upload Failed', 'Failed to upload profile image');
      }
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

  const togglePrivacy = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    updateProfile({ isPrivate: !currentUser?.isPrivate });
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
          onPress: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
        },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            await logout();
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={[styles.header, { backgroundColor: theme.cardBg, borderBottomColor: theme.border }]}>
        <Text style={[styles.headerTitle, { color: theme.primary }]}>Profile</Text>
        <TouchableOpacity onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setIsEditing(!isEditing);
        }}>
          <Edit2 color={theme.primary} size={24} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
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

          <View style={[styles.privacyRow, { borderTopColor: theme.border }]}>
            <View style={styles.privacyLeft}>
              {currentUser?.isPrivate ? (
                <Lock color={theme.textSecondary} size={20} />
              ) : (
                <Unlock color={theme.textSecondary} size={20} />
              )}
              <Text style={[styles.privacyText, { color: theme.text }]}>Private Profile</Text>
            </View>
            <Switch
              value={currentUser?.isPrivate || false}
              onValueChange={togglePrivacy}
              trackColor={{ false: theme.border, true: theme.secondary }}
              thumbColor={currentUser?.isPrivate ? theme.primary : '#f4f3f4'}
            />
          </View>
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
          </View>

          <View style={styles.ratingsContainer}>
            <Text style={[styles.ratingsTitle, { color: theme.text }]}>Star Ratings</Text>
            {currentUser && [5, 4, 3, 2, 1].map((stars) => {
              const keys = ['one', 'two', 'three', 'four', 'five'] as const;
              const key = keys[stars - 1];
              const count = currentUser.starRatings[key] || 0;
              const percentage = getStarPercentage(count);
              return (
                <View key={stars} style={styles.ratingRow}>
                  <Text style={[styles.ratingStars, { color: theme.textSecondary }]}>
                    {'⭐'.repeat(stars)}
                  </Text>
                  <View style={[styles.ratingBar, { backgroundColor: theme.border }]}>
                    <View
                      style={[styles.ratingBarFill, { backgroundColor: theme.primary, width: `${percentage}%` }]}
                    />
                  </View>
                  <Text style={[styles.ratingPercentage, { color: theme.textSecondary }]}>
                    {percentage}%
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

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

        <TouchableOpacity style={[styles.friendsButton, { backgroundColor: theme.cardBg }]} onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          router.push('/friends');
        }}>
          <Users color={theme.primary} size={20} />
          <Text style={[styles.friendsButtonText, { color: theme.primary }]}>Manage Friends</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <LogOut color="#FF3B30" size={20} />
          <Text style={styles.logoutButtonText}>Logout</Text>
        </TouchableOpacity>

        {totalPositionCount > 0 && (
          <View style={[styles.positionAnalyticsCard, { backgroundColor: theme.cardBg }]}>
            <Text style={[styles.statsTitle, { color: theme.text }]}>Position Analytics</Text>
            <View style={styles.positionStatsGrid}>
              {positions.map((position) => {
                const count = positionStats[position.id] || 0;
                const percentage = getPositionPercentage(count);
                if (count === 0) return null;
                return (
                  <View key={position.id} style={[styles.positionStatCard, { backgroundColor: theme.background }]}>
                    <Image source={{ uri: position.icon }} style={styles.positionStatIcon} />
                    <Text style={[styles.positionStatLabel, { color: theme.text }]}>{position.label}</Text>
                    <Text style={[styles.positionStatCount, { color: theme.primary }]}>{count}</Text>
                    <Text style={[styles.positionStatPercentage, { color: theme.textSecondary }]}>{percentage}%</Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {sortedPins.length > 0 && (
          <View style={[styles.pinsListCard, { backgroundColor: theme.cardBg }]}>
            <Text style={[styles.statsTitle, { color: theme.text }]}>Experience History</Text>
            {sortedPins.map((pin) => (
              <TouchableOpacity
                key={pin.id}
                style={[styles.pinItem, { backgroundColor: theme.background, borderColor: theme.border }]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                }}
              >
                <View style={styles.pinItemLeft}>
                  <Image source={{ uri: getPositionIcon(pin.position) }} style={styles.pinItemIcon} />
                  <View style={styles.pinItemInfo}>
                    <View style={styles.pinItemHeader}>
                      <Text style={[styles.pinItemPosition, { color: theme.text }]} numberOfLines={1}>
                        {pin.position ? (pin.position.charAt(0).toUpperCase() + pin.position.slice(1)) : 'Other'}
                      </Text>
                      <View style={styles.pinItemRating}>
                        {'⭐'.repeat(pin.rating).split('').map((star, i) => (
                          <Text key={i} style={styles.pinItemStar}>{star}</Text>
                        ))}
                      </View>
                    </View>
                    <View style={styles.pinItemMeta}>
                      <Calendar color={theme.textSecondary} size={12} />
                      <Text style={[styles.pinItemDate, { color: theme.textSecondary }]}>
                        {formatDate(pin.timestamp)}
                      </Text>
                    </View>
                    <Text style={[styles.pinItemLocation, { color: theme.textSecondary }]} numberOfLines={1}>
                      {pin.locationName}
                    </Text>
                    {pin.description && (
                      <Text style={[styles.pinItemDescription, { color: theme.text }]} numberOfLines={2}>
                        {pin.description}
                      </Text>
                    )}
                    {pin.isSinglePlayer && (
                      <View style={[styles.singlePlayerBadge, { backgroundColor: theme.secondary }]}>
                        <Text style={[styles.singlePlayerBadgeText, { color: theme.primary }]}>Single Player</Text>
                      </View>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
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
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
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
  privacyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    paddingTop: 20,
    marginTop: 20,
    borderTopWidth: 1,
  },
  privacyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  privacyText: {
    fontSize: 16,
    fontWeight: '600',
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
    gap: 12,
    marginBottom: 24,
  },
  statItem: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  ratingsContainer: {
    gap: 12,
  },
  ratingsTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  ratingStars: {
    fontSize: 12,
    width: 70,
  },
  ratingBar: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  ratingBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  ratingPercentage: {
    fontSize: 13,
    fontWeight: '600',
    width: 40,
    textAlign: 'right',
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
  friendsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 32,
    paddingVertical: 16,
    borderRadius: 16,
  },
  friendsButtonText: {
    fontSize: 16,
    fontWeight: '700',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 32,
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: '#FFF5F5',
    borderWidth: 2,
    borderColor: '#FF3B30',
  },
  logoutButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FF3B30',
  },
  positionAnalyticsCard: {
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
  positionStatsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 8,
  },
  positionStatCard: {
    width: '30%',
    padding: 12,
    borderRadius: 16,
    alignItems: 'center',
    gap: 6,
  },
  positionStatIcon: {
    width: 50,
    height: 50,
    borderRadius: 8,
  },
  positionStatLabel: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  positionStatCount: {
    fontSize: 24,
    fontWeight: '800',
  },
  positionStatPercentage: {
    fontSize: 12,
    fontWeight: '600',
  },
  pinsListCard: {
    marginHorizontal: 16,
    marginBottom: 32,
    padding: 20,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  pinItem: {
    marginTop: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  pinItemLeft: {
    flexDirection: 'row',
    gap: 12,
  },
  pinItemIcon: {
    width: 60,
    height: 60,
    borderRadius: 12,
  },
  pinItemInfo: {
    flex: 1,
    gap: 4,
  },
  pinItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pinItemPosition: {
    fontSize: 16,
    fontWeight: '800',
    flex: 1,
  },
  pinItemRating: {
    flexDirection: 'row',
  },
  pinItemStar: {
    fontSize: 14,
  },
  pinItemMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pinItemDate: {
    fontSize: 12,
    fontWeight: '600',
  },
  pinItemLocation: {
    fontSize: 13,
    fontWeight: '600',
  },
  pinItemDescription: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  singlePlayerBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 4,
  },
  singlePlayerBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
