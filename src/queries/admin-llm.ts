import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import apiService from '@/services/api';
import type {
  AgentLlmPurpose,
  CreateUsageQuotaRequest,
  LlmProviderResponse,
  ModelPriceResponse,
  PlatformLlmEntryResponse,
  PurposeQuotaResponse,
  ToolPointsRow,
  ToolPriceOrigin,
  UpdateUsageQuotaRequest,
  UsageQuotaResource,
} from '@/types';

export interface AdminModelsParams {
  providerId?: string;
  search?: string;
  page: number;
  size: number;
}

export interface AdminDefaultsParams {
  search?: string;
  page: number;
  size: number;
}

export interface AdminUsageQuotasParams {
  providerId?: string;
  resource?: UsageQuotaResource;
  modelPurpose?: AgentLlmPurpose;
  connectorCode?: string;
  toolName?: string;
}

export const adminLlmKeys = {
  all: ['admin-llm'] as const,
  providers: () => [...adminLlmKeys.all, 'providers'] as const,
  catalog: () => [...adminLlmKeys.all, 'catalog'] as const,
  models: (params: AdminModelsParams) => [...adminLlmKeys.all, 'models', params] as const,
  providerModels: (providerId: string) => [...adminLlmKeys.all, 'provider-models', providerId] as const,
  purposes: () => [...adminLlmKeys.all, 'purposes'] as const,
  quotas: (purpose: AgentLlmPurpose) => [...adminLlmKeys.all, 'quotas', purpose] as const,
  usageQuotas: (params: AdminUsageQuotasParams) =>
    [...adminLlmKeys.all, 'usage-quotas', params] as const,
  defaultModels: (params: AdminDefaultsParams) => [...adminLlmKeys.all, 'default-models', params] as const,
  toolTariffs: (connectorCode?: string) =>
    [...adminLlmKeys.all, 'tool-tariffs', connectorCode ?? ''] as const,
};

export function adminLlmProvidersOptions() {
  return queryOptions({
    queryKey: adminLlmKeys.providers(),
    queryFn: () => apiService.getAdminLlmProviders(),
  });
}

export function adminLlmProviderCatalogOptions() {
  return queryOptions({
    queryKey: adminLlmKeys.catalog(),
    queryFn: () => apiService.getAdminLlmProviderCatalog(),
    staleTime: 5 * 60 * 1000,
  });
}

export function adminLlmPurposesOptions() {
  return queryOptions({
    queryKey: adminLlmKeys.purposes(),
    queryFn: () => apiService.getAdminLlmPurposes(),
  });
}

export function adminLlmModelsOptions(params: AdminModelsParams) {
  return queryOptions({
    queryKey: adminLlmKeys.models(params),
    queryFn: () => apiService.getAdminLlmModels(params),
    placeholderData: keepPreviousData,
  });
}

const PROVIDER_MODELS_PAGE_SIZE = 100;

// The picker wants the whole listing, while the endpoint is paged. Provider
// listings are small enough that following the pages is one request in the
// usual case and a short parallel burst otherwise.
async function fetchAllAdminProviderModels(providerId: string): Promise<ModelPriceResponse[]> {
  const first = await apiService.getAdminLlmProviderModels(providerId, {
    page: 0,
    size: PROVIDER_MODELS_PAGE_SIZE,
  });
  if (first.totalPages <= 1) return first.content;
  const rest = await Promise.all(
    Array.from({ length: first.totalPages - 1 }, (_, index) =>
      apiService.getAdminLlmProviderModels(providerId, {
        page: index + 1,
        size: PROVIDER_MODELS_PAGE_SIZE,
      })
    )
  );
  return [first, ...rest].flatMap((page) => page.content);
}

// One provider's models with prices and capabilities, for the purpose picker.
export function adminLlmProviderModelsOptions(providerId: string) {
  return queryOptions({
    queryKey: adminLlmKeys.providerModels(providerId),
    queryFn: () => fetchAllAdminProviderModels(providerId),
  });
}

export function adminModelDefaultsOptions(params: AdminDefaultsParams) {
  return queryOptions({
    queryKey: adminLlmKeys.defaultModels(params),
    queryFn: () => apiService.getAdminModelDefaults(params),
    placeholderData: keepPreviousData,
  });
}

export function useAdminLlmProvidersQuery() {
  return useSuspenseQuery(adminLlmProvidersOptions());
}

// Non-suspense: the create modal treats a failed catalog like an empty one.
export function useAdminLlmProviderCatalogQuery() {
  return useQuery(adminLlmProviderCatalogOptions());
}

export function useAdminLlmPurposesQuery() {
  return useSuspenseQuery(adminLlmPurposesOptions());
}

export function useAdminPurposeQuotasQuery(purpose: AgentLlmPurpose) {
  return useSuspenseQuery({
    queryKey: adminLlmKeys.quotas(purpose),
    queryFn: () => apiService.getAdminPurposeQuotas(purpose),
  });
}

// Quotas of one platform provider, on the admin provider screen. Non-suspense:
// the tab renders its own loading and error states.
export function useAdminProviderQuotasQuery(providerId: string) {
  return useQuery({
    queryKey: adminLlmKeys.usageQuotas({ providerId }),
    queryFn: () => apiService.getAdminUsageQuotas({ providerId }),
  });
}

