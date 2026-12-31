import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '../lib/firebase';
import { emailToWhitelistId } from '../lib/validation';
import { ROLE_META, UserRole, type UserAccount } from '../types/school';

const OWNER_ADMIN_EMAIL = 'syahrul.gunawan6929@guru.sd.belajar.id';

interface AuthResult {
  ok: boolean;
  message?: string;
  redirectTo?: string;
  uid?: string;
  email?: string;
}

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: UserAccount | null;
  authReady: boolean;
  signInForPortal: (
    expectedRole: UserRole,
    method: 'google' | 'password',
    credentials?: { email: string; password: string },
  ) => Promise<AuthResult>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserAccount | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const isVerifiedOwner = (user: FirebaseUser): boolean =>
    Boolean(user.emailVerified && user.email?.toLowerCase() === OWNER_ADMIN_EMAIL);

  const ensureOwnerAdminProfile = useCallback(async (user: FirebaseUser): Promise<UserAccount> => {
    const uidRef = doc(db, 'users', user.uid);
    const uidSnap = await getDoc(uidRef);
    if (uidSnap.exists()) {
      return uidSnap.data() as UserAccount;
    }

    const adminDoc: UserAccount = {
      id: user.uid,
      uid: user.uid,
      email: user.email || OWNER_ADMIN_EMAIL,
      displayName: user.displayName || 'Administrator SD AL MARHAMAH',
      role: UserRole.ADMIN,
      status: 'active',
      linkedProfileId: '',
      classId: '',
      createdBy: user.uid,
    };

    const batch = writeBatch(db);
    const bootRef = doc(db, 'system', 'bootstrap');
    const bootSnap = await getDoc(bootRef);
    if (!bootSnap.exists()) {
      batch.set(bootRef, {
        initialized: true,
        adminUid: user.uid,
        updatedAt: serverTimestamp(),
        updatedBy: user.uid,
      });
    }
    batch.set(uidRef, {
      ...adminDoc,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return adminDoc;
  }, []);

  const resolveUserProfile = useCallback(
    async (user: FirebaseUser): Promise<UserAccount | null> => {
      // 1. Primary lookup by Firebase Auth UID
      const uidRef = doc(db, 'users', user.uid);
      const uidSnap = await getDoc(uidRef);
      if (uidSnap.exists()) {
        return uidSnap.data() as UserAccount;
      }

      // 2. Fallback lookup ONLY for pre-registered email whitelist doc (non-admin roles)
      if (user.email && user.emailVerified) {
        const wlId = emailToWhitelistId(user.email);
        const wlRef = doc(db, 'users', wlId);
        const wlSnap = await getDoc(wlRef);
        if (wlSnap.exists()) {
          const wlData = wlSnap.data() as UserAccount;
          if (wlData.status === 'active' && wlData.role !== UserRole.ADMIN) {
            const bound: UserAccount = {
              id: user.uid,
              uid: user.uid,
              email: user.email,
              displayName: wlData.displayName || user.displayName || user.email.split('@')[0],
              role: wlData.role,
              status: 'active',
              linkedProfileId: wlData.linkedProfileId || '',
              classId: wlData.classId || '',
              createdBy: user.uid,
            };
            await setDoc(uidRef, {
              ...bound,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            return bound;
          }
          return wlData;
        }
      }
      return null;
    },
    [],
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setAuthReady(true);
        return;
      }
      try {
        const loaded = await resolveUserProfile(user);
        if (loaded && loaded.status === 'active') {
          setProfile(loaded);
        } else {
          setProfile(null);
        }
      } catch {
        setProfile(null);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, [resolveUserProfile]);

  const mapAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/popup-closed-by-user') return 'Jendela login ditutup sebelum selesai.';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Email atau kata sandi tidak valid. Pastikan akun Anda sudah didaftarkan oleh Admin.';
    }
    if (code === 'auth/operation-not-allowed') {
      return 'Metode Email/Password belum diaktifkan pada proyek Firebase ini. Gunakan Google Sign-In atau aktifkan Email/Password di Firebase Console.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Terlalu banyak percobaan login. Silakan coba beberapa saat lagi.';
    }
    return err instanceof Error ? err.message : 'Terjadi kesalahan saat masuk. Silakan coba kembali.';
  };

  const signInForPortal = useCallback(
    async (
      expectedRole: UserRole,
      method: 'google' | 'password',
      credentials?: { email: string; password: string },
    ): Promise<AuthResult> => {
      try {
        let user: FirebaseUser;
        if (method === 'google') {
          const cred = await signInWithPopup(auth, googleProvider);
          user = cred.user;
        } else {
          if (!credentials?.email || !credentials?.password) {
            return { ok: false, message: 'Masukkan email dan kata sandi Anda.' };
          }
          const cred = await signInWithEmailAndPassword(
            auth,
            credentials.email.trim(),
            credentials.password,
          );
          user = cred.user;
        }

        // Strict owner-only auto-initialization ONLY on /login/admin
        let loaded = await resolveUserProfile(user);
        if (!loaded && expectedRole === UserRole.ADMIN && isVerifiedOwner(user)) {
          loaded = await ensureOwnerAdminProfile(user);
        }

        if (!loaded) {
          const uidCopy = user.uid;
          const emailCopy = user.email || '';
          await signOut(auth);
          setProfile(null);
          return {
            ok: false,
            uid: uidCopy,
            email: emailCopy,
            message: `Akses ditolak. Akun (${emailCopy}) tidak terdaftar pada whitelist resmi SD AL MARHAMAH. Hanya akun yang telah didaftarkan oleh Administrator yang dapat masuk.`,
          };
        }

        if (loaded.status !== 'active') {
          await signOut(auth);
          setProfile(null);
          return {
            ok: false,
            message:
              'Akses ditolak. Status akun Anda saat ini tidak aktif (inactive). Silakan hubungi Administrator sekolah.',
          };
        }

        if (loaded.role !== expectedRole) {
          const correctPortal = ROLE_META[loaded.role];
          await signOut(auth);
          setProfile(null);
          return {
            ok: false,
            redirectTo: correctPortal?.loginPath,
            message: `Peran akun Anda adalah ${correctPortal?.label || loaded.role}, tidak sesuai dengan portal ${ROLE_META[expectedRole].label}. Silakan masuk melalui portal yang benar.`,
          };
        }

        setProfile(loaded);
        return {
          ok: true,
          redirectTo: ROLE_META[expectedRole].dashboardPath,
        };
      } catch (err) {
        return { ok: false, message: mapAuthError(err) };
      }
    },
    [ensureOwnerAdminProfile, resolveUserProfile],
  );

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        authReady,
        signInForPortal,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return ctx;
}
