import createContextHook from '@nkzw/create-context-hook';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useMemo, useCallback, useEffect } from 'react';
import type { BlockedUser, User } from '@/types';
import { pinkTheme } from '@/constants/colors';
import { useNotifications } from '@/hooks/useNotifications';
import { uploadImageIfLocal, deleteUploadedImage } from '@/lib/supabase-storage';
import { supabase } from '@/lib/supabase';
import { isNetworkError } from '@/lib/network';
import { alertIfRateLimited } from '@/lib/errors';
import { useAuth } from '@/contexts/AuthContext';
import { blockUser as blockUserDb, unblockUser as unblockUserDb, reportUser as reportUserDb, fetchBlockedUsers } from '@/lib/supabase-users';
import { reportContent as reportContentDb } from '@/lib/supabase-data';
import {
  isAppleHealthEnabled,
  setAppleHealthEnabled as storeAppleHealthEnabled,
  saveSexualActivityForPin,
  deleteSexualActivityForPin,
} from '@/lib/apple-health';
import type { Pin, Friend, Post, FriendRequest, ShagAuthenticationRequest, Message, Conversation, Comment, PinScope, GroupConversation, GroupParticipant } from '@/types';

/* Stable empty arrays so that `query.data ?? EMPTY` returns the same
 * reference across renders while data is loading.  Without this, each
 * render creates a new [] which triggers infinite re-render loops in
 * effects / memos that depend on these values. */
const EMPTY_PINS: Pin[] = [];
const EMPTY_FRIENDS: Friend[] = [];
const EMPTY_REQUESTS: FriendRequest[] = [];
const EMPTY_SHAG_AUTH_REQUESTS: ShagAuthenticationRequest[] = [];
const EMPTY_MESSAGES: Message[] = [];
const EMPTY_GROUP_CONVERSATIONS: GroupConversation[] = [];
const EMPTY_SENT_REQUEST_IDS: string[] = [];
const EMPTY_SENT_SHAG_AUTH_PIN_IDS: string[] = [];
const EMPTY_BLOCKED_USERS: BlockedUser[] = [];

import {
  fetchPinsForUser,
  fetchPinsForUsers,
  fetchAllPins,
  createPin as createPinDb,
  newPinId,
  deleteOwnPin,
  fetchAllPosts,
  createPost as createPostDb,
  togglePostLike as togglePostLikeDb,
  addPostComment as addPostCommentDb,
  fetchFriends,
  removeFriendship as removeFriendshipDb,
  sendFriendRequestDb,
  fetchPendingRequests,
  fetchSentPendingRequestUserIds,
  acceptFriendRequestDb,
  rejectFriendRequestDb,
  hasPendingRequest,
  createShagAuthentication as createShagAuthenticationDb,
  fetchPendingShagAuthentications,
  fetchSentPendingShagAuthenticationPinIds,
  acceptShagAuthenticationDb,
  rejectShagAuthenticationDb,
  fetchConversation,
  sendMessageDb,
  markMessagesAsReadDb,
  fetchAllMessagesForUser,
  buildConversations,
  fetchGroupConversationsForUser,
  createGroupConversation,
} from '@/lib/supabase-data';

