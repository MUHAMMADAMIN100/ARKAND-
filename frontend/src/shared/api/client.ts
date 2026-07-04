import axios, { type AxiosInstance } from "axios";

export const TOKEN_KEY = "arkand_token";

const baseURL = import.meta.env.VITE_API_URL?.trim() || "/api";

// Не задаём Content-Type по умолчанию: axios сам ставит application/json для объектов
// и multipart/form-data с boundary для FormData (загрузка фото/импорт).
export const api: AxiosInstance = axios.create({ baseURL });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error?.response?.status === 401 && !location.pathname.startsWith("/login")) {
      localStorage.removeItem(TOKEN_KEY);
      // мягкий редирект на вход
      if (!location.pathname.startsWith("/login")) {
        location.assign("/login");
      }
    }
    return Promise.reject(error);
  },
);

export function apiError(error: unknown, fallback = "Произошла ошибка"): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;
  }
  return fallback;
}

/** Абсолютный URL к файлу на бэкенде (для фото обходов). */
export function fileUrl(path: string): string {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  const root = baseURL.replace(/\/api\/?$/, "");
  return `${root}${path}`;
}
