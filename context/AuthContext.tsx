"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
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
import {
  startGoogleRedirectSignIn,
  consumeGoogleRedirectResult,
  signOutFirebase,
} from "@/lib/firebase";

type AuthMode = "login" | "signup";

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isGoogleRedirecting: boolean;
  googleAuthError: string;
  clearGoogleAuthError: () => void;
  isAuthModalOpen: boolean;
  authMode: AuthMode;
  authRedirectUrl: string | null;
  openLoginModal: (redirectUrl?: string | any) => void;
  openSignupModal: (redirectUrl?: string | any) => void;
  closeAuthModal: () => void;
  setAuthMode: (mode: AuthMode) => void;
  setAuthRedirectUrl: (url: string | null) => void;
  login: (email: string, password: string) => Promise<{ success: boolean; message?: string }>;
  loginWithGoogle: (
    redirectTarget?: string
  ) => Promise<{ success: boolean; redirecting?: boolean; message?: string }>;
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
const GOOGLE_REDIRECT_PENDING_KEY = "ks_google_redirect_pending";
const GOOGLE_REDIRECT_TARGET_KEY = "ks_google_redirect_target";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGoogleRedirecting, setIsGoogleRedirecting] = useState(false);
  const [googleAuthError, setGoogleAuthError] = useState("");
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [authRedirectUrl, setAuthRedirectUrl] = useState<string | null>(null);

  // Load user from localStorage, complete Google redirect if returning, and verify session
  useEffect(() => {
    let active = true;

    async function initAuth() {
      let stored: string | null = null;
      try {
        stored = localStorage.getItem(USER_STORAGE_KEY);
        if (stored && active) {
          setUser(JSON.parse(stored));
        }
      } catch (e) {
        console.warn("Failed to read user from storage", e);
      }

      const wasGooglePending =
        typeof window !== "undefined" &&
        sessionStorage.getItem(GOOGLE_REDIRECT_PENDING_KEY) === "1";

      if (wasGooglePending) {
        if (active) setIsGoogleRedirecting(true);
        const savedTarget = sessionStorage.getItem(GOOGLE_REDIRECT_TARGET_KEY);
        sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
        sessionStorage.removeItem(GOOGLE_REDIRECT_TARGET_KEY);

        try {
          const redirectRes = await consumeGoogleRedirectResult();
          if (redirectRes.idToken) {
            const backendRes = await googleLoginWithFirebaseToken(redirectRes.idToken);
            if (!active) return;

            if (backendRes.success && backendRes.user) {
              const userObj = {
                ...backendRes.user,
                token: backendRes.token || backendRes.user.token,
              };
              setUser(userObj);
              localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userObj));
              setIsAuthModalOpen(false);
              setIsGoogleRedirecting(false);
              setIsLoading(false);

              if (savedTarget && typeof window !== "undefined") {
                const currentFull = window.location.pathname + window.location.search;
                if (currentFull !== savedTarget) {
                  router.replace(savedTarget);
                }
              }
              return;
            } else {
              setGoogleAuthError(
                backendRes.error || backendRes.message || "Google sign-in failed."
              );
              if (typeof window !== "undefined" && window.location.pathname !== "/login") {
                setIsAuthModalOpen(true);
              }
            }
          } else if (redirectRes.error) {
            if (!active) return;
            setGoogleAuthError(redirectRes.error);
            if (typeof window !== "undefined" && window.location.pathname !== "/login") {
              setIsAuthModalOpen(true);
            }
          }
        } catch (err) {
          console.warn("Google redirect auth error", err);
          if (active) {
            setGoogleAuthError("Could not complete Google Sign-In. Please try again.");
          }
        } finally {
          if (active) setIsGoogleRedirecting(false);
        }
      }

      // Verify session with backend
      try {
        const res = await getCurrentUser();
        if (!active) return;
        if (res && res.authenticated && res.user) {
          const userObj = { ...res.user, token: res.token || res.user.token };
          setUser(userObj);
          localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userObj));
        } else if (!stored) {
          setUser(null);
        }
      } catch {
        // Keep stored user if offline
      } finally {
        if (active) setIsLoading(false);
      }
    }

    initAuth();

    const handleFocus = () => {
      getCurrentUser()
        .then((res) => {
          if (!active) return;
          if (res && res.authenticated && res.user) {
            const userObj = { ...res.user, token: res.token || res.user.token };
            setUser(userObj);
            localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userObj));
          }
        })
        .catch(() => {});
    };
    if (typeof window !== "undefined") {
      window.addEventListener("focus", handleFocus);
    }

    return () => {
      active = false;
      if (typeof window !== "undefined") {
        window.removeEventListener("focus", handleFocus);
      }
    };
  }, [router]);

  const clearGoogleAuthError = () => setGoogleAuthError("");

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

  const loginWithGoogle = async (redirectTarget?: string) => {
    setGoogleAuthError("");
    if (typeof window !== "undefined") {
      sessionStorage.setItem(GOOGLE_REDIRECT_PENDING_KEY, "1");
      if (redirectTarget) {
        sessionStorage.setItem(GOOGLE_REDIRECT_TARGET_KEY, redirectTarget);
      } else {
        sessionStorage.removeItem(GOOGLE_REDIRECT_TARGET_KEY);
      }
    }

    const res = await startGoogleRedirectSignIn();
    if (res.redirecting) {
      return { success: true, redirecting: true };
    }

    if (typeof window !== "undefined") {
      sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
      sessionStorage.removeItem(GOOGLE_REDIRECT_TARGET_KEY);
    }
    return {
      success: false,
      message: res.error || "Could not start Google Sign-In.",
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
        isGoogleRedirecting,
        googleAuthError,
        clearGoogleAuthError,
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