export const [AppProvider, useApp] = createContextHook(() => {
  const { user: authUser, updateProfile: updateAuthProfile, isAuthenticated, refetchUser } = useAuth();
  const queryClient = useQueryClient();

  // The app has a single visual theme now - there's no more app-wide
  // Single Player mode that used to fork this into a separate blue theme.
  // Single-player entries are just a per-pin badge (see the map/rankings
  // screens); switching Secret Diary mode on plays a brief <SecretDiaryGlow />
  // rather than a theme swap.
  const theme = pinkTheme;

  const {
    expoPushToken,
    sendMessageNotification,
    sendFriendRequestNotification,
    sendFriendAcceptedNotification,
    sendPostLikeNotification,
    sendPostCommentNotification,
    sendShagTagNotification,
    sendShagTagAcceptedNotification,
  } = useNotifications();

  const currentUserId = authUser?.id ?? '';
  const [pinScope, setPinScope] = useState<PinScope>('mine');

  // Apple Health sync (see lib/apple-health.ts). Always false off iOS or in
  // Expo Go, where the native module isn't available.
  const [appleHealthEnabled, setAppleHealthEnabledState] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void isAppleHealthEnabled(currentUserId).then((enabled) => {
      if (!cancelled) setAppleHealthEnabledState(enabled);
    });
    return () => { cancelled = true; };
  }, [currentUserId]);

  const setAppleHealthEnabled = useCallback(async (enabled: boolean) => {
    await storeAppleHealthEnabled(currentUserId, enabled);
    setAppleHealthEnabledState(enabled);
  }, [currentUserId]);

  /* ────────────────────────────  QUERIES  ───────────────────────────── */

  const pinsQuery = useQuery({
    queryKey: ['pins', currentUserId],
    queryFn: () => fetchPinsForUser(currentUserId),
    enabled: !!currentUserId,
    staleTime: 30_000,
  });

  const friendsQuery = useQuery({
    queryKey: ['friends', currentUserId],
    queryFn: () => fetchFriends(currentUserId),
    enabled: !!currentUserId,
    staleTime: 30_000,
  });

  const friends = friendsQuery.data ?? EMPTY_FRIENDS;
  const friendIdList = useMemo(() => friends.map(f => f.id), [friends]);

  const friendsPinsQuery = useQuery({
    queryKey: ['pins', 'friends', currentUserId, friendIdList],
    queryFn: () => fetchPinsForUsers(friendIdList),
    enabled: pinScope === 'friends' && friendIdList.length > 0,
    staleTime: 30_000,
  });

  const globalPinsQuery = useQuery({
    queryKey: ['pins', 'global'],
    queryFn: () => fetchAllPins(),
    enabled: pinScope === 'global',
    staleTime: 30_000,
  });

  const groupConversationsQuery = useQuery({
    queryKey: ['groupConversations', currentUserId],
    queryFn: () => fetchGroupConversationsForUser(currentUserId),
    enabled: !!currentUserId,
    staleTime: 10_000,
  });

  const postsQuery = useQuery({
    queryKey: ['posts'],
    queryFn: () => fetchAllPosts(),
    enabled: !!currentUserId,
    staleTime: 15_000,
  });

  const friendRequestsQuery = useQuery({
    queryKey: ['friendRequests', currentUserId],
    queryFn: () => fetchPendingRequests(currentUserId),
    enabled: !!currentUserId,
    staleTime: 15_000,
  });

  const sentFriendRequestsQuery = useQuery({
    queryKey: ['sentFriendRequests', currentUserId],
    queryFn: () => fetchSentPendingRequestUserIds(currentUserId),
    enabled: !!currentUserId,
    staleTime: 15_000,
  });

  const shagAuthenticationsQuery = useQuery({
    queryKey: ['shagAuthentications', currentUserId],
    queryFn: () => fetchPendingShagAuthentications(currentUserId),
    enabled: !!currentUserId,
    staleTime: 15_000,
  });

  const sentShagAuthenticationPinIdsQuery = useQuery({
    queryKey: ['sentShagAuthenticationPinIds', currentUserId],
    queryFn: () => fetchSentPendingShagAuthenticationPinIds(currentUserId),
    enabled: !!currentUserId,
    staleTime: 15_000,
  });

  const messagesQuery = useQuery({
    queryKey: ['messages', currentUserId],
    queryFn: () => fetchAllMessagesForUser(currentUserId),
    enabled: !!currentUserId,
    staleTime: 10_000,
  });

  const blockedUsersQuery = useQuery({
    queryKey: ['blockedUsers', currentUserId],
    queryFn: () => fetchBlockedUsers(),
    enabled: !!currentUserId,
    staleTime: 30_000,
  });

  /* ────────────────────────  DERIVED STATE  ─────────────────────────── */

  const myPins = pinsQuery.data ?? EMPTY_PINS;
  const friendRequests = friendRequestsQuery.data ?? EMPTY_REQUESTS;
  const messages = messagesQuery.data ?? EMPTY_MESSAGES;
  const blockedUsers = blockedUsersQuery.data ?? EMPTY_BLOCKED_USERS;
  const groupConversations = groupConversationsQuery.data ?? EMPTY_GROUP_CONVERSATIONS;
  const sentFriendRequestIds = useMemo(
    () => new Set(sentFriendRequestsQuery.data ?? EMPTY_SENT_REQUEST_IDS),
    [sentFriendRequestsQuery.data],
  );
  const pendingShagAuthentications = shagAuthenticationsQuery.data ?? EMPTY_SHAG_AUTH_REQUESTS;
  const sentShagAuthenticationPinIds = useMemo(
    () => new Set(sentShagAuthenticationPinIdsQuery.data ?? EMPTY_SENT_SHAG_AUTH_PIN_IDS),
    [sentShagAuthenticationPinIdsQuery.data],
  );

  const pins = useMemo(() => {
    if (pinScope === 'friends') return friendsPinsQuery.data ?? EMPTY_PINS;
    if (pinScope === 'global') return globalPinsQuery.data ?? EMPTY_PINS;
    return myPins;
  }, [pinScope, myPins, friendsPinsQuery.data, globalPinsQuery.data]);

  const cyclePinScope = useCallback(() => {
    setPinScope(prev => (prev === 'mine' ? 'friends' : prev === 'friends' ? 'global' : 'mine'));
  }, []);

  const friendIds = useMemo(() => new Set(friends.map(f => f.id)), [friends]);
  const posts = useMemo(() => {
    return (postsQuery.data ?? EMPTY_PINS as unknown as Post[]).filter(post => {
      if (post.userId === currentUserId) return true;
      return true;
    });
  }, [postsQuery.data, currentUserId]);

  /* ────────────────────────────  MUTATIONS  ─────────────────────────── */

  /* PINS */

  const addPinMutation = useMutation({
    // A dropped connection shouldn't lose the pin. Retrying is safe because
    // the pin id is fixed per addPin() call (see createPin's `id`).
    retry: (failureCount, err) => failureCount < 2 && isNetworkError(err),
    retryDelay: 1000,
    mutationFn: async ({ pinId, ...pin }: Omit<Pin, 'id' | 'timestamp' | 'image' | 'userId' | 'isAuthenticated' | 'authenticatedBy' | 'authenticatedAt' | 'authenticatedByUsername'> & { image?: string | null; pinId: string }) => {
      if (!authUser) throw new Error('No authenticated user');

      // Images come back from the picker as a local file:// URI, which only
      // resolves on the device that took the photo. Upload it to Supabase
      // Storage first so every user/device can load it from a real URL.
      const uploadedImage = await uploadImageIfLocal(pin.image, 'pins', authUser.id);
      const pinToSave = { ...pin, image: uploadedImage };

      const createdPin = await createPinDb(authUser.id, pinToSave, pinId);

      // Auto-generate a social feed post from the pin data - but only for
      // Public-mode users. The social feed is universally visible, so a
      // Friends-mode or Secret Diary pin (location, position, rating,
      // description) must never leak onto it just because a pin was dropped.
      if (authUser.privacyMode === 'public') {
        const positionLabels: { [key: string]: string } = {
          'missionary': 'Missionary',
          'doggy': 'Doggy',
          'cowgirl': 'Cowgirl',
          '69': '69',
          'seedbump': 'Seedbump',
          'position1': 'Male',
          'position2': 'Female',
          'other': 'Other',
        };
        const positionLabel = positionLabels[pin.position?.toLowerCase()] || pin.position || 'Other';
        const starEmojis = '⭐'.repeat(pin.rating);
        const modeLabel = pin.isSinglePlayer ? ' 🎮' : '';
        const postContent = `📍 ${pin.locationName}\n${positionLabel} - ${starEmojis}${modeLabel}\n${pin.description}`;

        try {
          await createPostDb(authUser.id, authUser.username, authUser.profileImage, postContent, uploadedImage, createdPin.id);
        } catch (postErr) {
          console.error('Failed to auto-create post from pin:', postErr);
        }
      }

      return createdPin;
    },
    onSuccess: () => {
      // Prefix-match invalidation: clears the "mine" query plus the
      // friends/global scoped pin queries, so a freshly dropped pin shows up
      // right away no matter which map filter is currently active.
      queryClient.invalidateQueries({ queryKey: ['pins'] });
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
    onError: (err) => console.error('Failed to create pin:', err),
  });

  // Returns the created Pin (via mutateAsync rather than fire-and-forget
  // mutate) so callers - specifically add-pin.tsx's optional "tag a
  // partner to authenticate this" step - can send a shag-authentication
  // request against the real new pin id once it exists.
  const addPin = useCallback(async (pin: Omit<Pin, 'id' | 'timestamp' | 'image' | 'userId' | 'isAuthenticated' | 'authenticatedBy' | 'authenticatedAt' | 'authenticatedByUsername'> & { image?: string | null }): Promise<Pin> => {
    const createdPin = await addPinMutation.mutateAsync({ ...pin, pinId: newPinId() });

    // Best-effort: a Health failure must never look like the pin failed.
    if (appleHealthEnabled) {
      saveSexualActivityForPin(createdPin).catch((err) => console.warn('Failed to save pin to Apple Health:', err));
    }

    // Only count the pin in the profile totals once it has actually been
    // saved - updating them first left the counts too high whenever the
    // insert failed.
    if (authUser) {
      const updates: Partial<User> = {};
      if (pin.isSinglePlayer) {
        updates.singlePlayerCount = (authUser.singlePlayerCount || 0) + 1;
      } else {
        updates.shagsCount = (authUser.shagsCount || 0) + 1;
      }
      const ratingKey = ['one', 'two', 'three', 'four', 'five'][pin.rating - 1] as keyof User['starRatings'];
      const newStarRatings = { ...authUser.starRatings };
      newStarRatings[ratingKey] = (newStarRatings[ratingKey] || 0) + 1;
      updates.starRatings = newStarRatings;
      updateAuthProfile(updates);
    }

    return createdPin;
  }, [addPinMutation, authUser, updateAuthProfile, appleHealthEnabled]);

  const deletePinMutation = useMutation({
    mutationFn: async (pin: Pin) => {
      await deleteOwnPin(pin.id);
      // Removed from Health even if sync has since been turned off - the
      // sample was still written by us. No-op if it was never saved.
      deleteSexualActivityForPin(pin.id).catch((err) => console.warn('Failed to remove pin from Apple Health:', err));
      // Best-effort photo cleanup. A Public user's auto-created feed post
      // reuses the pin's uploaded photo, so keep it while a post uses it.
      if (pin.image) {
        try {
          const { data: postsUsingImage } = await supabase.from('posts').select('id').eq('image', pin.image).limit(1);
          if (!postsUsingImage || postsUsingImage.length === 0) {
            await deleteUploadedImage(pin.image);
          }
        } catch (imageErr) {
          console.error('Failed to delete pin photo:', imageErr);
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pins'] });
      // The pin's auto-created feed post was deleted with it (posts.pin_id
      // cascades), so refresh the feed and Experience History too.
      queryClient.invalidateQueries({ queryKey: ['posts'] });
      queryClient.invalidateQueries({ queryKey: ['sentShagAuthenticationPinIds', currentUserId] });
      // delete_own_pin() updated the profile counters server-side.
      void refetchUser();
    },
    onError: (err) => console.error('Failed to delete pin:', err),
  });

  // Returns a Promise so callers can close the pin card / show an error.
  const deletePin = useCallback(async (pin: Pin) => {
    await deletePinMutation.mutateAsync(pin);
  }, [deletePinMutation]);

  /* POSTS */

  const addPostMutation = useMutation({
    mutationFn: async ({ content, image, card }: { content: string; image: string | null; card: object | null }) => {
      if (!authUser) throw new Error('No authenticated user');
      const uploadedImage = await uploadImageIfLocal(image, 'posts', authUser.id);
      return createPostDb(authUser.id, authUser.username, authUser.profileImage, content, uploadedImage, null, card);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
    onError: (err) => {
      console.error('Failed to create post:', err);
      alertIfRateLimited(err);
    },
  });

  /** `card` is a stats card snapshot for a card post (components/StatsCard.tsx). */
  const addPost = useCallback((content: string, image: string | null, card: object | null = null) => {
    addPostMutation.mutate({ content, image, card });
  }, [addPostMutation]);

  const likePostMutation = useMutation({
    mutationFn: async ({ postId, userId }: { postId: string; userId: string }) => {
      return togglePostLikeDb(postId, userId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
    onError: (err) => {
      console.error('Failed to toggle like:', err);
      alertIfRateLimited(err);
    },
  });

  const likePost = useCallback((postId: string) => {
    if (!authUser) return;
    const post = posts.find(p => p.id === postId);
    const hasLiked = post ? (post.likedBy || []).includes(authUser.id) : false;
    if (!hasLiked && post && post.userId !== authUser.id) {
      sendPostLikeNotification(authUser.username, postId);
    }
    likePostMutation.mutate({ postId, userId: authUser.id });
  }, [authUser, posts, likePostMutation, sendPostLikeNotification]);

  const addCommentMutation = useMutation({
    mutationFn: async ({ postId, comment }: { postId: string; comment: Comment }) => {
      return addPostCommentDb(postId, comment);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
    onError: (err) => {
      console.error('Failed to add comment:', err);
      alertIfRateLimited(err);
    },
  });

  const addComment = useCallback((postId: string, content: string) => {
    if (!authUser) return;
    const newComment: Comment = {
      id: `comment-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      userId: authUser.id,
      username: authUser.username,
      profileImage: authUser.profileImage,
      content,
      timestamp: Date.now(),
    };
    const post = posts.find(p => p.id === postId);
    if (post && post.userId !== authUser.id) {
      sendPostCommentNotification(authUser.username, postId);
    }
    addCommentMutation.mutate({ postId, comment: newComment });
  }, [authUser, posts, addCommentMutation, sendPostCommentNotification]);

  /* PROFILE */

  const updateProfile = useCallback((updates: Partial<User>) => {
    if (!authUser) return;
    updateAuthProfile(updates);
  }, [authUser, updateAuthProfile]);

  /* FRIENDS */

  const sendFriendRequestMutation = useMutation({
    mutationFn: async ({ toUserId, toUsername }: { toUserId: string; toUsername: string }) => {
      if (!authUser) throw new Error('No authenticated user');
      const alreadyPending = await hasPendingRequest(authUser.id, toUserId);
      if (alreadyPending) {
        console.log('Friend request already pending');
        return null;
      }
      return sendFriendRequestDb(authUser.id, authUser.username, authUser.profileImage, toUserId);
    },
    // Mark the button as "sent" the instant the tap happens, rather than
    // waiting on the round-trip — this is what stops a user from mashing
    // "Add Friend" and firing off several requests before the first one
    // even lands.
    onMutate: async ({ toUserId }) => {
      queryClient.setQueryData<string[]>(
        ['sentFriendRequests', currentUserId],
        (prev) => (prev ?? []).includes(toUserId) ? prev ?? [] : [...(prev ?? []), toUserId],
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friendRequests', currentUserId] });
      queryClient.invalidateQueries({ queryKey: ['sentFriendRequests', currentUserId] });
    },
    onError: (err) => {
      console.error('Failed to send friend request:', err);
      alertIfRateLimited(err);
    },
  });

  const sendFriendRequest = useCallback((toUserId: string, _toUsername: string) => {
    if (!authUser) return;
    if (sentFriendRequestIds.has(toUserId)) return;
    sendFriendRequestNotification(authUser.username);
    sendFriendRequestMutation.mutate({ toUserId, toUsername: _toUsername });
  }, [authUser, sendFriendRequestMutation, sendFriendRequestNotification, sentFriendRequestIds]);

  const acceptFriendRequestMutation = useMutation({
    mutationFn: async ({ requestId }: { requestId: string }) => {
      if (!authUser) throw new Error('No authenticated user');
      await acceptFriendRequestDb(requestId, authUser.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friends', currentUserId] });
      queryClient.invalidateQueries({ queryKey: ['friendRequests', currentUserId] });
    },
    onError: (err) => console.error('Failed to accept friend request:', err),
  });

  const acceptFriendRequest = useCallback((requestId: string) => {
    if (!authUser) return;
    sendFriendAcceptedNotification(authUser.username);
    acceptFriendRequestMutation.mutate({ requestId });
  }, [authUser, acceptFriendRequestMutation, sendFriendAcceptedNotification]);

  const rejectFriendRequestMutation = useMutation({
    mutationFn: async ({ requestId }: { requestId: string }) => {
      await rejectFriendRequestDb(requestId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friendRequests', currentUserId] });
    },
    onError: (err) => console.error('Failed to reject friend request:', err),
  });

  const rejectFriendRequest = useCallback((requestId: string) => {
    rejectFriendRequestMutation.mutate({ requestId });
  }, [rejectFriendRequestMutation]);

  /* SHAG AUTHENTICATIONS */

  const createShagAuthenticationMutation = useMutation({
    mutationFn: async ({ pinId, toUserId, pinLocationName, pinDescription }: { pinId: string; toUserId: string; pinLocationName: string; pinDescription: string }) => {
      if (!authUser) throw new Error('No authenticated user');
      return createShagAuthenticationDb(pinId, authUser.id, authUser.username, authUser.profileImage, toUserId, pinLocationName, pinDescription);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sentShagAuthenticationPinIds', currentUserId] });
    },
    onError: (err) => console.error('Failed to create shag authentication:', err),
  });

  // Returns a Promise so add-pin.tsx can send this right after a pin is
  // created without blocking pin creation itself on the tag succeeding -
  // the caller awaits it separately and only surfaces a tag-specific error.
  const createShagAuthentication = useCallback((pinId: string, toUserId: string, toUsername: string, pinLocationName: string, pinDescription: string): Promise<ShagAuthenticationRequest> => {
    if (authUser) {
      sendShagTagNotification(authUser.username);
    }
    void toUsername; // kept in the signature for call-site symmetry with sendFriendRequest; not needed locally
    return createShagAuthenticationMutation.mutateAsync({ pinId, toUserId, pinLocationName, pinDescription });
  }, [authUser, createShagAuthenticationMutation, sendShagTagNotification]);

  const acceptShagAuthenticationMutation = useMutation({
    mutationFn: async ({ requestId }: { requestId: string }) => {
      await acceptShagAuthenticationDb(requestId);
    },
    onSuccess: () => {
      // The pin's is_authenticated flag changed and the pin owner's
      // authenticated_shags_count changed - both live outside this query's
      // own cache key, so invalidate broadly rather than trying to patch
      // every cache that might show either value.
      queryClient.invalidateQueries({ queryKey: ['shagAuthentications', currentUserId] });
      queryClient.invalidateQueries({ queryKey: ['pins'] });
    },
    onError: (err) => console.error('Failed to accept shag authentication:', err),
  });

  const acceptShagAuthentication = useCallback((requestId: string, fromUsername: string) => {
    sendShagTagAcceptedNotification(fromUsername);
    acceptShagAuthenticationMutation.mutate({ requestId });
  }, [acceptShagAuthenticationMutation, sendShagTagAcceptedNotification]);

  const rejectShagAuthenticationMutation = useMutation({
    mutationFn: async ({ requestId }: { requestId: string }) => {
      await rejectShagAuthenticationDb(requestId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shagAuthentications', currentUserId] });
    },
    onError: (err) => console.error('Failed to reject shag authentication:', err),
  });

  const rejectShagAuthentication = useCallback((requestId: string) => {
    rejectShagAuthenticationMutation.mutate({ requestId });
  }, [rejectShagAuthenticationMutation]);

  const removeFriendMutation = useMutation({
    mutationFn: async ({ friendId }: { friendId: string }) => {
      if (!authUser) throw new Error('No authenticated user');
      await removeFriendshipDb(authUser.id, friendId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friends', currentUserId] });
    },
    onError: (err) => console.error('Failed to remove friend:', err),
  });

  const removeFriend = useCallback((friendId: string) => {
    removeFriendMutation.mutate({ friendId });
  }, [removeFriendMutation]);

  /* BLOCK / REPORT */

  const blockUserMutation = useMutation({
    mutationFn: async ({ userId }: { userId: string }) => {
      await blockUserDb(userId);
    },
    onSuccess: () => {
      // Blocking removes any friendship/pending requests server-side too,
      // so those lists need to be refreshed alongside the blocklist itself.
      queryClient.invalidateQueries({ queryKey: ['blockedUsers', currentUserId] });
      queryClient.invalidateQueries({ queryKey: ['friends', currentUserId] });
      queryClient.invalidateQueries({ queryKey: ['friendRequests', currentUserId] });
      queryClient.invalidateQueries({ queryKey: ['sentFriendRequests', currentUserId] });
      // block_user() also cancels any pending shag_authentications between
      // the two people (see supabase-migration-4-authenticated-shags.sql).
      queryClient.invalidateQueries({ queryKey: ['shagAuthentications', currentUserId] });
      queryClient.invalidateQueries({ queryKey: ['sentShagAuthenticationPinIds', currentUserId] });
    },
    onError: (err) => console.error('Failed to block user:', err),
  });

  const blockUser = useCallback((userId: string) => {
    blockUserMutation.mutate({ userId });
  }, [blockUserMutation]);

  const unblockUserMutation = useMutation({
    mutationFn: async ({ userId }: { userId: string }) => {
      await unblockUserDb(userId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blockedUsers', currentUserId] });
    },
    onError: (err) => console.error('Failed to unblock user:', err),
  });

  const unblockUser = useCallback((userId: string) => {
    unblockUserMutation.mutate({ userId });
  }, [unblockUserMutation]);

  const reportUserMutation = useMutation({
    mutationFn: async ({ userId, reason, details }: { userId: string; reason: string; details?: string }) => {
      await reportUserDb(userId, reason, details ?? '');
    },
    onError: (err) => {
      console.error('Failed to report user:', err);
      alertIfRateLimited(err);
    },
  });

  const reportUser = useCallback((userId: string, reason: string, details?: string) => {
    reportUserMutation.mutate({ userId, reason, details });
  }, [reportUserMutation]);

  const reportContentMutation = useMutation({
    mutationFn: async ({ contentType, contentId, reason, details }: { contentType: 'pin' | 'post'; contentId: string; reason: string; details?: string }) => {
      await reportContentDb(contentType, contentId, reason, details ?? '');
    },
    onSuccess: (_data, { contentType }) => {
      // The reported pin/post is now hidden server-side - refresh so it
      // disappears from whatever list the reporter is looking at.
      queryClient.invalidateQueries({ queryKey: [contentType === 'pin' ? 'pins' : 'posts'] });
    },
    onError: (err) => console.error('Failed to report content:', err),
  });

  // Returns a promise (unlike reportUser) so callers only confirm the report
  // and hide the content locally once the server has actually accepted it.
  const reportContent = useCallback(async (contentType: 'pin' | 'post', contentId: string, reason: string, details?: string) => {
    await reportContentMutation.mutateAsync({ contentType, contentId, reason, details });
  }, [reportContentMutation]);

  /* MESSAGES */

  const sendMessageMutation = useMutation({
    mutationFn: async ({ toUserId, content }: { toUserId: string; content: string }) => {
      if (!authUser) throw new Error('No authenticated user');
      return sendMessageDb(authUser.id, toUserId, content);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages', currentUserId] });
    },
    onError: (err) => {
      console.error('Failed to send message:', err);
      alertIfRateLimited(err);
    },
  });

  const sendMessage = useCallback((toUserId: string, content: string) => {
    if (!authUser) return;
    sendMessageNotification(authUser.username, toUserId);
    sendMessageMutation.mutate({ toUserId, content });
  }, [authUser, sendMessageMutation, sendMessageNotification]);

  const markMessagesAsReadMutation = useMutation({
    mutationFn: async ({ conversationUserId }: { conversationUserId: string }) => {
      if (!authUser) throw new Error('No authenticated user');
      await markMessagesAsReadDb(authUser.id, conversationUserId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages', currentUserId] });
    },
    onError: (err) => console.error('Failed to mark messages as read:', err),
  });

  const markMessagesAsRead = useCallback((conversationUserId: string) => {
    markMessagesAsReadMutation.mutate({ conversationUserId });
  }, [markMessagesAsReadMutation.mutate]);

  /* GROUP CHATS */

  const createGroupChatMutation = useMutation({
    mutationFn: async (friendIds: string[]) => {
      if (!authUser) throw new Error('No authenticated user');
      const others: GroupParticipant[] = friendIds
        .map(id => friends.find(f => f.id === id))
        .filter((f): f is Friend => !!f)
        .map(f => ({ id: f.id, username: f.username, profileImage: f.profileImage }));
      const participants: GroupParticipant[] = [
        { id: authUser.id, username: authUser.username, profileImage: authUser.profileImage },
        ...others,
      ];
      return createGroupConversation(authUser.id, participants);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groupConversations', currentUserId] });
    },
    onError: (err) => {
      console.error('Failed to create group chat:', err);
      alertIfRateLimited(err);
    },
  });

  const createGroupChat = useCallback((friendIds: string[]): Promise<string> => {
    return createGroupChatMutation.mutateAsync(friendIds);
  }, [createGroupChatMutation.mutateAsync]);

  /* ────────────────────────────  HELPERS  ───────────────────────────── */

  const getConversations = useCallback((): Conversation[] => {
    if (!authUser) return [];
    return buildConversations(messages, friends, authUser.id);
  }, [authUser, messages, friends]);

  const getMessagesWithUser = useCallback((userId: string): Message[] => {
    if (!authUser) return [];
    return messages
      .filter(msg =>
        (msg.fromUserId === authUser.id && msg.toUserId === userId) ||
        (msg.fromUserId === userId && msg.toUserId === authUser.id)
      )
      .sort((a, b) => a.timestamp - b.timestamp);
  }, [authUser, messages]);

  const getUserById = useCallback((userId: string): User | null => {
    if (authUser?.id === userId) return authUser;
    return null;
  }, [authUser]);

  const isFriend = useCallback((userId: string): boolean => {
    return friendIds.has(userId);
  }, [friendIds]);

  return useMemo(() => ({
    theme,
    currentUser: authUser,
    isAuthenticated,
    pins,
    // Always just the current user's pins, whatever the map filter is set
    // to - for the profile screen's own stats and history.
    myPins,
    pinScope,
    cyclePinScope,
    friends,
    posts,
    friendRequests,
    sentFriendRequestIds,
    pendingShagAuthentications,
    sentShagAuthenticationPinIds,
    messages,
    groupConversations,
    expoPushToken,
    addPin,
    deletePin,
    appleHealthEnabled,
    setAppleHealthEnabled,
    addPost,
    likePost,
    addComment,
    updateProfile,
    sendFriendRequest,
    acceptFriendRequest,
    rejectFriendRequest,
    createShagAuthentication,
    acceptShagAuthentication,
    rejectShagAuthentication,
    removeFriend,
    blockedUsers,
    blockUser,
    unblockUser,
    reportUser,
    reportContent,
    sendMessage,
    markMessagesAsRead,
    createGroupChat,
    getConversations,
    getMessagesWithUser,
    getUserById,
    isFriend,
    isLoading: pinsQuery.isLoading || friendsQuery.isLoading,
    isFetchingPosts: postsQuery.isFetching,
    refetchPosts: postsQuery.refetch,
    isFetchingMessages: messagesQuery.isFetching,
    refetchMessages: messagesQuery.refetch,
    isFetchingGroupConversations: groupConversationsQuery.isFetching,
    refetchGroupConversations: groupConversationsQuery.refetch,
    refetchPins: pinsQuery.refetch,
  }), [
    theme,
    authUser,
    isAuthenticated,
    pins,
    myPins,
    pinScope,
    cyclePinScope,
    friends,
    posts,
    friendRequests,
    sentFriendRequestIds,
    pendingShagAuthentications,
    sentShagAuthenticationPinIds,
    messages,
    groupConversations,
    expoPushToken,
    addPin,
    deletePin,
    appleHealthEnabled,
    setAppleHealthEnabled,
    addPost,
    likePost,
    addComment,
    updateProfile,
    sendFriendRequest,
    acceptFriendRequest,
    rejectFriendRequest,
    createShagAuthentication,
    acceptShagAuthentication,
    rejectShagAuthentication,
    removeFriend,
    blockedUsers,
    blockUser,
    unblockUser,
    reportUser,
    reportContent,
    sendMessage,
    markMessagesAsRead,
    createGroupChat,
    getConversations,
    getMessagesWithUser,
    getUserById,
    isFriend,
    pinsQuery.isLoading,
    friendsQuery.isLoading,
    postsQuery.isFetching,
    postsQuery.refetch,
    messagesQuery.isFetching,
    messagesQuery.refetch,
    groupConversationsQuery.isFetching,
    groupConversationsQuery.refetch,
    pinsQuery.refetch,
  ]);
});
