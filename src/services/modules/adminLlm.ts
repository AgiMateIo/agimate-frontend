// modules/adminLlm.ts
// The canonical admin LLM surface: platform providers, model prices, purpose
// chains and limits, model fallbacks and tool tariffs. Everything under
// /manage/admin/** answers 403 to a non-ADMIN caller.
import { httpClient, buildPagedQuery } from '../httpClient';
import { API } from '@/config/constants';
import type {
  AgentLlmPurpose,
  CreateModelDefaultRequest,
  CreatePlatformLlmProviderRequest,
  LlmProviderCatalogEntry,
  LlmProviderResponse,
  ModelDefaultResponse,
  ModelPriceResponse,
  PagedResponse,
  PlatformLlmBindingsRequest,
  PlatformLlmEntryResponse,
  PurposeQuotaResponse,
  RefreshModelsResponse,
  ToolTariffResponse,
  UpdateLlmProviderRequest,
  UpdateModelDefaultRequest,
  UpdateModelPricesRequest,
  UpdatePurposeQuotasRequest,
  UpdateToolTariffRequest,
} from '@/types';

const BASE = `${API.ENDPOINTS.CONTROL_API}/manage/admin`;

export const adminLlmApi = {
  // --- Platform providers ---

  async getAdminLlmProviders(): Promise<LlmProviderResponse[]> {
    return httpClient.get<LlmProviderResponse[]>(`${BASE}/llm/providers/`);
  },

  // Known gateways for the create form. An empty list is legal.
  async getAdminLlmProviderCatalog(): Promise<LlmProviderCatalogEntry[]> {
    return httpClient.get<LlmProviderCatalogEntry[]>(`${BASE}/llm/providers/catalog/`);
  },

  // Created disabled; enable it once assignments and limits are set.
  async createAdminLlmProvider(data: CreatePlatformLlmProviderRequest): Promise<LlmProviderResponse> {
    return httpClient.post<LlmProviderResponse>(`${BASE}/llm/providers/`, data);
  },

  async updateAdminLlmProvider(id: string, data: UpdateLlmProviderRequest): Promise<LlmProviderResponse> {
    return httpClient.patch<LlmProviderResponse>(`${BASE}/llm/providers/${id}`, data);
  },

  // 400 while a purpose chain still references the provider.
  async deleteAdminLlmProvider(id: string): Promise<void> {
    return httpClient.delete<void>(`${BASE}/llm/providers/${id}`);
  },

  async refreshAdminLlmProviderModels(id: string): Promise<RefreshModelsResponse> {
    return httpClient.post<RefreshModelsResponse>(`${BASE}/llm/providers/${id}/refresh-models`, {});
  },

  // --- Model prices ---

  async getAdminLlmModels(params?: {
    providerId?: string;
    search?: string;
    page?: number;
    size?: number;
  }): Promise<PagedResponse<ModelPriceResponse>> {
    const query = buildPagedQuery(
      { providerId: params?.providerId, search: params?.search },
      params,
    );
    return httpClient.get<PagedResponse<ModelPriceResponse>>(`${BASE}/llm/models/?${query}`);
  },

  async getAdminLlmProviderModels(
    providerId: string,
    params?: { search?: string; page?: number; size?: number },
  ): Promise<PagedResponse<ModelPriceResponse>> {
    const query = buildPagedQuery({ search: params?.search }, params);
    return httpClient.get<PagedResponse<ModelPriceResponse>>(
      `${BASE}/llm/providers/${providerId}/models/?${query}`,
    );
  },

  // The whole set on every call: null inherits, 0 is free.
  async updateAdminLlmModelPrices(
    providerId: string,
    rowId: string,
    data: UpdateModelPricesRequest,
  ): Promise<ModelPriceResponse> {
    return httpClient.put<ModelPriceResponse>(
      `${BASE}/llm/providers/${providerId}/models/${rowId}`,
      data,
    );
  },

  // Back to the provider's saved listing; irreversible.
  async resetAdminLlmModelPrices(providerId: string, rowId: string): Promise<void> {
    return httpClient.delete<void>(`${BASE}/llm/providers/${providerId}/models/${rowId}`);
  },

  // --- Purpose chains ---

  async getAdminLlmPurposes(): Promise<PlatformLlmEntryResponse[]> {
    return httpClient.get<PlatformLlmEntryResponse[]>(`${BASE}/llm/purposes/`);
  },

  async updateAdminLlmPurposes(
    purpose: AgentLlmPurpose,
    data: PlatformLlmBindingsRequest,
  ): Promise<PlatformLlmEntryResponse[]> {
    return httpClient.put<PlatformLlmEntryResponse[]>(
      `${BASE}/llm/purposes/${encodeURIComponent(purpose)}`,
      data,
    );
  },

  async deleteAdminLlmPurposes(purpose: AgentLlmPurpose): Promise<void> {
    return httpClient.delete<void>(`${BASE}/llm/purposes/${encodeURIComponent(purpose)}`);
  },

  // --- Purpose limits ---

  async getAdminPurposeQuotas(purpose: AgentLlmPurpose): Promise<PurposeQuotaResponse[]> {
    return httpClient.get<PurposeQuotaResponse[]>(
      `${BASE}/llm/purposes/${encodeURIComponent(purpose)}/quotas/`,
    );
  },

  async updateAdminPurposeQuotas(
    purpose: AgentLlmPurpose,
    data: UpdatePurposeQuotasRequest,
  ): Promise<PurposeQuotaResponse[]> {
    return httpClient.put<PurposeQuotaResponse[]>(
      `${BASE}/llm/purposes/${encodeURIComponent(purpose)}/quotas/`,
      data,
    );
  },

  async deleteAdminPurposeQuotas(purpose: AgentLlmPurpose): Promise<void> {
    return httpClient.delete<void>(
      `${BASE}/llm/purposes/${encodeURIComponent(purpose)}/quotas/`,
    );
  },

  // --- Model fallbacks ---

  async getAdminModelDefaults(params?: {
    search?: string;
    page?: number;
    size?: number;
  }): Promise<PagedResponse<ModelDefaultResponse>> {
    const query = buildPagedQuery({ search: params?.search }, params);
    return httpClient.get<PagedResponse<ModelDefaultResponse>>(
      `${BASE}/llm/default-models/?${query}`,
    );
  },

  async createAdminModelDefault(data: CreateModelDefaultRequest): Promise<ModelDefaultResponse> {
    return httpClient.post<ModelDefaultResponse>(`${BASE}/llm/default-models/`, data);
  },

  async updateAdminModelDefault(
    rowId: string,
    data: UpdateModelDefaultRequest,
  ): Promise<ModelDefaultResponse> {
    return httpClient.put<ModelDefaultResponse>(`${BASE}/llm/default-models/${rowId}`, data);
  },

  // Restores capabilities and prices from the snapshot and clears `manual`.
  async resetAdminModelDefault(rowId: string): Promise<ModelDefaultResponse> {
    return httpClient.post<ModelDefaultResponse>(`${BASE}/llm/default-models/${rowId}/reset`, {});
  },

  async deleteAdminModelDefault(rowId: string): Promise<void> {
    return httpClient.delete<void>(`${BASE}/llm/default-models/${rowId}`);
  },

  // --- Tool tariffs ---

  async getAdminToolTariffs(params?: { connectorCode?: string }): Promise<ToolTariffResponse[]> {
    const filter = params?.connectorCode
      ? `?connectorCode=${encodeURIComponent(params.connectorCode)}`
      : '';
    return httpClient.get<ToolTariffResponse[]>(`${BASE}/tool-tariffs/${filter}`);
  },

  async updateAdminToolTariff(
    connectorCode: string,
    toolName: string,
    data: UpdateToolTariffRequest,
  ): Promise<ToolTariffResponse> {
    return httpClient.put<ToolTariffResponse>(
      `${BASE}/tool-tariffs/${encodeURIComponent(connectorCode)}/${encodeURIComponent(toolName)}`,
      data,
    );
  },

  async deleteAdminToolTariff(connectorCode: string, toolName: string): Promise<void> {
    return httpClient.delete<void>(
      `${BASE}/tool-tariffs/${encodeURIComponent(connectorCode)}/${encodeURIComponent(toolName)}`,
    );
  },
};
