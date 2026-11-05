import React, { useMemo, useState } from 'react';
import { View, StyleSheet, Text, TextInput, Alert, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { X, Camera, ImagePlus, Sparkles, Globe, Users, EyeOff, Check, type LucideIcon } from 'lucide-react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useApp } from '@/contexts/AppContext';
import Avatar from '@/components/Avatar';
import PressableScale from '@/components/motion/PressableScale';
import SegmentedControl from '@/components/SegmentedControl';
import { StatsCardFace, useTogetherCalories, type CardSnapshot, type StatsSide } from '@/components/StatsCard';
import { pastel } from '@/constants/colors';
import { elevation, radius, type } from '@/constants/design';
import { useCardTheme } from '@/lib/card-theme';
import { getShareStats } from '@/lib/share-stats';

const MAX_CHARS = 500;

/**
 * New Post: write something and optionally add a photo or your stats card.
 * Opened from the feed's + button, or from Your Card with ?attach=card to
 * post the card straight away.
 */
export default function CreatePostScreen() {
  const params = useLocalSearchParams<{ attach?: string; side?: string }>();
  const { theme, addPost, currentUser, myPins } = useApp();
  const [content, setContent] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [cardSide, setCardSide] = useState<StatsSide | null>(
    params.attach === 'card' ? (params.side === 'solo' ? 'solo' : 'together') : null,
  );
  const [cardTheme] = useCardTheme(currentUser?.id);

  const togetherPins = useMemo(() => myPins.filter((pin) => !pin.isSinglePlayer), [myPins]);
  const calories = useTogetherCalories(togetherPins);
  const snapshot: CardSnapshot | null = useMemo(() => {
    if (!cardSide) return null;
    const pins = cardSide === 'together' ? togetherPins : myPins.filter((pin) => pin.isSinglePlayer);
    return {
      side: cardSide,
      themeId: cardTheme.id,
      scopeLabel: 'All time',
      username: currentUser?.username ?? '',
      stats: getShareStats(pins),
      calories: cardSide === 'together' ? calories : null,
    };
  }, [cardSide, togetherPins, myPins, cardTheme.id, currentUser?.username, calories]);

  const audience = {
    public: { label: 'Everyone', Icon: Globe, tone: pastel.sky },
    friends: { label: 'Friends', Icon: Users, tone: pastel.mint },
    secret: { label: 'Only you', Icon: EyeOff, tone: pastel.lavender },
  }[currentUser?.privacyMode ?? 'public'];

  const pickImage = async (source: 'camera' | 'library') => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (source === 'camera') {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Camera access needed', 'Allow camera access in Settings to take a photo.');
        return;
      }
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [4, 5], quality: 0.8 };
    const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (!result.canceled) {
      setImage(result.assets[0].uri);
      setCardSide(null);
    }
  };

  const toggleCard = () => {
    Haptics.selectionAsync();
    if (cardSide) {
      setCardSide(null);
    } else {
      setCardSide('together');
      setImage(null);
    }
  };

  const canPost = content.trim().length > 0 || image !== null || snapshot !== null;

  const post = () => {
    if (!canPost) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    addPost(content.trim(), image, snapshot);
    router.back();
  };

  const remaining = MAX_CHARS - content.length;
  const options: { label: string; Icon: LucideIcon; tone: { bg: string; fg: string }; onPress: () => void; selected: boolean; testID: string }[] = [
    { label: 'Camera', Icon: Camera, tone: pastel.blush, onPress: () => pickImage('camera'), selected: false, testID: 'post-camera' },
    { label: 'Photo', Icon: ImagePlus, tone: pastel.sky, onPress: () => pickImage('library'), selected: image !== null, testID: 'post-photo' },
    { label: 'Stats Card', Icon: Sparkles, tone: pastel.lavender, onPress: toggleCard, selected: cardSide !== null, testID: 'post-card' },
  ];

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <PressableScale
            activeScale={0.9}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.back();
            }}
            style={[styles.close, { backgroundColor: theme.cardBg }]}
            accessibilityRole="button"
            accessibilityLabel="Cancel"
          >
            <X color={theme.text} size={20} strokeWidth={2.2} />
          </PressableScale>
          <Text style={[styles.title, { color: theme.text }]}>New Post</Text>
          <PressableScale
            activeScale={0.95}
            onPress={post}
            disabled={!canPost}
            style={[styles.postButton, { backgroundColor: canPost ? theme.primary : theme.surfaceMuted }, canPost && elevation.accent]}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canPost }}
            testID="post-submit"
          >
            <Text style={[styles.postButtonText, { color: canPost ? '#FFFFFF' : theme.textTertiary }]}>Post</Text>
          </PressableScale>
        </View>

        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={[styles.composer, { backgroundColor: theme.cardBg }]}>
              <View style={styles.author}>
                <Avatar uri={currentUser?.profileImage} name={currentUser?.username} size={44} />
                <View style={styles.authorText}>
                  <Text style={[styles.username, { color: theme.text }]} numberOfLines={1}>{currentUser?.username ?? 'You'}</Text>
                  <View style={[styles.audience, { backgroundColor: audience.tone.bg }]}>
                    <audience.Icon color={audience.tone.fg} size={11} strokeWidth={2.5} />
                    <Text style={[styles.audienceText, { color: audience.tone.fg }]}>{audience.label}</Text>
                  </View>
                </View>
              </View>
              <TextInput
                style={[styles.input, { color: theme.text }]}
                placeholder={snapshot ? 'Say something about your stats…' : 'What’s on your mind?'}
                placeholderTextColor={theme.textTertiary}
                value={content}
                onChangeText={(text) => setContent(text.slice(0, MAX_CHARS))}
                multiline
                autoFocus={params.attach !== 'card'}
                textAlignVertical="top"
                scrollEnabled={false}
                testID="post-input"
              />
              {remaining <= 100 && (
                <Text style={[styles.counter, { color: remaining <= 20 ? pastel.blush.fg : theme.textTertiary }]}>{remaining}</Text>
              )}
            </View>

            {image && (
              <View style={styles.attachment}>
                <Image source={{ uri: image }} style={styles.photo} contentFit="cover" />
                <RemoveButton onPress={() => setImage(null)} />
              </View>
            )}

            {snapshot && (
              <View style={styles.cardAttachment}>
                <SegmentedControl<StatsSide>
                  size="compact"
                  segments={[
                    { value: 'together', label: 'Together' },
                    { value: 'solo', label: 'Solo' },
                  ]}
                  value={snapshot.side}
                  onChange={(side) => {
                    Haptics.selectionAsync();
                    setCardSide(side);
                  }}
                />
                <View style={styles.attachment}>
                  <StatsCardFace snapshot={snapshot} />
                  <RemoveButton onPress={() => setCardSide(null)} />
                </View>
              </View>
            )}
          </ScrollView>

          <View style={[styles.toolbar, { backgroundColor: theme.background }]}>
            <Text style={[styles.toolbarTitle, { color: theme.textSecondary }]}>Add to your post</Text>
            <View style={styles.options}>
              {options.map((option) => (
                <PressableScale
                  key={option.label}
                  activeScale={0.95}
                  onPress={option.onPress}
                  style={[styles.option, { backgroundColor: theme.cardBg }, option.selected && { borderColor: option.tone.fg }]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: option.selected }}
                  testID={option.testID}
                >
                  <View style={[styles.optionIcon, { backgroundColor: option.tone.bg }]}>
                    {option.selected ? (
                      <Check color={option.tone.fg} size={18} strokeWidth={2.8} />
                    ) : (
                      <option.Icon color={option.tone.fg} size={18} strokeWidth={2.2} />
                    )}
                  </View>
                  <Text style={[styles.optionLabel, { color: theme.text }]}>{option.label}</Text>
                </PressableScale>
              ))}
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
}

