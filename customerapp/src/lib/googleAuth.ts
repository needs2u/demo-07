import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { supabase } from './supabase';

// Required once at module scope per Expo's docs — completes the auth
// session promise when the browser redirects back into the app.
WebBrowser.maybeCompleteAuthSession();

// Drives the native Google Sign-In flow via Supabase Auth: opens Google's
// consent screen in an in-app browser tab, waits for it to redirect back
// into this app (via the "needs2ucustomer" scheme in app.json, or Expo
// Go's own exp:// proxy during local dev), then extracts the Supabase
// session tokens from that redirect. Returns the access token for the
// caller to exchange with our own backend (see api/client.ts's
// googleLogin) — Supabase's session here is only ever a one-time identity
// proof, not this app's actual auth mechanism.
export async function signInWithGoogle(): Promise<string> {
  // Supabase only returns to addresses on the project's Redirect URLs
  // allow-list (Authentication > URL Configuration); anything else falls back
  // to the Site URL, which defaults to http://localhost:3000. Allow-list
  // <scheme>://** for builds and exp://** for Expo Go.
  const redirectTo = Linking.createURL('auth-callback');

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error || !data?.url) {
    throw new Error(error?.message || 'Could not start Google Sign-In');
  }

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success' || !result.url) {
    throw new Error('Google Sign-In was cancelled');
  }

  const hashIndex = result.url.indexOf('#');
  const paramsStr = hashIndex >= 0 ? result.url.slice(hashIndex + 1) : (result.url.split('?')[1] || '');
  const params = new URLSearchParams(paramsStr);
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');

  if (!accessToken) {
    throw new Error(params.get('error_description') || params.get('error') || 'Google Sign-In did not return a valid session');
  }
  if (refreshToken) {
    await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
  }
  return accessToken;
}
