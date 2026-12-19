import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../utils/axios';
import toast from 'react-hot-toast';
import { useCurrency } from './CurrencyContext';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const { syncCurrencyFromUser } = useCurrency();

  const persistSession = (userData, accessToken, refreshToken) => {
    if (accessToken) localStorage.setItem('waymark_access_token', accessToken);
    if (refreshToken) localStorage.setItem('waymark_refresh_token', refreshToken);
    if (userData) localStorage.setItem('waymark_user', JSON.stringify(userData));
  };

  const clearSession = () => {
    localStorage.removeItem('waymark_access_token');
    localStorage.removeItem('waymark_refresh_token');
    localStorage.removeItem('waymark_user');
  };

  const checkAuth = useCallback(async () => {
    const token = localStorage.getItem('waymark_access_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const res = await api.get('/users/profile');
      setUser(res.data);
      persistSession(res.data);
      if (res.data?.preferredCurrency) syncCurrencyFromUser(res.data.preferredCurrency);
    } catch (error) {
      clearSession();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  /**
   * Re-fetches the current user's profile. Call this after any action that
   * changes user state on the backend (creating a first trip, updating DNA,
   * etc.) so the new-user vs returning-user experience updates automatically
   * without a page reload.
   */
  const refreshUser = async () => {
    try {
      const res = await api.get('/users/profile');
      setUser(res.data);
      persistSession(res.data);
      if (res.data?.preferredCurrency) syncCurrencyFromUser(res.data.preferredCurrency);
      return res.data;
    } catch (error) {
      return null;
    }
  };

  const login = async (email, password) => {
    // Always clear stale session before a new login attempt
    clearSession();
    setUser(null);
    const res = await api.post('/auth/login', { email, password });
    const { user: userData, accessToken, refreshToken } = res.data;
    persistSession(userData, accessToken, refreshToken);
    setUser(userData);
    if (userData?.preferredCurrency) syncCurrencyFromUser(userData.preferredCurrency);
    toast.success(`Welcome back, ${userData.name}!`);
    return userData;
  };

  /**
   * Registers a new user with onboarding info (travel bio, interests,
   * preferences) collected up-front, then optionally uploads their chosen
   * avatar photo. New users always start with hasCreatedFirstTrip = false,
   * which drives the automatic onboarding dashboard view.
   */
  const register = async (payload) => {
    const { avatarFile, ...body } = payload;

    const res = await api.post('/auth/register', body);
    const { user: userData, accessToken, refreshToken } = res.data;
    persistSession(userData, accessToken, refreshToken);
    setUser(userData);

    if (avatarFile) {
      try {
        const formData = new FormData();
        formData.append('image', avatarFile);
        const avatarRes = await api.post('/users/avatar', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        setUser(avatarRes.data);
        persistSession(avatarRes.data);
      } catch (e) {
        console.warn('Avatar upload failed, continuing without it:', e.message);
      }
    }

    toast.success(`Welcome to WayMark, ${userData.name}!`);
    return userData;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (e) {
      // Ignore network error on logout - clear local session regardless
    } finally {
      clearSession();
      localStorage.removeItem('WayMark_currency');
      syncCurrencyFromUser('USD');
      setUser(null);
      toast.success('Logged out');
    }
  };

  // A user is "new" until they've created their first trip - this replaces
  // the old manual View-toggle. The dashboard automatically switches to the
  // returning-user experience the moment hasCreatedFirstTrip flips true.
  const isNewUser = !!user && !user.hasCreatedFirstTrip;

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        isNewUser,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
