import { useEffect, useState } from 'react';
import { apiRequest } from './api.js';

export function useResource<T>(path: string, token: string, ministryId?: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    apiRequest<T>(path, { token, ministryId })
      .then((result) => { if (active) setData(result); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Não foi possível carregar os dados.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [path, token, ministryId]);

  return { data, error, loading };
}