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

interface GisTokenResponse {
  access_token?: string;
  error?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string; login_hint?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            hint?: string;
            callback: (response: GisTokenResponse) => void;
            error_callback?: (error: { type?: string; message?: string }) => void;
          }) => GisTokenClient;
        };
      };
    };
  }
}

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

function waitForGis(timeoutMs = 3500): Promise<boolean> {
  if (window.google?.accounts?.oauth2) return Promise.resolve(true);
  return new Promise((resolve) => {
    const start = Date.now();
    const check = () => {
      if (window.google?.accounts?.oauth2) {
        resolve(true);
        return;
      }
      if (Date.now() - start >= timeoutMs) {
        resolve(false);
        return;
      }
      window.setTimeout(check, 120);
    };
    check();
  });
}

/**
 * Attempt to silently acquire a fresh Google Sheets access token in memory
 * for an already-authenticated Firebase user (uses GIS with prompt: 'none').
 * Never stores any token in localStorage/sessionStorage.
 */
export async function trySilentTokenRefresh(loginHint?: string | null): Promise<string | null> {
  const clientId = (firebaseConfig as { oAuthClientId?: string }).oAuthClientId;
  if (!clientId) return null;

  const ready = await waitForGis();
  if (!ready || !window.google?.accounts?.oauth2) return null;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (token: string | null) => {
      if (settled) return;
      settled = true;
      if (token) cachedAccessToken = token;
      resolve(token);
    };

    const timer = window.setTimeout(() => finish(null), 5000);

    try {
      const client = window.google!.accounts!.oauth2!.initTokenClient({
        client_id: clientId,
        scope: SHEETS_SCOPES.join(' '),
        hint: loginHint ?? undefined,
        callback: (response) => {
          window.clearTimeout(timer);
          if (response.access_token && !response.error) {
            finish(response.access_token);
          } else {
            finish(null);
          }
        },
        error_callback: () => {
          window.clearTimeout(timer);
          finish(null);
        },
      });
      // Attempt truly silent renewal without popup UI
      client.requestAccessToken({
        prompt: 'none',
        login_hint: loginHint ?? undefined,
      });
    } catch {
      window.clearTimeout(timer);
      finish(null);
    }
  });
}

export function initGoogleAuth(
  onAuthSession: (user: User, accessToken: string | null) => void,
  onAuthClear: () => void
) {
  return onAuthStateChanged(auth, async (user) => {
    if (!user) {
      cachedAccessToken = null;
      onAuthClear();
      return;
    }

    if (cachedAccessToken) {
      onAuthSession(user, cachedAccessToken);
      return;
    }

    if (isSigningIn) {
      return;
    }

    // Keep user session connected immediately on reload, then try silent token refresh in memory
    onAuthSession(user, null);
    const silentToken = await trySilentTokenRefresh(user.email);
    if (silentToken && auth.currentUser?.uid === user.uid) {
      onAuthSession(user, silentToken);
    }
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
 * One-click token renewal for an already signed-in Firebase user without forcing account picker.
 */
export async function resumeGoogleSheetsAccess(): Promise<{
  user: User;
  accessToken: string;
}> {
  const current = auth.currentUser;
  if (!current) {
    return signInWithGoogleSheets();
  }

  // First try silent GIS renewal directly (still inside user gesture, avoids unnecessary popup)
  const clientId = (firebaseConfig as { oAuthClientId?: string }).oAuthClientId;
  if (clientId && window.google?.accounts?.oauth2) {
    const gisToken = await new Promise<string | null>((resolve) => {
      let settled = false;
      const done = (tok: string | null) => {
        if (settled) return;
        settled = true;
        resolve(tok);
      };
      try {
        const client = window.google!.accounts!.oauth2!.initTokenClient({
          client_id: clientId,
          scope: SHEETS_SCOPES.join(' '),
          hint: current.email ?? undefined,
          callback: (resp) => done(resp.access_token && !resp.error ? resp.access_token : null),
          error_callback: () => done(null),
        });
        client.requestAccessToken({ prompt: '', login_hint: current.email ?? undefined });
      } catch {
        done(null);
      }
    });
    if (gisToken) {
      cachedAccessToken = gisToken;
      return { user: current, accessToken: gisToken };
    }
  }

  // Fallback to Firebase popup re-auth using the existing account hint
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
