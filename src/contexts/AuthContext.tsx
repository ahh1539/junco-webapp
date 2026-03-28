import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import {
  apiFetch,
  clearTtsVoicesCache,
  refreshAccessToken,
  logoutApi,
  registerWithPassword,
  loginWithPassword as loginWithPasswordApi,
  linkPassword as linkPasswordApi,
  startGmailConnect,
  type UserMe,
} from "@/lib/api";
import { getToken, setToken, clearToken } from "@/lib/auth";

type User = UserMe;

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  handleCallback: (token: string) => Promise<void>;
  refreshUser: () => Promise<void>;
  register: (body: {
    email: string;
    password: string;
    display_name?: string | null;
  }) => Promise<void>;
  loginWithPassword: (email: string, password: string) => Promise<void>;
  /** Navigates to Google OAuth (Gmail scopes). User must be signed in. */
  connectGmail: () => Promise<void>;
  /** Add a password for Google-only accounts. */
  linkPassword: (password: string, passwordConfirm: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const data = await apiFetch<User>("/auth/me");
    setUser(data);
  }, []);

  // On mount: restore session via cookie refresh if needed, then load user
  useEffect(() => {
    const controller = new AbortController();
    const run = async () => {
      if (!getToken()) {
        await refreshAccessToken();
      }
      if (!getToken()) {
        setIsLoading(false);
        return;
      }
      try {
        const data = await apiFetch<User>("/auth/me", { signal: controller.signal });
        setUser(data);
      } catch {
        if (controller.signal.aborted) return;
        clearToken();
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };
    void run();
    return () => controller.abort();
  }, []);

  const login = useCallback(async () => {
    const data = await apiFetch<{ authorization_url: string }>(
      "/auth/login?redirect=web"
    );
    window.location.href = data.authorization_url;
  }, []);

  const logout = useCallback(async () => {
    await logoutApi();
    setUser(null);
    window.location.href = "/login";
  }, []);

  const handleCallback = useCallback(async (token: string) => {
    clearTtsVoicesCache();
    setToken(token);
    const userData = await apiFetch<User>("/auth/me");
    setUser(userData);
  }, []);

  const register = useCallback(
    async (body: { email: string; password: string; display_name?: string | null }) => {
      await registerWithPassword(body);
      const userData = await apiFetch<User>("/auth/me");
      setUser(userData);
    },
    []
  );

  const loginWithPassword = useCallback(async (email: string, password: string) => {
    await loginWithPasswordApi({ email, password });
    const userData = await apiFetch<User>("/auth/me");
    setUser(userData);
  }, []);

  const connectGmail = useCallback(async () => {
    await startGmailConnect();
  }, []);

  const linkPassword = useCallback(async (password: string, passwordConfirm: string) => {
    const data = await linkPasswordApi({ password, password_confirm: passwordConfirm });
    setUser(data);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        logout,
        handleCallback,
        refreshUser,
        register,
        loginWithPassword,
        connectGmail,
        linkPassword,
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
