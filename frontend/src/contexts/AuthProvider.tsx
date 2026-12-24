'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AuthUser } from '@/features/authentication/types';
import { AuthApi } from '@/features/authentication/services/authApi';
import { ApiError, SESSION_ENDED } from '@/services/api';
import { endSession, hasSession } from '@/services/session';

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  /** Set when the API could not be reached, so a broken connection is not mistaken for a sign-out. */
  connectionError: string | null;
  logout: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  connectionError: null,
  logout: async () => {},
  setUser: () => {},
  refreshUser: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  const refreshUser = useCallback(async () => {
    if (!(await hasSession())) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setUser(await AuthApi.getProfile());
      setConnectionError(null);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setUser(null);
        setConnectionError(null);
      } else {
        setConnectionError((error as Error).message);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const onSessionEnded = () => {
      void endSession();
      setUser(null);
    };
    window.addEventListener(SESSION_ENDED, onSessionEnded);
    refreshUser();
    return () => window.removeEventListener(SESSION_ENDED, onSessionEnded);
  }, [refreshUser]);

  const logout = async () => {
    await AuthApi.logout().catch(() => undefined);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, connectionError, logout, setUser, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext() {
  return useContext(AuthContext);
}
