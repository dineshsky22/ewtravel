import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Platform } from "react-native";
import { api, ApiError, type User } from "./api";
import { readToken, writeToken } from "./storage";

type Auth = {
  ready: boolean;
  user: User | null;
  token: string | null;
  logIn: (email: string, password: string) => Promise<void>;
  logOut: () => Promise<void>;
};

const AuthContext = createContext<Auth | null>(null);
const platform = Platform.OS === "ios" ? "ios" : "android";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const saved = await readToken().catch(() => null);
      if (saved) {
        try {
          const { user } = await api<{ user: User }>("/api/v1/auth/me", { token: saved });
          setUser(user);
          setToken(saved);
        } catch (e) {
          if (e instanceof ApiError && e.status === 401) await writeToken(null);
        }
      }
      setReady(true);
    })();
  }, []);

  const logIn = useCallback(async (email: string, password: string) => {
    const r = await api<{ token: string; user: User }>("/api/v1/auth/login", { method: "POST", body: { email, password, platform } });
    await writeToken(r.token);
    setToken(r.token);
    setUser(r.user);
  }, []);

  const logOut = useCallback(async () => {
    if (token) await api("/api/v1/auth/logout", { method: "POST", token }).catch(() => undefined);
    await writeToken(null);
    setToken(null);
    setUser(null);
  }, [token]);

  const value = useMemo(() => ({ ready, user, token, logIn, logOut }), [ready, user, token, logIn, logOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth outside AuthProvider");
  return auth;
}
