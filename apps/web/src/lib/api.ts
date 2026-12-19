const apiBaseUrl = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/+$/, '');

export type ApiOptions = {
  token?: string;
  ministryId?: string;
  method?: string;
  body?: unknown;
};

export async function apiRequest<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' });
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (options.token) headers.set('Authorization', `Bearer ${options.token}`);
  if (options.ministryId) headers.set('x-ministry-id', options.ministryId);
  if (options.body !== undefined && !isFormData) headers.set('Content-Type', 'application/json');

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : isFormData ? options.body as FormData : JSON.stringify(options.body),
    });
  } catch {
    throw new Error(`Não foi possível conectar à API (${apiBaseUrl}). Confira VITE_API_URL, se a API está publicada e se CORS_ORIGIN inclui o domínio desta web.`);
  }
  const payload = await response.json().catch(() => null) as { error?: string } | null;
  if (!response.ok) throw new Error(payload?.error ?? `Falha na API (${response.status}).`);
  return payload as T;
}

export async function downloadFile(path: string, options: { token: string; ministryId: string; fileName: string }) {
  const headers = new Headers({ Accept: '*/*', Authorization: `Bearer ${options.token}`, 'x-ministry-id': options.ministryId });
  const response = await fetch(`${apiBaseUrl}${path}`, { headers });
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(payload?.error ?? `Falha ao baixar arquivo (${response.status}).`);
  }
  const url = URL.createObjectURL(await response.blob());
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = options.fileName;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}