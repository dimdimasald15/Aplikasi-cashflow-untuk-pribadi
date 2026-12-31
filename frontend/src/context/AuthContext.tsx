"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { FirebaseError } from "firebase/app";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import { apiFetch } from "@/lib/api";
import { getAuthErrorMessage } from "@/lib/authErrors";
import { getFirebaseAuth, isFirebaseConfigured } from "@/lib/firebase";

export interface SyncedUser {
  uid: string;
  email: string;
  initial_balance: number;
  created_at: string;
  display_name: string;
  bio: string;
  avatar: string;
}

export type ProfileInput = Pick<SyncedUser, "display_name" | "bio" | "avatar">;

export type GoogleSignInOutcome = "popup" | "redirect";

const POPUP_FALLBACK_ERROR_CODES = new Set([
  "auth/popup-blocked",
  "auth/popup-closed-by-user",
  "auth/cancelled-popup-request",
]);

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  redirectLoading: boolean;
  redirectError: string | null;
  firebaseReady: boolean;
  syncedProfile: SyncedUser | null;
  syncError: string | null;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<GoogleSignInOutcome>;
  clearRedirectError: () => void;
  logout: () => Promise<void>;
  refreshSync: () => Promise<void>;
  updateInitialBalance: (initialBalance: number) => Promise<SyncedUser>;
  updateProfile: (input: ProfileInput) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const firebaseReady = isFirebaseConfigured();
  const [user, setUser] = useState<User | null>(null);
  const [authStateLoading, setAuthStateLoading] = useState<boolean>(firebaseReady);
  const [redirectLoading, setRedirectLoading] = useState<boolean>(firebaseReady);
  const [redirectError, setRedirectError] = useState<string | null>(null);
  const [syncedProfile, setSyncedProfile] = useState<SyncedUser | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const syncedUidRef = useRef<string | null>(null);
  const syncPromiseRef = useRef<Promise<void> | null>(null);

  const syncUserWithBackend = useCallback(async (force = false) => {
    const auth = getFirebaseAuth();
    const uid = auth?.currentUser?.uid ?? null;
    if (!uid) return;

    if (!force && syncedUidRef.current === uid) {
      return;
    }
    if (syncPromiseRef.current) {
      return syncPromiseRef.current;
    }

    const promise = (async () => {
      try {
        setSyncError(null);
        const profile = await apiFetch<SyncedUser>("/api/v1/users/sync", {
          method: "POST",
        });
        syncedUidRef.current = uid;
        setSyncedProfile(profile);
      } catch (err) {
        setSyncError(
          err instanceof Error ? err.message : "Gagal menyinkronkan profil user."
        );
      } finally {
        syncPromiseRef.current = null;
      }
    })();

    syncPromiseRef.current = promise;
    return promise;
  }, []);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      return;
    }

    let active = true;

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!active) return;
      setUser(firebaseUser);
      setAuthStateLoading(false);

      if (firebaseUser) {
        await syncUserWithBackend(false);
      } else {
        syncedUidRef.current = null;
        setSyncedProfile(null);
        setSyncError(null);
      }
    });

    (async () => {
      try {
        const result = await getRedirectResult(auth);
        if (!active) return;
        if (result?.user) {
          setUser(result.user);
          await syncUserWithBackend(false);
        }
      } catch (err) {
        if (!active) return;
        setRedirectError(getAuthErrorMessage(err));
      } finally {
        if (active) {
          setRedirectLoading(false);
        }
      }
    })();

    return () => {
      active = false;
      unsubscribe();
    };
  }, [syncUserWithBackend]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const auth = getFirebaseAuth();
      if (!auth) {
        throw new Error("Konfigurasi Firebase belum tersedia.");
      }
      await signInWithEmailAndPassword(auth, email, password);
    },
    []
  );

  const registerWithEmail = useCallback(
    async (email: string, password: string) => {
      const auth = getFirebaseAuth();
      if (!auth) {
        throw new Error("Konfigurasi Firebase belum tersedia.");
      }
      await createUserWithEmailAndPassword(auth, email, password);
    },
    []
  );

  const signInWithGoogle = useCallback(async (): Promise<GoogleSignInOutcome> => {
    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error("Konfigurasi Firebase belum tersedia.");
    }
    setRedirectError(null);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      return "popup";
    } catch (err) {
      if (
        err instanceof FirebaseError &&
        POPUP_FALLBACK_ERROR_CODES.has(err.code)
      ) {
        await signInWithRedirect(auth, provider);
        return "redirect";
      }
      throw err;
    }
  }, []);

  const clearRedirectError = useCallback(() => {
    setRedirectError(null);
  }, []);

  const logout = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    await signOut(auth);
  }, []);

  const updateInitialBalance = useCallback(async (initialBalance: number) => {
    const updated = await apiFetch<SyncedUser>("/api/v1/users/initial-balance", {
      method: "PATCH",
      body: JSON.stringify({ initial_balance: initialBalance }),
    });
    setSyncedProfile(updated);
    return updated;
  }, []);

  const updateProfile = useCallback(async (input: ProfileInput) => {
    const updated = await apiFetch<SyncedUser>("/api/v1/users/profile", {
      method: "PATCH",
      body: JSON.stringify(input),
    });
    setSyncedProfile(updated);
  }, []);

  const loading = authStateLoading || redirectLoading;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        redirectLoading,
        redirectError,
        firebaseReady,
        syncedProfile,
        syncError,
        signInWithEmail,
        registerWithEmail,
        signInWithGoogle,
        clearRedirectError,
        logout,
        refreshSync: () => syncUserWithBackend(true),
        updateInitialBalance,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth harus digunakan di dalam AuthProvider.");
  }
  return ctx;
}
