import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getAuth,
  connectAuthEmulator,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  type UserCredential,
} from "firebase/auth";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";
import { getFunctions, connectFunctionsEmulator } from "firebase/functions";
import { useEmulators } from "./firebaseMode";

const env = import.meta.env;

const config = useEmulators
  ? {
      projectId: "demo-goatrail",
      apiKey: "demo-key",
      authDomain: "127.0.0.1",
    }
  : {
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      appId: env.VITE_FIREBASE_APP_ID,
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    };

export const app = getApps().length ? getApp() : initializeApp(config);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const functions = getFunctions(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

let emulatorsConnected = false;
if (useEmulators && !emulatorsConnected) {
  emulatorsConnected = true;
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
}

export { useEmulators };

export async function signInWithGoogleSmart(): Promise<UserCredential | null> {
  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (err: unknown) {
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: string }).code || "")
        : "";
    const msg = err instanceof Error ? err.message : String(err || "");

    if (code === "auth/popup-blocked" || msg.includes("No matching frame")) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    if (
      code === "auth/popup-closed-by-user" ||
      code === "auth/cancelled-popup-request"
    ) {
      throw new Error(
        "Google sign-in window was closed before completing login.",
      );
    }
    throw err;
  }
}

export async function fetchLatestEmulatorLink(
  email: string,
  requestType: "EMAIL_SIGNIN" | "VERIFY_EMAIL" = "EMAIL_SIGNIN",
): Promise<string> {
  if (!useEmulators) return "";
  try {
    const res = await fetch(
      "http://127.0.0.1:9099/emulator/v1/projects/demo-goatrail/oobCodes",
    );
    if (!res.ok) return "";
    const data = (await res.json()) as {
      oobCodes?: Array<{
        email?: string;
        requestType?: string;
        oobLink?: string;
      }>;
    };
    const matches = (data.oobCodes || []).filter(
      (item) =>
        item.requestType === requestType &&
        item.email?.toLowerCase() === email.toLowerCase() &&
        item.oobLink,
    );
    return matches[matches.length - 1]?.oobLink || "";
  } catch {
    return "";
  }
}
