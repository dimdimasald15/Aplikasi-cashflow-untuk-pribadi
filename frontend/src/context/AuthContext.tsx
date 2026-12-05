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
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { getFirebaseAuth, isFirebaseConfigured } from "@/lib/firebase";
import { apiFetch } from "@/lib/api";

export interface SyncedUser {
  uid: string;
  email: string;
  initial_balance: number;
  created_at: string;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  firebaseReady: boolean;
  syncedProfile: SyncedUser | null;
  syncError: string | null;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshSync: () => Promise<void>;
  updateInitialBalance: (initialBalance: number) => Promise<SyncedUser>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const firebaseReady = isFirebaseConfigured();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(firebaseReady);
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

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setLoading(false);

      if (firebaseUser) {
        await syncUserWithBackend(false);
      } else {
        syncedUidRef.current = null;
        setSyncedProfile(null);
        setSyncError(null);
      }
    });

    return () => unsubscribe();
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

  const signInWithGoogle = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error("Konfigurasi Firebase belum tersedia.");
    }
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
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

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        firebaseReady,
        syncedProfile,
        syncError,
        signInWithEmail,
        registerWithEmail,
        signInWithGoogle,
        logout,
        refreshSync: () => syncUserWithBackend(true),
        updateInitialBalance,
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
