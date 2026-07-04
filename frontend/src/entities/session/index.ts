import { create } from "zustand";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, TOKEN_KEY, apiError } from "@/shared/api/client";
import { toast } from "@/shared/lib/toast";
import type { Role, User } from "@/shared/types";

export type { Role, User };

interface AuthState {
  token: string | null;
  user: User | null;
  ready: boolean;
  setSession: (token: string, user: User) => void;
  setUser: (user: User) => void;
  setReady: (v: boolean) => void;
  clear: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: localStorage.getItem(TOKEN_KEY),
  user: null,
  ready: false,
  setSession: (token, user) => {
    localStorage.setItem(TOKEN_KEY, token);
    set({ token, user, ready: true });
  },
  setUser: (user) => set({ user }),
  setReady: (v) => set({ ready: v }),
  clear: () => {
    localStorage.removeItem(TOKEN_KEY);
    set({ token: null, user: null, ready: true });
  },
}));

export function useLogin() {
  const setSession = useAuthStore((s) => s.setSession);
  return useMutation({
    mutationFn: async (data: { username: string; password: string }) => {
      const res = await api.post("/auth/login", data);
      return res.data as { access_token: string; user: User };
    },
    onSuccess: (data) => {
      setSession(data.access_token, data.user);
      toast.success(`Добро пожаловать, ${data.user.full_name}`);
    },
    onError: (e) => toast.error(apiError(e, "Не удалось войти")),
  });
}

/** Гидратация профиля по токену при загрузке приложения. */
export function useBootstrap() {
  const token = useAuthStore((s) => s.token);
  const setUser = useAuthStore((s) => s.setUser);
  const setReady = useAuthStore((s) => s.setReady);
  const clear = useAuthStore((s) => s.clear);

  return useQuery({
    queryKey: ["me", token],
    enabled: !!token,
    retry: false,
    queryFn: async () => {
      try {
        const res = await api.get("/auth/me");
        setUser(res.data as User);
        setReady(true);
        return res.data as User;
      } catch (e) {
        clear();
        throw e;
      }
    },
  });
}

export function useLogout() {
  const clear = useAuthStore((s) => s.clear);
  return () => {
    clear();
    location.assign("/login");
  };
}
