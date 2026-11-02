import AsyncStorage from '@react-native-async-storage/async-storage';
import { Share } from 'react-native';
import { supabase } from '@/lib/supabase';

/**
 * Invite a partner who isn't on Canoodle yet (see
 * supabase-migration-16-partner-invites.sql). The invite is a short code the
 * partner enters after signing up, or opens as a canoodle://invite/CODE link
 * once the app is installed. Accepting sends them a friend request from the
 * inviter and, for a pin invite, tags them on that pin.
 */

export const APP_STORE_URL = 'https://apps.apple.com/app/id6824533946';

const PENDING_INVITE_KEY = 'pendingInviteCode';

export function inviteLink(code: string): string {
  return `canoodle://invite/${code}`;
}

/** Codes are 8 hex characters; accept any case, spaces or dashes. */
export function normalizeInviteCode(text: string): string {
  return text.replace(/[^0-9a-f]/gi, '').toUpperCase().slice(0, 8);
}

export async function createPartnerInvite(fromUserId: string, pinId: string | null): Promise<string> {
  const { data, error } = await supabase
    .from('partner_invites')
    .insert({ from_user_id: fromUserId, pin_id: pinId })
    .select('code')
    .single();
  if (error) throw error;
  return data.code;
}

export interface AcceptedInvite {
  fromUsername: string;
  taggedPin: boolean;
}

export async function acceptPartnerInvite(code: string): Promise<AcceptedInvite> {
  const { data, error } = await supabase.rpc('accept_partner_invite', { p_code: normalizeInviteCode(code) });
  if (error) throw error;
  const result = data as { from_username: string; tagged_pin: boolean };
  return { fromUsername: result.from_username, taggedPin: result.tagged_pin };
}

/** The friendly part of an invite_invalid / invite_own error, or null. */
export function inviteErrorMessage(err: unknown): string | null {
  const message = (err as { message?: string })?.message ?? '';
  const match = message.match(/invite_(?:invalid|own):\s*(.*)/);
  return match ? match[1].trim() : null;
}

/** Open the share sheet with the invite. Resolves false if dismissed. */
export async function shareInvite(code: string, fromUsername: string, forPin: boolean): Promise<boolean> {
  const ask = forPin
    ? `${fromUsername} wants you to confirm a pin together on Canoodle 💕`
    : `${fromUsername} invited you to Canoodle 💕`;
  const result = await Share.share({
    message:
      `${ask}\n\n` +
      `1. Get the app: ${APP_STORE_URL}\n` +
      `2. Sign up, then open ${inviteLink(code)}\n` +
      `   or enter code ${code} in Friends → Enter Invite Code`,
  });
  return result.action === Share.sharedAction;
}

/** An invite link opened before sign-in waits here until setup is done. */
export async function savePendingInviteCode(code: string): Promise<void> {
  try {
    await AsyncStorage.setItem(PENDING_INVITE_KEY, code);
  } catch (err) {
    console.error('Failed to save pending invite code:', err);
  }
}

export async function takePendingInviteCode(): Promise<string | null> {
  try {
    const code = await AsyncStorage.getItem(PENDING_INVITE_KEY);
    if (code) await AsyncStorage.removeItem(PENDING_INVITE_KEY);
    return code;
  } catch (err) {
    console.error('Failed to read pending invite code:', err);
    return null;
  }
}
