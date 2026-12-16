// iOS/Android sign-in.
// shortcut: native Google/Apple/email-link sign-in needs the EAS development build
// (@react-native-google-signin, expo-apple-authentication, deep links). Until then the phone app shows this message.
const notYet = async (): Promise<void> => {
  throw new Error('Phone sign-in arrives with the development build. Use the web app for now.');
};

export const signInWithGoogle = notYet;
export const sendEmailLink = (_email: string) => notYet();
export const completeEmailLinkIfPresent = async (): Promise<boolean> => false;
