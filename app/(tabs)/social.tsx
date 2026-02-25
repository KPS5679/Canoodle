import React, { useState } from 'react';
import { View, StyleSheet, Text, TextInput, TouchableOpacity, ScrollView, Image, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { ImagePlus, Send, Heart, MessageCircle, Camera } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { router } from 'expo-router';

export default function SocialScreen() {
  const { theme, posts, addPost, currentUser, likePost } = useApp();
  const [postContent, setPostContent] = useState('');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const pickImage = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (!result.canceled) {
      setSelectedImage(result.assets[0].uri);
    }
  };

  const takePhoto = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Camera access is required to take photos.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });
    if (!result.canceled) {
      setSelectedImage(result.assets[0].uri);
    }
  };

  const handlePost = async () => {
    if (!postContent.trim() && !selectedImage) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Empty post', 'Please add some content or an image');
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    addPost(postContent, selectedImage);
    setPostContent('');
    setSelectedImage(null);
  };

  const formatTime = (timestamp: number) => {
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={[styles.header, { backgroundColor: theme.cardBg, borderBottomColor: theme.border }]}>
        <Text style={[styles.headerTitle, { color: theme.primary }]}>Social Feed</Text>
      </View>

      <View style={[styles.createPost, { backgroundColor: theme.cardBg, borderBottomColor: theme.border }]}>
        <View style={styles.createPostHeader}>
          <View style={[styles.avatar, { backgroundColor: theme.secondary }]}>
            {currentUser?.profileImage ? (
              <Image source={{ uri: currentUser.profileImage }} style={styles.avatarImage} />
            ) : (
              <Text style={[styles.avatarText, { color: theme.primary }]}>
                {currentUser?.username[0].toUpperCase()}
              </Text>
            )}
          </View>
          <TextInput
            style={[styles.input, { color: theme.text, borderColor: theme.border }]}
            placeholder="Share your thoughts..."
            placeholderTextColor={theme.textSecondary}
            value={postContent}
            onChangeText={setPostContent}
            multiline
          />
        </View>
        {selectedImage && (
          <Image source={{ uri: selectedImage }} style={styles.selectedImage} />
        )}
        <View style={styles.postActions}>
          <View style={styles.mediaIconRow}>
            <TouchableOpacity onPress={takePhoto} style={styles.iconButton}>
              <Camera color={theme.primary} size={24} />
            </TouchableOpacity>
            <TouchableOpacity onPress={pickImage} style={styles.iconButton}>
              <ImagePlus color={theme.primary} size={24} />
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            onPress={handlePost}
            style={[styles.postButton, { backgroundColor: theme.primary }]}
          >
            <Send color="#FFFFFF" size={18} />
            <Text style={styles.postButtonText}>Post</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.feed} showsVerticalScrollIndicator={false}>
        {posts.map((post) => {
          const hasLiked = currentUser ? (post.likedBy || []).includes(currentUser.id) : false;
          return (
          <TouchableOpacity 
            key={post.id} 
            style={[styles.postCard, { backgroundColor: theme.cardBg }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push(`/post/${post.id}`);
            }}
            activeOpacity={0.7}
          >
            <View style={styles.postHeader}>
              <View style={[styles.postAvatar, { backgroundColor: theme.secondary }]}>
                {post.profileImage ? (
                  <Image source={{ uri: post.profileImage }} style={styles.avatarImage} />
                ) : (
                  <Text style={[styles.avatarText, { color: theme.primary }]}>
                    {post.username[0].toUpperCase()}
                  </Text>
                )}
              </View>
              <View style={styles.postInfo}>
                <Text style={[styles.postUsername, { color: theme.text }]}>{post.username}</Text>
                <Text style={[styles.postTime, { color: theme.textSecondary }]}>
                  {formatTime(post.timestamp)}
                </Text>
              </View>
            </View>
            {post.content && (
              <Text style={[styles.postContent, { color: theme.text }]}>{post.content}</Text>
            )}
            {post.image && <Image source={{ uri: post.image }} style={styles.postImage} />}
            <View style={styles.postFooter}>
              <TouchableOpacity 
                style={styles.footerButton} 
                onPress={(e) => {
                  e.stopPropagation();
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  likePost(post.id);
                }}
              >
                <Heart 
                  color={hasLiked ? theme.primary : theme.textSecondary} 
                  size={20} 
                  fill={hasLiked ? theme.primary : 'none'}
                />
                <Text style={[styles.footerButtonText, { color: hasLiked ? theme.primary : theme.textSecondary }]}>
                  {post.likes}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.footerButton} 
                onPress={(e) => {
                  e.stopPropagation();
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  router.push(`/post/${post.id}`);
                }}
              >
                <MessageCircle color={theme.primary} size={20} />
                <Text style={[styles.footerButtonText, { color: theme.textSecondary }]}>
                  {(post.comments || []).length}
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        );})}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
  },
  createPost: {
    padding: 16,
    borderBottomWidth: 1,
  },
  createPostHeader: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarImage: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '700',
  },
  input: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
  },
  selectedImage: {
    width: '100%',
    height: 200,
    borderRadius: 16,
    marginBottom: 12,
  },
  postActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  iconButton: {
    padding: 8,
  },
  mediaIconRow: {
    flexDirection: 'row',
    gap: 4,
  },
  postButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  postButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  feed: {
    flex: 1,
  },
  postCard: {
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  postHeader: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  postAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  postInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  postUsername: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  postTime: {
    fontSize: 13,
  },
  postContent: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 12,
  },
  postImage: {
    width: '100%',
    height: 240,
    borderRadius: 12,
    marginBottom: 12,
  },
  postFooter: {
    flexDirection: 'row',
    gap: 24,
  },
  footerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
