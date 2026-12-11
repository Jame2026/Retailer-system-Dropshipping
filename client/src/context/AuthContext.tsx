import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { apiClient } from '../services/api.client.js';
import { clearCachedProfile } from '../utils/profileCache.js';

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: 'superadmin' | 'operator' | 'support' | string;
  lastLoginAt?: string;
  avatarUrl?: string | null;
}

interface AuthContextValue {
  user: AdminUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  login: (email: string, password: string, portal?: 'admin' | 'storefront') => Promise<AdminUser>;
  register: (data: { email: string; password: string; name: string; role?: string }) => Promise<AdminUser>;

  setSession: (email: string, token: string, user: AdminUser) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const TOKEN_KEY = 'retailer_auth_token';
const USER_KEY = 'retailer_auth_user';

const readStoredUser = (): AdminUser | null => {
  const saved = localStorage.getItem(USER_KEY);
  if (!saved) return null;
  try {
    return JSON.parse(saved) as AdminUser;
  } catch {
    return null;
  }
};

const unwrap = (body: any): any => body?.data ?? body;

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState<AdminUser | null>(() => readStoredUser());
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;
    const verifySession = async () => {
      const savedToken = localStorage.getItem(TOKEN_KEY);
      if (!savedToken) {
        if (localStorage.getItem(USER_KEY)) {
          localStorage.removeItem(USER_KEY);
          setUser(null);
          clearCachedProfile();
        }
        setIsLoading(false);
        return;
      }
      try {
        const response = await apiClient.get('/api/auth/me');
        const payload = unwrap(response.data);
        const fresh = (payload?.user ?? payload) as AdminUser | undefined;
        if (cancelled || localStorage.getItem(TOKEN_KEY) !== savedToken) return;
        if (!fresh?.id || typeof fresh.email !== 'string' || typeof fresh.role !== 'string') {
          setToken(null);
          setUser(null);
          localStorage.removeItem(TOKEN_KEY);
          localStorage.removeItem(USER_KEY);
          clearCachedProfile();
          return;
        }
        if (!cancelled) {
          setUser(fresh);
          localStorage.setItem(USER_KEY, JSON.stringify(fresh));
        }
      } catch (err) {
        const status = (err as { status?: number; response?: { status?: number } })?.status ?? (err as { response?: { status?: number } })?.response?.status;
        if (!cancelled && localStorage.getItem(TOKEN_KEY) === savedToken && [401, 403, 404].includes(status || 0)) {
          console.warn('Stored session is no longer valid; signing out.');
          logout();
        } else if (!cancelled && localStorage.getItem(TOKEN_KEY) === savedToken) {
          console.warn('Could not verify the stored session because the service is unavailable; keeping the local session for now.', err);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    verifySession();
    return () => {
      cancelled = true;
    };

  }, []);

  const setSession = useCallback((email: string, authToken: string, authUser: AdminUser) => {
    const next = { ...authUser, email: authUser.email || email };
    setToken(authToken);
    setUser(next);
    localStorage.setItem(TOKEN_KEY, authToken);
    localStorage.setItem(USER_KEY, JSON.stringify(next));
  }, []);

  const login = async (
    email: string,
    password: string,
    portal?: 'admin' | 'storefront'
  ): Promise<AdminUser> => {
    try {
      const response = await apiClient.post('/api/auth/login', {
        email: email.trim(),
        password,
        portal,
      });
      const payload = unwrap(response.data);

      if (payload?.token && payload?.user) {
        setSession(email, payload.token, payload.user as AdminUser);
        return payload.user as AdminUser;
      }

      if (payload?.status === 'otp_required' || payload?.status === '2fa_setup_required') {

        const challenge = new Error(
          payload.status === 'otp_required'
            ? 'This account is protected by two-factor authentication.'
            : 'This account needs two-factor setup before its first sign-in.'
        ) as Error & { code: string; challenge: any };
        challenge.code = payload.status;
        challenge.challenge = payload;
        throw challenge;
      }
      throw new Error(payload?.error || 'Authentication failed against database');
    } catch (err: any) {
      throw err instanceof Error ? err : new Error('Authentication failed against database');
    }
  };

  const register = async (data: {
    email: string;
    password: string;
    name: string;
    role?: string;
  }): Promise<AdminUser> => {
    try {
      const response = await apiClient.post('/api/auth/register', data);
      // Superadmin-only: creates a staff account and leaves the caller signed in as themselves.
      const payload = unwrap(response.data);
      if (!payload?.user) {
        throw new Error(payload?.error || 'Registration failed in database');
      }
      return payload.user as AdminUser;
    } catch (err: any) {
      throw err instanceof Error ? err : new Error('Registration failed in database');
    }
  };

  const logout = useCallback(() => {
    const activeToken = localStorage.getItem(TOKEN_KEY);
    if (activeToken) {
      void Promise.resolve(apiClient.post('/api/auth/logout', {}, { headers: { Authorization: `Bearer ${activeToken}` } })).catch((error) => {
        console.warn('Server session revocation could not be confirmed; local session was cleared.', error);
      });
    }
    setToken(null);
    setUser(null);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);

    clearCachedProfile();
  }, []);

  useEffect(() => {
    const syncSession = (event: StorageEvent) => {
      if (event.key !== TOKEN_KEY && event.key !== USER_KEY && event.key !== null) return;
      const nextToken = localStorage.getItem(TOKEN_KEY);
      const nextUser = readStoredUser();
      if (!nextToken || !nextUser) logout();
      else { setToken(nextToken); setUser(nextUser); }
      setIsLoading(false);
    };
    window.addEventListener('storage', syncSession);
    return () => window.removeEventListener('storage', syncSession);
  }, [logout]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token && !!user,
        isLoading,
        login,
        register,
        setSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
