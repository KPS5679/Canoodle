import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import type { Database } from '@/src/integrations/supabase/types';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  // Locally this means your .env is missing/not loaded. In an EAS cloud
  // build it means EXPO_PUBLIC_SUPABASE_URL/EXPO_PUBLIC_SUPABASE_ANON_KEY
  // haven't been added as EAS environment variables for this build
  // profile - .env is gitignored (correctly, since it's not a secret to
  // commit) so the cloud build never sees it unless they're set there
  // too. Failing loudly here beats every screen silently failing to load
  // any data with no clue why.
  throw new Error(
    'Missing Supabase config: EXPO_PUBLIC_SUPABASE_URL and/or EXPO_PUBLIC_SUPABASE_ANON_KEY are not set. ' +
    'Locally, check expo/.env. For an EAS build, add them as environment variables for the build profile ' +
    '(https://docs.expo.dev/build-reference/variables/) - they will not be picked up from a gitignored .env file automatically.'
  );
}

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    // AsyncStorage persists the session between app launches. On web,
    // supabase-js already defaults to window.localStorage, so we let it
    // use its own default there instead of forcing AsyncStorage.
    storage: Platform.OS === 'web' ? undefined : AsyncStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});
