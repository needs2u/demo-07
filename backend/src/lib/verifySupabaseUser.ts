import axios from 'axios';

// Same production Supabase project used by every app's own client (see
// workerapp/customerapp's src/lib/supabase.ts, and WA-copy/CA-copy's
// equivalents) — Google Sign-In is handled client-side via Supabase Auth,
// and this backend only needs to verify the resulting access token.
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://hwqesmnpetbynylsjeeo.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_ng3I4IlyBBFZSVG5GndCFA_cc4XfzL9';

export interface SupabaseVerifiedUser {
  id: string;
  email: string;
  name?: string;
  avatarUrl?: string;
}

// Verifies a Supabase-issued access token by asking Supabase itself who it
// belongs to, rather than validating the JWT signature locally — avoids
// needing to manage Supabase's signing secret in this backend. Throws if
// the token is invalid/expired/malformed.
export const verifySupabaseAccessToken = async (accessToken: string): Promise<SupabaseVerifiedUser> => {
  const { data } = await axios.get(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_ANON_KEY,
    },
  });
  // Only a confirmed email. If the Supabase project lets anyone sign up with
  // an email and password without confirming it, an unconfirmed account
  // for someone else's email would otherwise sign in as them here.
  if (!data?.email || !(data.email_confirmed_at || data.confirmed_at)) {
    throw new Error('Google account has no verified email on file');
  }
  return {
    id: data.id,
    email: data.email,
    name: data.user_metadata?.full_name || data.user_metadata?.name,
    avatarUrl: data.user_metadata?.avatar_url,
  };
};
