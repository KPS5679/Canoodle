import React, { useState } from 'react';
import { View, StyleSheet, Text, TextInput, TouchableOpacity, Image, Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { X, Camera, ImagePlus, Send } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { router } from 'expo-router';

export default function CreatePostScreen() {
  const { theme, addPost, currentUser } = useApp();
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
    router.back();
  };

  const canPost = postContent.trim().length > 0 || selectedImage !== null;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={[styles.header, { backgroundColor: theme.cardBg, borderBottomColor: theme.border }]}>
        <TouchableOpacity
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.back();
          }}
          style={styles.closeButton}
        >
          <X color={theme.text} size={24} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.text }]}>New Post</Text>
        <TouchableOpacity
          onPress={handlePost}
          disabled={!canPost}
          style={[
            styles.postButton,
            { backgroundColor: canPost ? theme.primary : theme.border },
          ]}
        >
          <Text style={[styles.postButtonText, { opacity: canPost ? 1 : 0.5 }]}>Post</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <ScrollView style={styles.flex} contentContainerStyle={styles.scrollContent}>
          <View style={styles.composerRow}>
            <View style={[styles.avatar, { backgroundColor: theme.secondary }]}>
              {currentUser?.profileImage ? (
                <Image source={{ uri: currentUser.profileImage }} style={styles.avatarImage} />
              ) : (
                <Text style={[styles.avatarText, { color: theme.primary }]}>
                  {currentUser?.username[0].toUpperCase()}
                </Text>
              )}
            </View>
            <View style={styles.composerContent}>
              <Text style={[styles.username, { color: theme.text }]}>{currentUser?.username}</Text>
              <TextInput
                style={[styles.input, { color: theme.text }]}
                placeholder="What's on your mind?"
                placeholderTextColor={theme.textSecondary}
                value={postContent}
                onChangeText={setPostContent}
                multiline
                autoFocus
                textAlignVertical="top"
              />
            </View>
          </View>

          {selectedImage && (
            <View style={styles.imagePreviewContainer}>
              <Image source={{ uri: selectedImage }} style={styles.selectedImage} />
              <TouchableOpacity
                style={[styles.removeImageButton, { backgroundColor: 'rgba(0,0,0,0.6)' }]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setSelectedImage(null);
                }}
              >
                <X color="#FFFFFF" size={18} />
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>

        <View style={[styles.toolbar, { backgroundColor: theme.cardBg, borderTopColor: theme.border }]}>
          <TouchableOpacity onPress={takePhoto} style={styles.toolbarButton}>
            <Camera color={theme.primary} size={24} />
          </TouchableOpacity>
          <TouchableOpacity onPress={pickImage} style={styles.toolbarButton}>
            <ImagePlus color={theme.primary} size={24} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  closeButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  postButton: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
  },
  postButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    flexGrow: 1,
  },
  composerRow: {
    flexDirection: 'row',
    gap: 12,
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
  composerContent: {
    flex: 1,
  },
  username: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
  },
  input: {
    fontSize: 16,
    lineHeight: 22,
    minHeight: 100,
  },
  imagePreviewContainer: {
    marginTop: 16,
    position: 'relative',
  },
  selectedImage: {
    width: '100%',
    height: 240,
    borderRadius: 16,
  },
  removeImageButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  toolbar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    gap: 16,
  },
  toolbarButton: {
    padding: 8,
  },
});
