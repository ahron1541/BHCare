import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { authApi, usersApi } from "../api";
import { ApiError, session } from "../api/client";
import type { User } from "../types";
const AuthContext = createContext<null | {
  user: User | null;
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  async function refresh() {
    setLoading(true);
    setError("");
    try {
      setUser(session.get() ? await usersApi.me() : null);
    } catch (e) {
      setUser(null);
      setError(
        e instanceof ApiError && e.status === 401
          ? "Your session has expired. Please log in again."
          : (e as Error).message,
      );
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void refresh();
    const expired = () => {
      setUser(null);
      setError("Your session has expired. Please log in again.");
    };
    window.addEventListener("bhcare:unauthorized", expired);
    return () => window.removeEventListener("bhcare:unauthorized", expired);
  }, []);
  async function login(email: string, password: string) {
    const result = await authApi.login(email, password);
    session.set(result.accessToken);
    try {
      const profile = await usersApi.me();
      setUser(profile);
      setError("");
    } catch (e) {
      session.clear();
      throw e;
    }
  }
  async function logout() {
    try {
      await authApi.logout();
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 401)) throw e;
    }
    session.clear();
    setUser(null);
    setError("");
  }
  return (
    <AuthContext.Provider
      value={{ user, loading, error, refresh, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw Error("Auth provider missing");
  return value;
}
