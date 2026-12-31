import { create } from 'zustand';
import { AdminUser } from '../types';
import {
  adminLogin as apiLogin,
  userSignup as apiSignup,
  initiateLogin as apiInitiateLogin,
  initiateSignup as apiInitiateSignup,
  verifyOtp as apiVerifyOtp,
  resendOtp as apiResendOtp,
  adminLogout as apiLogout,
  getAdminProfile,
} from '../api/admin.api';

interface AuthState {
  admin: AdminUser | null;
  token: string | null;
  isLoading: boolean;
  requestLoginOtp: (email: string, pass: string) => Promise<{
    success: boolean;
    requiresOtp: boolean;
    email?: string;
    name?: string;
    message?: string;
    data?: { admin: AdminUser; token: string };
  }>;
  requestSignupOtp: (name: string, email: string, pass: string) => Promise<{ success: boolean; email: string; name?: string; message?: string }>;
  verifyLoginOtp: (email: string, otp: string) => Promise<void>;
  resendLoginOtp: (email: string) => Promise<{ success: boolean; message?: string }>;
  login: (email: string, pass: string) => Promise<void>;
  signup: (name: string, email: string, pass: string) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
}

// Keep SUPER_ADMIN/ADMIN persistent in localStorage; auto-logout regular USERs via sessionStorage
const isPersistentAdmin = (admin: AdminUser | null | undefined) =>
  admin?.role === 'SUPER_ADMIN';

const clearAuthStorage = () => {
  localStorage.removeItem('admin_token');
  localStorage.removeItem('admin_user');
  sessionStorage.removeItem('admin_token');
  sessionStorage.removeItem('admin_user');
};

const saveAuthStorage = (token: string, admin: AdminUser) => {
  clearAuthStorage();
  const storage = isPersistentAdmin(admin) ? localStorage : sessionStorage;
  storage.setItem('admin_token', token);
  storage.setItem('admin_user', JSON.stringify(admin));
};

// Synchronously restore session (sessionStorage for regular users, localStorage for SUPER_ADMIN/ADMIN)
const getInitialAuth = () => {
  const sessionToken = sessionStorage.getItem('admin_token');
  const localToken = localStorage.getItem('admin_token');
  const token = sessionToken || localToken;
  const storage = sessionToken ? sessionStorage : localStorage;
  let admin: AdminUser | null = null;
  if (token) {
    try {
      const stored = storage.getItem('admin_user');
      if (stored) {
        admin = JSON.parse(stored);
      }
    } catch {
      admin = null;
    }
  }
  return { token, admin };
};

const initialAuth = getInitialAuth();

export const useAuthStore = create<AuthState>((set) => ({
  admin: initialAuth.admin,
  token: initialAuth.token,
  isLoading: false,

  requestLoginOtp: async (email, password) => {
    const res = await apiInitiateLogin(email, password);
    if (!res.requiresOtp && res.data) {
      saveAuthStorage(res.data.token, res.data.admin);
      set({ admin: res.data.admin, token: res.data.token, isLoading: false });
    }
    return res;
  },

  requestSignupOtp: async (name, email, password) => {
    const res = await apiInitiateSignup(name, email, password);
    return res;
  },

  verifyLoginOtp: async (email, otp) => {
    const { admin, token } = await apiVerifyOtp(email, otp);
    saveAuthStorage(token, admin);
    set({ admin, token, isLoading: false });
  },

  resendLoginOtp: async (email) => {
    const res = await apiResendOtp(email);
    return res;
  },

  login: async (email, password) => {
    const { admin, token } = await apiLogin(email, password);
    saveAuthStorage(token, admin);
    set({ admin, token, isLoading: false });
  },

  signup: async (name, email, password) => {
    const { admin, token } = await apiSignup(name, email, password);
    saveAuthStorage(token, admin);
    set({ admin, token, isLoading: false });
  },

  logout: async () => {
    try {
      await apiLogout();
    } catch {
      // ignore
    }
    clearAuthStorage();
    set({ admin: null, token: null, isLoading: false });
  },

  checkAuth: async () => {
    const token = sessionStorage.getItem('admin_token') || localStorage.getItem('admin_token');
    if (!token) {
      set({ admin: null, token: null, isLoading: false });
      return;
    }

    try {
      const admin = await getAdminProfile();
      saveAuthStorage(token, admin);
      set({ admin, token, isLoading: false });
    } catch {
      clearAuthStorage();
      set({ admin: null, token: null, isLoading: false });
    }
  },
}));
