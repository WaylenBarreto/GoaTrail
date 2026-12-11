const env = import.meta.env;
const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(
  location.hostname,
);
export const useEmulators =
  env.DEV &&
  loopback &&
  (env.VITE_FIREBASE_EMULATORS === "true" || !env.VITE_FIREBASE_PROJECT_ID);
export const firebaseEnabled =
  useEmulators || Boolean(env.VITE_FIREBASE_PROJECT_ID);
