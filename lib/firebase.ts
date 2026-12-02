import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type Auth,
} from "firebase/auth";

function resolveAuthDomain(): string {
  if (typeof window !== "undefined") {
    const host = window.location.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1") {
      return "kawaii-subete.firebaseapp.com";
    }
    if (host === "kawaiisubete.com" || host === "www.kawaiisubete.com") {
      return "kawaiisubete.com";
    }
  }
  return (
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ||
    "kawaiisubete.com"
  );
}

function getFirebaseConfig() {
  return {
    apiKey:
      process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
      "AIzaSyAqLUH_Oqddmu5zyQ_U2T8aUdvO2r97i5g",
    authDomain: resolveAuthDomain(),
    projectId:
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
      "kawaii-subete",
    storageBucket:
      process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
      "kawaii-subete.firebasestorage.app",
    messagingSenderId:
      process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ||
      "680083032891",
    appId:
      process.env.NEXT_PUBLIC_FIREBASE_APP_ID ||
      "1:680083032891:web:318b4c26745fa0d792851e",
    measurementId:
      process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID ||
      "G-H56ELE8HY0",
  };
}

function getFirebaseApp(): FirebaseApp {
  return getApps().length > 0 ? getApp() : initializeApp(getFirebaseConfig());
}

function getFirebaseAuth(): Auth {
  return getAuth(getFirebaseApp());
}

export async function signInWithGooglePopup(): Promise<{
  idToken?: string;
  cancelled?: boolean;
  error?: string;
}> {
  try {
    const auth = getFirebaseAuth();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    const result = await signInWithPopup(auth, provider);
    const idToken = await result.user.getIdToken();
    return { idToken };
  } catch (err: any) {
    const code = err?.code || "";
    if (
      code === "auth/popup-closed-by-user" ||
      code === "auth/cancelled-popup-request"
    ) {
      return { cancelled: true };
    }
    if (code === "auth/popup-blocked") {
      return {
        error: "Popup was blocked by your browser. Please allow popups for this site and try again.",
      };
    }
    if (code === "auth/unauthorized-domain") {
      return {
        error: "This domain is not authorized for Google Sign-In in Firebase Console.",
      };
    }
    return {
      error: err?.message || "Could not complete Google Sign-In. Please try again.",
    };
  }
}

export async function signOutFirebase(): Promise<void> {
  try {
    if (getApps().length > 0) {
      await signOut(getFirebaseAuth());
    }
  } catch {
    // Ignore client sign-out errors
  }
}
