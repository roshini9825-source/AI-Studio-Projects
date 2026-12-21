import { getFirebase } from './client';

export interface CloudUser { uid: string; email: string | null; displayName: string | null }
const toUser = (u: import('firebase/auth').User | null): CloudUser | null => (u ? { uid: u.uid, email: u.email, displayName: u.displayName } : null);

export async function onAuth(cb: (u: CloudUser | null) => void): Promise<() => void> {
  const { auth } = await getFirebase();
  const { onAuthStateChanged } = await import('firebase/auth');
  return onAuthStateChanged(auth, u => cb(toUser(u)));
}
export async function register(email: string, password: string, displayName: string): Promise<CloudUser> {
  const { auth } = await getFirebase();
  const m = await import('firebase/auth');
  const cred = await m.createUserWithEmailAndPassword(auth, email, password);
  if (displayName) await m.updateProfile(cred.user, { displayName });
  return toUser(cred.user)!;
}
export async function login(email: string, password: string): Promise<CloudUser> {
  const { auth } = await getFirebase();
  const { signInWithEmailAndPassword } = await import('firebase/auth');
  return toUser((await signInWithEmailAndPassword(auth, email, password)).user)!;
}
export async function logout(): Promise<void> {
  const { auth } = await getFirebase();
  const { signOut } = await import('firebase/auth');
  await signOut(auth);
}
export async function resetPassword(email: string): Promise<void> {
  const { auth } = await getFirebase();
  const { sendPasswordResetEmail } = await import('firebase/auth');
  await sendPasswordResetEmail(auth, email);
}
/** Human-readable messages for common Firebase auth error codes. */
export function authMessage(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  const map: Record<string, string> = {
    'auth/invalid-email': 'That email address is not valid.', 'auth/user-not-found': 'No account found for that email.',
    'auth/wrong-password': 'Incorrect email or password.', 'auth/invalid-credential': 'Incorrect email or password.',
    'auth/email-already-in-use': 'An account with this email already exists.', 'auth/weak-password': 'Password must be at least 6 characters.',
    'auth/network-request-failed': 'No internet connection. You can keep playing offline and try again later.',
    'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
  };
  return map[code] ?? (err instanceof Error ? err.message : 'Something went wrong.');
}
