import { useEffect, useState } from 'react';

// Types match the JSON from server/catalog/queries.ts.
export interface ApiVendor {
  slug: string;
  name: string;
  kind: 'student' | 'business';
  verified: boolean;
}

export interface ApiListing {
  id: string;
  title: string;
  price: number;
  slashPrice: number | null;
  type: 'physical' | 'digital' | 'course';
  categorySlug: string | null;
  description: string;
  soldOut: boolean;
  createdAt: string;
  featured: boolean;
  featuredOrder: number | null;
  condition: string | null;
  stock: number | null;
  vendor: ApiVendor;
  imagePaths: string[];
}

export interface ApiListingDetail extends ApiListing {
  whatsapp: string;
  location: string | null;
  instructor: string | null;
  outline: string[] | null;
  format: string | null;
}

export interface ApiVendorPage extends ApiVendor {
  description: string | null;
  location: string | null;
  listings: ApiListing[];
}

export class NotFoundError extends Error {}

export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, { signal, headers: { accept: 'application/json' } });
  if (res.status === 404) throw new NotFoundError('Not found');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

export interface ApiState<T> {
  loading: boolean;
  error: boolean;
  notFound: boolean;
  data: T | null;
  reload: () => void;
}

// Loads one API path. Re-loads when the path changes, and cancels the old request.
export function useApi<T>(path: string | null): ApiState<T> {
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<Omit<ApiState<T>, 'reload'>>({ loading: true, error: false, notFound: false, data: null });

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    setState({ loading: true, error: false, notFound: false, data: null });
    apiGet<T>(path, controller.signal)
      .then((data) => setState({ loading: false, error: false, notFound: false, data }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const notFound = err instanceof NotFoundError;
        setState({ loading: false, error: !notFound, notFound, data: null });
      });
    return () => controller.abort();
  }, [path, tick]);

  return { ...state, reload: () => setTick((t) => t + 1) };
}

// Loads several listings by id (for the wishlist). Listings that are no longer public are left out.
export function useListingsById(ids: string[]): { loading: boolean; items: ApiListing[] } {
  const key = ids.join(',');
  const [state, setState] = useState<{ loading: boolean; items: ApiListing[] }>({ loading: ids.length > 0, items: [] });

  useEffect(() => {
    const list = key ? key.split(',') : [];
    if (list.length === 0) {
      setState({ loading: false, items: [] });
      return;
    }
    let cancelled = false;
    setState((s) => ({ ...s, loading: true }));
    Promise.all(
      list.map((id) =>
        apiGet<{ listing: ApiListingDetail }>(`/api/listings/${encodeURIComponent(id)}`)
          .then((r) => r.listing)
          .catch(() => null),
      ),
    ).then((results) => {
      if (!cancelled) setState({ loading: false, items: results.filter((r): r is ApiListingDetail => r !== null) });
    });
    return () => {
      cancelled = true;
    };
  }, [key]);

  return state;
}

// Sends a JSON POST. Returns the status and the parsed reply, without throwing on error responses.
export async function postJson<T = Record<string, unknown>>(path: string, body: unknown): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  return { ok: res.ok, status: res.status, data };
}
