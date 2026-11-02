import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, View, StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { AppProvider, useApp } from "@/contexts/AppContext";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { pinkTheme } from "@/constants/colors";
import SecretDiaryGlow from "@/components/SecretDiaryGlow";
import { useOnboarding } from "@/lib/onboarding";
import { fetchProfileDetails, profileDetailsQueryKey } from "@/lib/profile-details";
import { takePendingInviteCode } from "@/lib/partner-invites";

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function RootLayoutNav() {
  const { isAuthenticated, isAuthReady, supabaseUser } = useAuth();
  const { currentUser } = useApp();
  const segments = useSegments();
  const router = useRouter();
  const onboardingStatus = useOnboarding((s) => s.status);
  const loadOnboarding = useOnboarding((s) => s.load);
  const currentUserId = supabaseUser?.id;
  const onboardingDone = currentUserId ? onboardingStatus[currentUserId] : undefined;

  useEffect(() => {
    if (currentUserId && onboardingDone === undefined) void loadOnboarding(currentUserId);
  }, [currentUserId, onboardingDone, loadOnboarding]);

  // Accounts from before the profile step existed get just that step. A
  // failed fetch (offline) counts as filled in rather than trapping anyone.
  const detailsQuery = useQuery({
    queryKey: profileDetailsQueryKey(currentUserId),
    queryFn: () => fetchProfileDetails(currentUserId!),
    enabled: !!currentUserId && isAuthenticated,
  });
  const needsProfile = detailsQuery.isSuccess && detailsQuery.data === null;
  const setupKnown = onboardingDone !== undefined && !detailsQuery.isPending;

  // Play the Secret Diary glow when the mode is switched on, not every time
  // the app opens with it already on (prevMode starts undefined until the
  // profile loads).
  const privacyMode = currentUser?.privacyMode;
  const [prevPrivacyMode, setPrevPrivacyMode] = useState(privacyMode);
  const [glowKey, setGlowKey] = useState(0);
  const [isGlowing, setIsGlowing] = useState(false);
  if (privacyMode !== prevPrivacyMode) {
    setPrevPrivacyMode(privacyMode);
    if (privacyMode === 'secret' && prevPrivacyMode !== undefined) {
      setGlowKey((key) => key + 1);
      setIsGlowing(true);
    } else if (privacyMode !== 'secret') {
      setIsGlowing(false);
    }
  }
  const endGlow = useCallback(() => setIsGlowing(false), []);

  useEffect(() => {
    if (!isAuthReady) return;

    const inAuthGroup = segments[0] === 'login';
    // Password reset must be reachable signed out, and verifyOtp() signs the
    // user in partway through - so don't bounce it to the tabs either way;
    // it navigates home itself once the new password is saved.
    const onPasswordReset = segments[0] === 'forgot-password';
    const inOnboarding = (segments[0] as string) === 'onboarding';

    if (!isAuthenticated && !inAuthGroup && !onPasswordReset) {
      console.log('Not authenticated, redirecting to login');
      router.replace('/login');
    } else if (isAuthenticated && (onboardingDone === false || needsProfile) && !inOnboarding && !onPasswordReset) {
      // First time this account has opened the app on this phone, or it
      // hasn't filled in its profile details yet.
      router.replace('/onboarding' as never);
    } else if (isAuthenticated && inAuthGroup && setupKnown) {
      console.log('Authenticated, redirecting to home');
      router.replace('/');
    }
  }, [isAuthenticated, isAuthReady, segments, onboardingDone, needsProfile, setupKnown]);

  // An invite link opened before sign-in (see app/+native-intent.tsx) is
  // used once the account is fully set up.
  const checkedPendingInvite = useRef(false);
  const setupDone = isAuthenticated && onboardingDone === true && detailsQuery.isSuccess && !needsProfile;
  useEffect(() => {
    if (!setupDone || checkedPendingInvite.current) return;
    checkedPendingInvite.current = true;
    if ((segments[0] as string) === 'invite') return;
    void takePendingInviteCode().then((code) => {
      if (code) router.push(`/invite?code=${code}` as never);
    });
  }, [setupDone, segments, router]);

  if (!isAuthReady) {
    return (
      <View style={loadingStyles.container}>
        <ActivityIndicator size="large" color={pinkTheme.primary} />
      </View>
    );
  }

  return (
    <>
      <Stack screenOptions={{ headerBackTitle: "Back", gestureEnabled: true }}>
        <Stack.Screen name="login" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="forgot-password" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="add-pin" options={{ headerShown: false, presentation: "transparentModal", animation: "fade" }} />
        <Stack.Screen name="create-post" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="friends" options={{ headerShown: false }} />
        <Stack.Screen name="user/[userId]" options={{ headerShown: false }} />
        <Stack.Screen name="settings" options={{ headerShown: false }} />
        <Stack.Screen name="profile-details" options={{ headerShown: false }} />
        <Stack.Screen name="invite" options={{ headerShown: false }} />
        <Stack.Screen name="share-stats" options={{ headerShown: false }} />
        <Stack.Screen name="history" options={{ headerShown: false }} />
        <Stack.Screen name="tag-partner" options={{ headerShown: false }} />
        <Stack.Screen name="messages" options={{ headerShown: false }} />
        <Stack.Screen name="user-map/[userId]" options={{ headerShown: false }} />
        <Stack.Screen name="post/[postId]" options={{ headerShown: false }} />
      </Stack>
      {isGlowing && <SecretDiaryGlow key={glowKey} onDone={endGlow} />}
    </>
  );
}

const loadingStyles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: pinkTheme.background,
  },
});

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AppProvider>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <RootLayoutNav />
          </GestureHandlerRootView>
        </AppProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
