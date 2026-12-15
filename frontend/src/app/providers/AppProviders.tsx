import { useEffect, useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  hydrateQueryClientFromDeviceCache,
  subscribeQueryClientToDeviceCache,
} from '../../utils/deviceCache';

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => {
    const client = new QueryClient({
      defaultOptions: {
        queries: {
          staleTime: 60_000,
          gcTime: 12 * 60 * 60 * 1000,
          refetchOnWindowFocus: false,
          retry: 1,
        },
      },
    });
    hydrateQueryClientFromDeviceCache(client);
    return client;
  });

  useEffect(() => {
    return subscribeQueryClientToDeviceCache(queryClient);
  }, [queryClient]);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
