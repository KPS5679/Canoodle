import React, { useState, useRef } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Animated,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { X, Camera, ImagePlus, MapPin } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { router, Stack } from 'expo-router';

export default function CreatePostScreen() {
  const { theme, addPost, currentUser } = useApp();
  const [postContent, setPostContent] = useState('');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const postButtonScale = useRef(new Animated.Value(1)).current;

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

    Animated.sequence([
      Animated.timing(postButtonScale, {
        toValue: 0.9,
        duration: 80,
        useNativeDriver: true,
      }),
      Animated.timing(postButtonScale, {
        toValue: 1,
        duration: 80,
        useNativeDriver: true,
      }),
    ]).start();

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    addPost(postContent, selectedImage);
    setPostContent('');
    setSelectedImage(null);
    router.back();
  };

  const canPost = postContent.trim().length > 0 || selectedImage !== null;
  const charCount = postContent.length;
  const maxChars = 500;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <TouchableOpacity
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.back();
              }}
              style={[styles.closeButton, { backgroundColor: theme.background }]}
              activeOpacity={0.7}
            >
              <X color={theme.textSecondary} size={20} />
            </TouchableOpacity>

            <Text style={[styles.headerTitle, { color: theme.text }]}>Create Post</Text>

            <Animated.View style={{ transform: [{ scale: postButtonScale }] }}>
              <TouchableOpacity
                onPress={handlePost}
                disabled={!canPost}
                style={[
                  styles.postButton,
                  {
                    backgroundColor: canPost ? theme.primary : theme.border,
                  },
                ]}
                activeOpacity={0.8}
              >
                <Text style={[styles.postButtonText, { opacity: canPost ? 1 : 0.5 }]}>Share</Text>
              </TouchableOpacity>
            </Animated.View>
          </View>

          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={0}
          >
            <ScrollView
              ref={scrollRef}
              style={styles.flex}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.composerRow}>
                <View style={[styles.avatar, { backgroundColor: theme.secondary }]}>
                  {currentUser?.profileImage ? (
                    <Image source={{ uri: currentUser.profileImage }} style={styles.avatarImage} />
                  ) : (
                    <Text style={[styles.avatarText, { color: theme.primary }]}>
                      {currentUser?.username?.[0]?.toUpperCase() ?? '?'}
                    </Text>
                  )}
                </View>
                <View style={styles.composerContent}>
                  <Text style={[styles.username, { color: theme.text }]}>
                    {currentUser?.username ?? 'You'}
                  </Text>
                  <TextInput
                    style={[styles.input, { color: theme.text }]}
                    placeholder="Share an experience, thought, or memory..."
                    placeholderTextColor={theme.textSecondary}
                    value={postContent}
                    onChangeText={(text) => {
                      if (text.length <= maxChars) {
                        setPostContent(text);
                      }
                    }}
                    multiline
                    autoFocus
                    textAlignVertical="top"
                    scrollEnabled={false}
                  />
                </View>
              </View>

              {selectedImage && (
                <View style={[styles.imagePreviewContainer, { marginLeft: 56 }]}>
                  <Image source={{ uri: selectedImage }} style={styles.selectedImage} />
                  <TouchableOpacity
                    style={styles.removeImageButton}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setSelectedImage(null);
                    }}
                    activeOpacity={0.8}
                  >
                    <X color="#FFFFFF" size={16} />
                  </TouchableOpacity>
                </View>
              )}

              {charCount > 0 && (
                <View style={[styles.charCountRow, { marginLeft: 56 }]}>
                  <Text
                    style={[
                      styles.charCount,
                      {
                        color: charCount > maxChars * 0.9 ? theme.accent : theme.textSecondary,
                      },
                    ]}
                  >
                    {charCount}/{maxChars}
                  </Text>
                </View>
              )}
            </ScrollView>

            <View style={[styles.toolbar, { backgroundColor: theme.cardBg, borderTopColor: theme.border }]}>
              <View style={styles.toolbarActions}>
                <TouchableOpacity
                  onPress={takePhoto}
                  style={[styles.toolbarButton, { backgroundColor: theme.background }]}
                  activeOpacity={0.7}
                >
                  <Camera color={theme.primary} size={20} />
                  <Text style={[styles.toolbarLabel, { color: theme.textSecondary }]}>Camera</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={pickImage}
                  style={[styles.toolbarButton, { backgroundColor: theme.background }]}
                  activeOpacity={0.7}
                >
                  <ImagePlus color={theme.primary} size={20} />
                  <Text style={[styles.toolbarLabel, { color: theme.textSecondary }]}>Gallery</Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    </>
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
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600' as const,
    letterSpacing: -0.3,
  },
  postButton: {
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderRadius: 20,
  },
  postButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600' as const,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 40,
    flexGrow: 1,
  },
  composerRow: {
    flexDirection: 'row',
    gap: 12,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  avatarText: {
    fontSize: 17,
    fontWeight: '700' as const,
  },
  composerContent: {
    flex: 1,
  },
  username: {
    fontSize: 15,
    fontWeight: '600' as const,
    marginBottom: 6,
  },
  input: {
    fontSize: 16,
    lineHeight: 23,
    minHeight: 120,
    paddingTop: 0,
    paddingBottom: 8,
  },
  imagePreviewContainer: {
    marginTop: 12,
    borderRadius: 14,
    overflow: 'hidden',
  },
  selectedImage: {
    width: '100%',
    height: 200,
    borderRadius: 14,
  },
  removeImageButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  charCountRow: {
    marginTop: 12,
    alignItems: 'flex-end',
  },
  charCount: {
    fontSize: 12,
    fontWeight: '500' as const,
  },
  toolbar: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  toolbarActions: {
    flexDirection: 'row',
    gap: 10,
  },
  toolbarButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  toolbarLabel: {
    fontSize: 13,
    fontWeight: '500' as const,
  },
});
