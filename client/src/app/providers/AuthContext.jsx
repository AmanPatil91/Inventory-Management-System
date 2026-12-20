import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { setStoredToken } from '../../shared/services/apiClient';
import { hasPermission as checkPermission, hasRole as checkRole } from '../../shared/utils/permissions';

const AuthContext = createContext(null);

function extractErrorMessage(error, fallback = 'An unexpected error occurred') {
  const data = error?.response?.data;
  if (data?.errors?.length) {
    return data.errors.map((e) => e.message).join('. ');
  }
  return data?.message || error?.message || fallback;
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);

  const clearSession = useCallback(() => {
    setStoredToken(null);
    setUser(null);
    setPermissions([]);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const response = await api.get('/auth/me');
      const payload = response.data?.data;
      setUser(payload?.user || null);
      setPermissions(payload?.permissions || []);
      setSessionExpired(false);
      return payload?.user || null;
    } catch {
      clearSession();
      return null;
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleExpired = () => {
      const hadUser = Boolean(user);
      clearSession();
      if (hadUser) {
        setSessionExpired(true);
      }
    };

    window.addEventListener('auth:expired', handleExpired);
    return () => window.removeEventListener('auth:expired', handleExpired);
  }, [clearSession, user]);

  const login = useCallback(async ({ email, password }) => {
    try {
      const response = await api.post('/auth/login', { email, password });
      const { user: nextUser, permissions: nextPermissions, token } = response.data.data;
      setStoredToken(token);
      setUser(nextUser);
      setPermissions(nextPermissions || []);
      setSessionExpired(false);
      return { success: true, user: nextUser };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Invalid email or password'),
      };
    }
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    try {
      const response = await api.post('/auth/register', { name, email, password });
      const { user: nextUser, permissions: nextPermissions, token } = response.data.data;
      setStoredToken(token);
      setUser(nextUser);
      setPermissions(nextPermissions || []);
      setSessionExpired(false);
      return { success: true, user: nextUser };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Could not create account'),
      };
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear local session even if server request fails
    } finally {
      clearSession();
      setSessionExpired(false);
    }
  }, [clearSession]);

  const hasPermission = useCallback(
    (permission) => checkPermission(permissions, permission),
    [permissions]
  );

  const hasRole = useCallback((...roles) => checkRole(user, roles), [user]);

  const value = useMemo(
    () => ({
      user,
      permissions,
      isAuthenticated: Boolean(user),
      loading,
      sessionExpired,
      login,
      register,
      logout,
      refreshUser,
      hasPermission,
      hasRole,
      clearSessionExpired: () => setSessionExpired(false),
    }),
    [user, permissions, loading, sessionExpired, login, register, logout, refreshUser, hasPermission, hasRole]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

export default AuthContext;
