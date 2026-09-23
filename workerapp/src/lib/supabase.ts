import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// Local dev (`expo start`) reads `.env`. Switch environments by swapping
// `.env`'s contents with `.env.development` / `.env.testing` / `.env.production`
// (see those files in this folder for the saved credentials of each).
// Production builds are pinned via eas.json's "production" build profile env,
// independent of whatever is in the local .env file.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://hwqesmnpetbynylsjeeo.supabase.co';
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_KEY || 'sb_publishable_ng3I4IlyBBFZSVG5GndCFA_cc4XfzL9';

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
