// iOS/Android: native Firebase SDK. Config comes from GoogleService-Info.plist / google-services.json.
// Native Firestore keeps an offline cache by default.
import { getAuth } from '@react-native-firebase/auth';
import { getFirestore } from '@react-native-firebase/firestore';

// Same names are re-exported from firebase.web.ts so callers work on every platform.
export { onAuthStateChanged, signOut } from '@react-native-firebase/auth';
export { collection, deleteDoc, doc, getDoc, getDocs, setDoc, Timestamp, updateDoc, writeBatch } from '@react-native-firebase/firestore';

export const auth = getAuth();
export const db = getFirestore();
