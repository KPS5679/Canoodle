import React, { useState } from 'react';
import { View, StyleSheet, Text, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useApp } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import BackHeader from '@/components/BackHeader';
import PressableScale from '@/components/motion/PressableScale';
import ProfileDetailsForm, { validateProfileForm, type ProfileFormValues } from '@/components/ProfileDetailsForm';
import { elevation } from '@/constants/design';
import { fetchProfileDetails, profileDetailsQueryKey, saveProfileDetails } from '@/lib/profile-details';
import type { ProfileDetails } from '@/types';

/** Settings > Profile Details: edit what onboarding collected. */
export default function ProfileDetailsScreen() {
  const { theme } = useApp();
  const { supabaseUser, refetchUser } = useAuth();
  const queryClient = useQueryClient();
  const detailsQuery = useQuery({
    queryKey: profileDetailsQueryKey(supabaseUser?.id),
    queryFn: () => fetchProfileDetails(supabaseUser!.id),
    enabled: !!supabaseUser,
  });

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top', 'bottom']}>
      <BackHeader theme={theme} onBack={() => router.back()} title="Profile Details" />
      {detailsQuery.isPending ? (
        <View style={styles.loading}>
          <ActivityIndicator color={theme.primary} />
        </View>
      ) : (
        <Editor
          initial={detailsQuery.data ?? null}
          onSave={async (details) => {
            await saveProfileDetails(supabaseUser!.id, details);
            queryClient.setQueryData(profileDetailsQueryKey(supabaseUser!.id), details);
            // The public relationship status is updated by a database trigger.
            void refetchUser();
          }}
        />
      )}
    </SafeAreaView>
  );
}

function Editor({ initial, onSave }: { initial: ProfileDetails | null; onSave: (details: ProfileDetails) => Promise<void> }) {
  const { theme } = useApp();
  const [values, setValues] = useState<ProfileFormValues>({
    birthDate: initial?.birthDate ?? null,
    country: initial?.country ?? null,
    gender: initial?.gender ?? null,
    relationshipStatus: initial?.relationshipStatus ?? null,
    showRelationshipStatus: initial?.showRelationshipStatus ?? true,
  });
  const [isSaving, setIsSaving] = useState(false);

  const save = async () => {
    const problem = validateProfileForm(values);
    if (problem) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Almost there', problem);
      return;
    }
    setIsSaving(true);
    try {
      await onSave({
        birthDate: values.birthDate!,
        country: values.country!,
        gender: values.gender,
        relationshipStatus: values.relationshipStatus,
        showRelationshipStatus: values.showRelationshipStatus,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (error) {
      console.error('Failed to save profile details:', error);
      const message = (error as { message?: string }).message ?? '';
      Alert.alert(
        "Couldn't save",
        message.startsWith('under_18') ? 'Canoodle is only for adults 18 and over.' : 'Please check your connection and try again.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentInner}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <ProfileDetailsForm values={values} onChange={setValues} />
      </ScrollView>
      <View style={styles.footer}>
        <PressableScale
          activeScale={0.97}
          style={[styles.saveButton, { backgroundColor: theme.primary }]}
          onPress={save}
          disabled={isSaving}
          testID="profile-details-save"
        >
          {isSaving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveButtonText}>Save</Text>}
        </PressableScale>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
  },
  contentInner: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  saveButton: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 56,
    borderRadius: 14,
    ...elevation.accent,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
});
