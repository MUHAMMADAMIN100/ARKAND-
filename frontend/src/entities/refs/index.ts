import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiError } from "@/shared/api/client";
import { toast } from "@/shared/lib/toast";
import { tempId } from "@/shared/api/optimistic";
import type { Role, User } from "@/shared/types";

export interface City {
  id: number;
  name: string;
}
export interface Tariff {
  id: number;
  category: string;
  name: string;
  pricing_type: string;
  base_price: number;
  price_per_m2: number;
  floor_coef: number;
  geodesy_price_per_m2: number;
  is_active: boolean;
}
export interface Section {
  id: number;
  code: string;
  name: string;
  price: number;
  is_active: boolean;
}
export interface Setting {
  key: string;
  value: string;
  description: string | null;
}

export function useCities() {
  return useQuery({ queryKey: ["cities"], queryFn: async () => (await api.get("/refs/cities")).data as City[] });
}

export function useTariffs() {
  return useQuery({ queryKey: ["tariffs"], queryFn: async () => (await api.get("/refs/tariffs")).data as Tariff[] });
}

export function useSaveTariff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (t: Partial<Tariff> & { id?: number }) => {
      if (t.id) return (await api.patch(`/refs/tariffs/${t.id}`, t)).data as Tariff;
      return (await api.post("/refs/tariffs", t)).data as Tariff;
    },
    onMutate: async (t) => {
      await qc.cancelQueries({ queryKey: ["tariffs"] });
      const prev = qc.getQueryData<Tariff[]>(["tariffs"]);
      if (t.id) {
        qc.setQueryData<Tariff[]>(["tariffs"], (list) => list?.map((x) => (x.id === t.id ? ({ ...x, ...t } as Tariff) : x)));
      } else {
        const temp = {
          id: tempId(), category: t.category ?? "", name: t.name ?? "", pricing_type: t.pricing_type ?? "fixed",
          base_price: t.base_price ?? 0, price_per_m2: t.price_per_m2 ?? 0, floor_coef: t.floor_coef ?? 1,
          geodesy_price_per_m2: t.geodesy_price_per_m2 ?? 0, is_active: t.is_active ?? true,
        } as Tariff;
        qc.setQueryData<Tariff[]>(["tariffs"], (list) => [...(list ?? []), temp]);
      }
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["tariffs"], ctx?.prev);
      toast.error(apiError(e));
    },
    onSuccess: () => toast.success("Тариф сохранён"),
    onSettled: () => qc.invalidateQueries({ queryKey: ["tariffs"] }),
  });
}

export function useSections() {
  return useQuery({ queryKey: ["sections"], queryFn: async () => (await api.get("/refs/sections")).data as Section[] });
}

export function useSaveSection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (s: Partial<Section> & { id?: number }) => {
      if (s.id) return (await api.patch(`/refs/sections/${s.id}`, s)).data as Section;
      return (await api.post("/refs/sections", s)).data as Section;
    },
    onMutate: async (s) => {
      await qc.cancelQueries({ queryKey: ["sections"] });
      const prev = qc.getQueryData<Section[]>(["sections"]);
      if (s.id) {
        qc.setQueryData<Section[]>(["sections"], (list) => list?.map((x) => (x.id === s.id ? ({ ...x, ...s } as Section) : x)));
      } else {
        const temp = { id: tempId(), code: s.code ?? "", name: s.name ?? "", price: s.price ?? 0, is_active: s.is_active ?? true } as Section;
        qc.setQueryData<Section[]>(["sections"], (list) => [...(list ?? []), temp]);
      }
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["sections"], ctx?.prev);
      toast.error(apiError(e));
    },
    onSuccess: () => toast.success("Раздел сохранён"),
    onSettled: () => qc.invalidateQueries({ queryKey: ["sections"] }),
  });
}

export function useSettings() {
  return useQuery({ queryKey: ["settings"], queryFn: async () => (await api.get("/refs/settings")).data as Setting[] });
}

export function useSaveSetting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ key, value }: { key: string; value: string }) =>
      (await api.put(`/refs/settings/${key}`, { value })).data as Setting,
    onMutate: async ({ key, value }) => {
      await qc.cancelQueries({ queryKey: ["settings"] });
      const prev = qc.getQueryData<Setting[]>(["settings"]);
      qc.setQueryData<Setting[]>(["settings"], (list) =>
        list?.map((s) => (s.key === key ? { ...s, value } : s)),
      );
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["settings"], ctx?.prev);
      toast.error(apiError(e));
    },
    onSuccess: () => toast.success("Настройка сохранена"),
    onSettled: () => qc.invalidateQueries({ queryKey: ["settings"] }),
  });
}

/* ---- Пользователи (админ) ---- */
export function useUsers() {
  return useQuery({ queryKey: ["users"], queryFn: async () => (await api.get("/users")).data as User[] });
}

export interface UserInput {
  id?: number;
  full_name: string;
  username?: string;
  password?: string;
  role: Role;
  position?: string | null;
  phone?: string | null;
  is_active?: boolean;
}

export function useSaveUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (u: UserInput) => {
      if (u.id) return (await api.patch(`/users/${u.id}`, u)).data as User;
      return (await api.post("/users", u)).data as User;
    },
    onMutate: async (u) => {
      await qc.cancelQueries({ queryKey: ["users"] });
      const prev = qc.getQueryData<User[]>(["users"]);
      if (u.id) {
        qc.setQueryData<User[]>(["users"], (list) =>
          list?.map((x) =>
            x.id === u.id
              ? {
                  ...x,
                  full_name: u.full_name,
                  role: u.role,
                  position: u.position ?? x.position,
                  phone: u.phone ?? x.phone,
                  is_active: u.is_active ?? x.is_active,
                }
              : x,
          ),
        );
      } else {
        const temp: User = {
          id: tempId(), full_name: u.full_name, username: u.username ?? "", email: null,
          phone: u.phone ?? null, role: u.role, position: u.position ?? null, is_active: u.is_active ?? true,
        };
        qc.setQueryData<User[]>(["users"], (list) => [...(list ?? []), temp]);
      }
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["users"], ctx?.prev);
      toast.error(apiError(e));
    },
    onSuccess: () => toast.success("Пользователь сохранён"),
    onSettled: () => qc.invalidateQueries({ queryKey: ["users"] }),
  });
}
