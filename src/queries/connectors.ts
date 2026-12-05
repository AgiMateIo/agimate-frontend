import { keepPreviousData, queryOptions, useQuery, useSuspenseQuery } from '@tanstack/react-query';
import apiService from '@/services/api';
import type { ConnectorCatalogEntry } from '@/types';

export const connectorKeys = {
  all: ['connectors'] as const,
  catalog: () => [...connectorKeys.all, 'catalog'] as const,
  search: (search: string, page: number) =>
    [...connectorKeys.all, 'search', search, page] as const,
  tools: (code: string) => [...connectorKeys.all, 'tools', code] as const,
};

// The connector catalog is read-only reference data — cache it for the session.
export const connectorCatalogOptions = () =>
  queryOptions({
    queryKey: connectorKeys.catalog(),
    queryFn: () => apiService.getConnectorCatalog(),
    staleTime: Infinity,
  });

// Connector types that hold credentials ("integration platforms") — the
// subset offered when creating a connection.
export const integrationPlatformsOptions = () =>
  queryOptions({
    ...connectorCatalogOptions(),
    select: (catalog: ConnectorCatalogEntry[]) =>
      catalog.filter((c) => c.integrationMeta),
  });

export const connectorSearchOptions = (search: string, page: number) =>
  queryOptions({
    queryKey: connectorKeys.search(search, page),
    queryFn: () =>
      apiService.getConnectors({ search: search || undefined, page, size: 20 }),
    // Paging and typing keep the previous page on screen while the next loads.
    placeholderData: keepPreviousData,
  });

export function useConnectorSearchQuery(search: string, page: number) {
  return useSuspenseQuery(connectorSearchOptions(search, page));
}

// The static tools of a connector type, fetched only once one is picked.
export function useConnectorToolsQuery(code: string | null | undefined) {
  return useQuery({
    queryKey: connectorKeys.tools(code ?? ''),
    queryFn: () => apiService.getConnectorTools(code ?? ''),
    enabled: !!code,
  });
}
