'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { RoleCode } from '@quiz-arena/shared';
import { apiFetch, setStaffToken } from '@/lib/api';

export interface StaffUser {
  id: string;
  email: string;
  fullName: string;
  roles: RoleCode[];
}

interface AuthContextValue {
  user: StaffUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<StaffUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  hasRole: (role: RoleCode) => boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<StaffUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await apiFetch<{ user: StaffUser }>('/api/auth/me');
      setUser(res.user);
    } catch {
      setStaffToken(null);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = async (email: string, password: string): Promise<StaffUser> => {
    const res = await apiFetch<{ user: StaffUser; token?: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (res.token) {
      setStaffToken(res.token);
    }
    setUser(res.user);
    return res.user;
  };

  const logout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setStaffToken(null);
      setUser(null);
    }
  };

  const hasRole = (role: RoleCode) => Boolean(user?.roles.includes(role));
  const isSuperAdmin = hasRole('SUPER_ADMIN');
  const isAdmin = isSuperAdmin || hasRole('ADMIN');

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        logout,
        refresh,
        hasRole,
        isAdmin,
        isSuperAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
