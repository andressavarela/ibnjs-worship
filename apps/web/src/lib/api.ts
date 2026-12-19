const apiBaseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api';

export type ApiOptions = {
  token?: string;
  ministryId?: string;
  method?: string;
  body?: unknown;
};

export async function apiRequest<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' });
  if (options.token) headers.set('Authorization', `Bearer ${options.token}`);
  if (options.ministryId) headers.set('x-ministry-id', options.ministryId);
  if (options.body !== undefined) headers.set('Content-Type', 'application/json');

  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const payload = await response.json().catch(() => null) as { error?: string } | null;
  if (!response.ok) throw new Error(payload?.error ?? `Falha na API (${response.status}).`);
  return payload as T;
}