function RemoveButton({ onPress }: { onPress: () => void }) {
  return (
    <TouchableOpacity
      style={styles.remove}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Remove attachment"
    >
      <X color="#FFFFFF" size={15} strokeWidth={2.6} />
    </TouchableOpacity>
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
    paddingTop: 8,
    paddingBottom: 12,
  },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    ...elevation.card,
  },
  title: {
    ...type.headline,
    fontSize: 17,
  },
  postButton: {
    minWidth: 72,
    height: 40,
    paddingHorizontal: 20,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  postButtonText: {
    ...type.headline,
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 14,
  },
  composer: {
    borderRadius: radius.xl,
    padding: 16,
    gap: 12,
    ...elevation.card,
  },
  author: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  authorText: {
    flex: 1,
    gap: 4,
    alignItems: 'flex-start',
  },
  username: {
    ...type.headline,
  },
  audience: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  audienceText: {
    ...type.caption,
    fontSize: 11,
  },
  input: {
    ...type.body,
    fontSize: 17,
    lineHeight: 24,
    minHeight: 120,
    paddingTop: 0,
  },
  counter: {
    ...type.caption,
    alignSelf: 'flex-end',
    fontVariant: ['tabular-nums'],
  },
  attachment: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    ...elevation.card,
  },
  photo: {
    width: '100%',
    aspectRatio: 4 / 5,
  },
  cardAttachment: {
    gap: 10,
  },
  remove: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(45, 27, 46, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolbar: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    gap: 10,
  },
  toolbarTitle: {
    ...type.overline,
  },
  options: {
    flexDirection: 'row',
    gap: 10,
  },
  option: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: 'transparent',
    ...elevation.card,
  },
  optionIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionLabel: {
    ...type.caption,
    fontSize: 13,
  },
});
