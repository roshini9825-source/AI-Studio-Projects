/**
 * Firebase is OPTIONAL and loaded lazily. Nothing here is imported on the launch path,
 * so the app and every game start with no network and no Firebase.
 * Config comes from VITE_FIREBASE_* build env vars (public web config only – never admin keys).
 */
const env = import.meta.env;
export const firebaseConfigured = Boolean(env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_APP_ID);

let cached: Promise<{ auth: import('firebase/auth').Auth; db: import('firebase/firestore').Firestore }> | null = null;

export function getFirebase() {
  if (!firebaseConfigured) return Promise.reject(new Error('Cloud services are not configured in this build.'));
  if (!cached) {
    cached = (async () => {
      const [{ initializeApp }, { getAuth }, { getFirestore }] = await Promise.all([
        import('firebase/app'), import('firebase/auth'), import('firebase/firestore'),
      ]);
      const app = initializeApp({
        apiKey: env.VITE_FIREBASE_API_KEY, authDomain: env.VITE_FIREBASE_AUTH_DOMAIN, projectId: env.VITE_FIREBASE_PROJECT_ID,
        appId: env.VITE_FIREBASE_APP_ID, storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET, messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      });
      const dbId = env.VITE_FIREBASE_DATABASE_ID;
      return { auth: getAuth(app), db: dbId ? getFirestore(app, dbId) : getFirestore(app) };
    })();
    cached.catch(() => { cached = null; });
  }
  return cached;
}
