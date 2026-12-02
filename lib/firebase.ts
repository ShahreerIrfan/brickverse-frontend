import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithRedirect,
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

function mapFirebaseError(err: any): string {
  const code = err?.code || "";
  if (code === "auth/unauthorized-domain") {
    return "This domain is not authorized for Google Sign-In in Firebase Console.";
  }
  if (code === "auth/network-request-failed") {
    return "Network error while connecting to Google. Please try again.";
  }
  return err?.message || "Could not complete Google Sign-In. Please try again.";
}

export async function startGoogleRedirectSignIn(): Promise<{
  redirecting?: boolean;
  error?: string;
}> {
  try {
    const auth = getFirebaseAuth();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    await signInWithRedirect(auth, provider);
    return { redirecting: true };
  } catch (err: any) {
    return { error: mapFirebaseError(err) };
  }
}

export async function consumeGoogleRedirectResult(): Promise<{
  idToken?: string;
  error?: string;
}> {
  try {
    const auth = getFirebaseAuth();
    const result = await getRedirectResult(auth);
    if (!result || !result.user) {
      return {};
    }
    const idToken = await result.user.getIdToken();
    return { idToken };
  } catch (err: any) {
    return { error: mapFirebaseError(err) };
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
