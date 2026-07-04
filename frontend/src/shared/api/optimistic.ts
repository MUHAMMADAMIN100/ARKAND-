import type { QueryClient, QueryKey } from "@tanstack/react-query";

type Snap = ReadonlyArray<readonly [QueryKey, unknown]>;

/** Отменяет активные запросы и снимает снимок кэша для последующего отката. */
export async function takeSnapshot(qc: QueryClient, keys: QueryKey[]): Promise<Snap> {
  await Promise.all(keys.map((k) => qc.cancelQueries({ queryKey: k })));
  return keys.map((k) => [k, qc.getQueryData(k)] as const);
}

export function restoreSnapshot(qc: QueryClient, snap: Snap | undefined): void {
  snap?.forEach(([key, data]) => qc.setQueryData(key, data));
}

export function patchList<T extends { id: number }>(
  qc: QueryClient,
  key: QueryKey,
  updater: (list: T[]) => T[],
): void {
  const current = qc.getQueryData<T[]>(key);
  if (Array.isArray(current)) {
    qc.setQueryData<T[]>(key, updater(current));
  }
}

export function upsertItem<T extends { id: number }>(
  qc: QueryClient,
  key: QueryKey,
  item: T,
): void {
  qc.setQueryData<T>(key, item);
}

/** Оптимистично добавить элемент в начало списка. */
export function addToList<T extends { id: number }>(qc: QueryClient, key: QueryKey, item: T): void {
  patchList<T>(qc, key, (list) => [item, ...list]);
}

/** Оптимистично обновить элемент в списке по id. */
export function updateInList<T extends { id: number }>(
  qc: QueryClient,
  key: QueryKey,
  id: number,
  patch: Partial<T>,
): void {
  patchList<T>(qc, key, (list) => list.map((x) => (x.id === id ? { ...x, ...patch } : x)));
}

/** Оптимистично удалить элемент из списка. */
export function removeFromList<T extends { id: number }>(
  qc: QueryClient,
  key: QueryKey,
  id: number,
): void {
  patchList<T>(qc, key, (list) => list.filter((x) => x.id !== id));
}

let tempIdCounter = -1;
/** Временный отрицательный id для оптимистично созданных элементов. */
export function tempId(): number {
  return tempIdCounter--;
}

/* ===== Работа с семейством запросов (списки с разными фильтрами) ===== */

export type Family = ReadonlyArray<readonly [QueryKey, unknown]>;

export async function snapshotFamily(qc: QueryClient, prefix: QueryKey): Promise<Family> {
  await qc.cancelQueries({ queryKey: prefix });
  return qc.getQueriesData({ queryKey: prefix });
}

export function restoreFamily(qc: QueryClient, snap: Family | undefined): void {
  snap?.forEach(([key, data]) => qc.setQueryData(key, data));
}

export function addToFamily<T extends { id: number }>(qc: QueryClient, prefix: QueryKey, item: T): void {
  qc.setQueriesData<T[]>({ queryKey: prefix }, (list) => (Array.isArray(list) ? [item, ...list] : list));
}

export function updateInFamily<T extends { id: number }>(
  qc: QueryClient,
  prefix: QueryKey,
  id: number,
  patch: Partial<T>,
): void {
  qc.setQueriesData<T[]>({ queryKey: prefix }, (list) =>
    Array.isArray(list) ? list.map((x) => (x.id === id ? { ...x, ...patch } : x)) : list,
  );
}

export function removeFromFamily<T extends { id: number }>(qc: QueryClient, prefix: QueryKey, id: number): void {
  qc.setQueriesData<T[]>({ queryKey: prefix }, (list) =>
    Array.isArray(list) ? list.filter((x) => x.id !== id) : list,
  );
}
