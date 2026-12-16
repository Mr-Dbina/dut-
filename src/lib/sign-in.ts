// iOS/Android sign-in: native Google Sign-In → native Firebase Auth credential.
// Needs a development build (config plugin adds the Google URL scheme from GoogleService-Info.plist).
// shortcut: email-link sign-in is web-only; native needs deep-link handling (expo-linking + Firebase action code).
import { GoogleAuthProvider, signInWithCredential } from '@react-native-firebase/auth';
import { GoogleSignin } from '@react-native-google-signin/google-signin';

import { auth } from './firebase';

// From Firebase console > Authentication > Google > Web SDK configuration.
const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

export async function signInWithGoogle(): Promise<void> {
  if (!WEB_CLIENT_ID) {
    throw new Error('Google sign-in is not configured: set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID and rebuild.');
  }
  GoogleSignin.configure({ webClientId: WEB_CLIENT_ID });
  const response = await GoogleSignin.signIn();
  if (response.type !== 'success') return; // user cancelled
  const { idToken } = response.data;
  if (!idToken) throw new Error('Google did not return an ID token. Check the Web client ID.');
  await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
}

export async function sendEmailLink(_email: string): Promise<void> {
  throw new Error('Email link sign-in is not available in the phone app yet. Use Google.');
}

export async function completeEmailLinkIfPresent(): Promise<boolean> {
  return false;
}