// Every quota mutation invalidates the whole usage-quota family: a create or a
// delete moves a row between scopes, so the per-scope caches cannot be patched
// one at a time.
function useInvalidateUsageQuotas() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({ queryKey: [...adminLlmKeys.all, 'usage-quotas'] });
}

export function useCreateAdminUsageQuotaMutation() {
  const invalidate = useInvalidateUsageQuotas();
  return useMutation({
    mutationFn: (data: CreateUsageQuotaRequest) => apiService.createAdminUsageQuota(data),
    onSuccess: invalidate,
  });
}

export function useUpdateAdminUsageQuotaMutation() {
  const invalidate = useInvalidateUsageQuotas();
  return useMutation({
    mutationFn: ({ quotaId, data }: { quotaId: string; data: UpdateUsageQuotaRequest }) =>
      apiService.updateAdminUsageQuota(quotaId, data),
    onSuccess: invalidate,
  });
}

export function useDeleteAdminUsageQuotaMutation() {
  const invalidate = useInvalidateUsageQuotas();
  return useMutation({
    mutationFn: (quotaId: string) => apiService.deleteAdminUsageQuota(quotaId),
    onSuccess: invalidate,
  });
}

// Non-suspense: the table keeps its previous page while the next one loads.
export function useAdminLlmModelsQuery(params: AdminModelsParams) {
  return useQuery(adminLlmModelsOptions(params));
}

// Non-suspense, disabled without a provider: it feeds the model picker.
export function useAdminLlmProviderModelsQuery(providerId: string | null | undefined) {
  return useQuery({
    ...adminLlmProviderModelsOptions(providerId ?? ''),
    enabled: !!providerId,
  });
}

export function useAdminModelDefaultsQuery(params: AdminDefaultsParams) {
  return useQuery(adminModelDefaultsOptions(params));
}

export function adminToolTariffsOptions(connectorCode?: string) {
  return queryOptions({
    queryKey: adminLlmKeys.toolTariffs(connectorCode),
    queryFn: () => apiService.getAdminToolTariffs({ connectorCode }),
    placeholderData: keepPreviousData,
  });
}

// The price table reads every row; the add flow asks per connector to know which
// tools already have a price.
export function useAdminToolTariffRowsQuery() {
  return useQuery(adminToolTariffsOptions());
}

// Non-suspense: a new connector pick must not suspend the search field away.
export function useAdminToolTariffsQuery(connectorCode: string | null | undefined) {
  return useQuery({
    ...adminToolTariffsOptions(connectorCode ?? undefined),
    enabled: !!connectorCode,
  });
}

export function useAdminLlmCacheActions() {
  const queryClient = useQueryClient();
  return {
    setProviders: (providers: LlmProviderResponse[]) =>
      queryClient.setQueryData(adminLlmKeys.providers(), providers),
    setProvider: (provider: LlmProviderResponse) =>
      queryClient.setQueryData<LlmProviderResponse[]>(adminLlmKeys.providers(), (prev) =>
        prev ? prev.map((p) => (p.id === provider.id ? provider : p)) : prev
      ),
    setPurposes: (purpose: AgentLlmPurpose, entries: PlatformLlmEntryResponse[]) =>
      queryClient.setQueryData<PlatformLlmEntryResponse[]>(adminLlmKeys.purposes(), (prev) =>
        prev ? [...prev.filter((e) => e.purpose !== purpose), ...entries] : prev
      ),
    setQuotas: (purpose: AgentLlmPurpose, quotas: PurposeQuotaResponse[]) =>
      queryClient.setQueryData(adminLlmKeys.quotas(purpose), quotas),
    invalidateProviders: () =>
      queryClient.invalidateQueries({ queryKey: adminLlmKeys.providers() }),
    invalidateModels: () =>
      queryClient.invalidateQueries({ queryKey: [...adminLlmKeys.all, 'models'] }),
    invalidateProviderModels: () =>
      queryClient.invalidateQueries({ queryKey: [...adminLlmKeys.all, 'provider-models'] }),
    invalidateDefaultModels: () =>
      queryClient.invalidateQueries({ queryKey: [...adminLlmKeys.all, 'default-models'] }),
    // Patch one tariff row after a save or a removal in place. The per-connector
    // cache and the all-rows cache are patched explicitly; the latter also needs
    // the add case, which appends a row it never held.
    setToolPrice: (
      connectorCode: string,
      toolName: string,
      pointsPerCall: number | null,
      priceOrigin: ToolPriceOrigin | null,
    ) => {
      const row: ToolPointsRow | null =
        pointsPerCall == null ? null : { connectorCode, toolName, pointsPerCall, priceOrigin };
      const patch = (prev: ToolPointsRow[] | undefined) => {
        if (!prev) return prev;
        const rest = prev.filter(
          (r) => !(r.connectorCode === connectorCode && r.toolName === toolName)
        );
        return row ? [...rest, row] : rest;
      };
      queryClient.setQueryData<ToolPointsRow[]>(adminLlmKeys.toolTariffs(connectorCode), patch);
      queryClient.setQueryData<ToolPointsRow[]>(adminLlmKeys.toolTariffs(), patch);
    },
    invalidate: () =>
      queryClient.invalidateQueries({ queryKey: adminLlmKeys.all }),
  };
}
