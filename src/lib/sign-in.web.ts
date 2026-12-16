// Web sign-in: Google popup and passwordless email link (Firebase JS SDK).
import {
  GoogleAuthProvider,
  isSignInWithEmailLink,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signInWithPopup,
} from 'firebase/auth';

import { auth } from './firebase.web';

const EMAIL_KEY = 'dute.emailForSignIn';

export async function signInWithGoogle(): Promise<void> {
  await signInWithPopup(auth, new GoogleAuthProvider());
}

export async function sendEmailLink(email: string): Promise<void> {
  await sendSignInLinkToEmail(auth, email, { url: `${window.location.origin}/sign-in`, handleCodeInApp: true });
  window.localStorage.setItem(EMAIL_KEY, email);
}

// Call on the sign-in screen: finishes sign-in when the page was opened from the emailed link.
export async function completeEmailLinkIfPresent(): Promise<boolean> {
  const href = window.location.href;
  if (!isSignInWithEmailLink(auth, href)) return false;
  // Link opened on another device/browser: ask for the email again.
  const email = window.localStorage.getItem(EMAIL_KEY) ?? window.prompt('Confirm your email to finish signing in');
  if (!email) return false;
  await signInWithEmailLink(auth, email, href);
  window.localStorage.removeItem(EMAIL_KEY);
  return true;
}
