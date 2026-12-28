import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithPopup,
  setPersistence,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SHEETS_SCOPES = ['https://www.googleapis.com/auth/spreadsheets.readonly'];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

// Keep Firebase signed-in User persistent across browser reloads
void setPersistence(auth, browserLocalPersistence).catch(() => {
  // Ignore if browser restricts persistence
});

const provider = new GoogleAuthProvider();
for (const scope of SHEETS_SCOPES) {
  provider.addScope(scope);
}

let isSigningIn = false;
// Strictly in-memory token cache — never persisted to localStorage/sessionStorage
let cachedAccessToken: string | null = null;

/**
 * Listen to Firebase auth state. Preserves the signed-in Google user across reloads
 * without calling any unsolicited popup outside a user click gesture.
 */
export function initGoogleAuth(
  onAuthSession: (user: User, accessToken: string | null) => void,
  onAuthClear: () => void
) {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedAccessToken = null;
      onAuthClear();
      return;
    }

    if (isSigningIn) return;
    onAuthSession(user, cachedAccessToken);
  });
}

export async function signInWithGoogleSheets(): Promise<{
  user: User;
  accessToken: string;
}> {
  isSigningIn = true;
  try {
    provider.setCustomParameters({ prompt: 'select_account' });
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Token akses Google tidak diterima. Silakan coba masuk kembali.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: credential.accessToken };
  } finally {
    isSigningIn = false;
  }
}

/**
 * One-click token renewal for an already signed-in Firebase user (must be triggered
 * by a user click so the browser never blocks the popup).
 */
export async function resumeGoogleSheetsAccess(): Promise<{
  user: User;
  accessToken: string;
}> {
  const current = auth.currentUser;
  if (!current) {
    return signInWithGoogleSheets();
  }

  isSigningIn = true;
  try {
    provider.setCustomParameters(
      current.email ? { login_hint: current.email } : { prompt: 'select_account' }
    );
    const result = await reauthenticateWithPopup(current, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Token akses Google tidak diterima. Silakan coba masuk kembali.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: credential.accessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getCachedSheetsToken(): string | null {
  return cachedAccessToken;
}

export function clearCachedSheetsToken(): void {
  cachedAccessToken = null;
}

export async function signOutGoogleSheets(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}
