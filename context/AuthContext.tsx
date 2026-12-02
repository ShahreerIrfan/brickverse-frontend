"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { User } from "@/components/productData";
import {
  loginUser,
  googleLoginWithFirebaseToken,
  registerCustomer,
  logoutUser,
  getCurrentUser,
  sendSignupOtp,
  verifyOtpAndRegister,
  resendSignupOtp,
} from "@/lib/api";
import { signInWithGooglePopup, signOutFirebase } from "@/lib/firebase";

type AuthMode = "login" | "signup";

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isAuthModalOpen: boolean;
  authMode: AuthMode;
  authRedirectUrl: string | null;
  openLoginModal: (redirectUrl?: string | any) => void;
  openSignupModal: (redirectUrl?: string | any) => void;
  closeAuthModal: () => void;
  setAuthMode: (mode: AuthMode) => void;
  setAuthRedirectUrl: (url: string | null) => void;
  login: (email: string, password: string) => Promise<{ success: boolean; message?: string }>;
  loginWithGoogle: () => Promise<{ success: boolean; cancelled?: boolean; message?: string }>;
  signup: (data: {
    email: string;
    password: string;
    first_name?: string;
    last_name?: string;
    phone?: string;
  }) => Promise<{ success: boolean; message?: string }>;
  sendOtp: (email: string) => Promise<{ success: boolean; message?: string; error?: string }>;
  verifyAndSignup: (data: {
    email: string;
    otp: string;
    password: string;
    first_name?: string;
    last_name?: string;
    phone?: string;
  }) => Promise<{ success: boolean; message?: string; error?: string }>;
  resendOtp: (email: string, purpose?: string) => Promise<{ success: boolean; message?: string; error?: string }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const USER_STORAGE_KEY = "brickverse_auth_user";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [authRedirectUrl, setAuthRedirectUrl] = useState<string | null>(null);

  // Load user from localStorage or API on initial render
  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(USER_STORAGE_KEY);
      if (stored) {
        setUser(JSON.parse(stored));
      }
    } catch (e) {
      console.warn("Failed to read user from storage", e);
    }

    // Verify session with backend
    getCurrentUser()
      .then((res) => {
        if (res && res.authenticated && res.user) {
          const userObj = { ...res.user, token: res.token || res.user.token };
          setUser(userObj);
          localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userObj));
        } else if (!stored) {
          setUser(null);
        }
      })
      .catch(() => {
        // Keep stored user if offline
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  const openLoginModal = (redirectUrl?: string | any) => {
    setAuthMode("login");
    setAuthRedirectUrl(typeof redirectUrl === "string" ? redirectUrl : null);
    setIsAuthModalOpen(true);
  };

  const openSignupModal = (redirectUrl?: string | any) => {
    setAuthMode("signup");
    setAuthRedirectUrl(typeof redirectUrl === "string" ? redirectUrl : null);
    setIsAuthModalOpen(true);
  };


  const closeAuthModal = () => {
    setIsAuthModalOpen(false);
  };


  const login = async (email: string, password: string) => {
    const res = await loginUser(email, password);
    if (res.success && res.user) {
      const userObj = { ...res.user, token: res.token || res.user.token };
      setUser(userObj);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userObj));
      closeAuthModal();
      return { success: true, message: res.message };
    }
    return { success: false, message: res.message || res.error || "Login failed" };
  };

  const loginWithGoogle = async () => {
    const firebaseRes = await signInWithGooglePopup();
    if (firebaseRes.cancelled) {
      return { success: false, cancelled: true };
    }
    if (!firebaseRes.idToken) {
      return {
        success: false,
        message: firebaseRes.error || "Could not sign in with Google.",
      };
    }

    const res = await googleLoginWithFirebaseToken(firebaseRes.idToken);
    if (res.success && res.user) {
      const userObj = { ...res.user, token: res.token || res.user.token };
      setUser(userObj);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userObj));
      closeAuthModal();
      return { success: true, message: res.message };
    }
    return {
      success: false,
      message: res.error || res.message || "Google login failed.",
    };
  };

  const sendOtp = async (email: string) => {
    const res = await sendSignupOtp(email);
    return res;
  };

  const verifyAndSignup = async (data: {
    email: string;
    otp: string;
    password: string;
    first_name?: string;
    last_name?: string;
    phone?: string;
  }) => {
    const res = await verifyOtpAndRegister(data);
    if (res.success && res.user) {
      const userObj = { ...res.user, token: res.token || res.user.token };
      setUser(userObj);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userObj));
      closeAuthModal();
      return { success: true, message: res.message };
    }
    return { success: false, message: res.error || res.message || "Verification failed" };
  };

  const resendOtp = async (email: string, purpose: string = "signup") => {
    return await resendSignupOtp(email, purpose);
  };

  const signup = async (data: {
    email: string;
    password: string;
    first_name?: string;
    last_name?: string;
    phone?: string;
  }) => {
    const res = await registerCustomer(data);
    if (res.success && res.user) {
      const userObj = { ...res.user, token: res.token || res.user.token };
      setUser(userObj);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userObj));
      closeAuthModal();
      return { success: true, message: res.message };
    }
    return { success: false, message: res.message || res.error || "Sign up failed" };
  };

  const logout = async () => {
    try {
      await Promise.allSettled([logoutUser(), signOutFirebase()]);
    } catch (e) {
      console.warn("Logout API call failed", e);
    }
    setUser(null);
    try {
      localStorage.removeItem(USER_STORAGE_KEY);
      localStorage.removeItem("brickverse_shopping_cart");
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("auth:logout"));
      }
    } catch (e) {
      console.warn("Failed to clear user or cart storage on logout", e);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        isAuthModalOpen,
        authMode,
        authRedirectUrl,
        openLoginModal,
        openSignupModal,
        closeAuthModal,
        setAuthMode,
        setAuthRedirectUrl,
        login,
        loginWithGoogle,
        signup,
        sendOtp,
        verifyAndSignup,
        resendOtp,
        logout,
      }}

    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

