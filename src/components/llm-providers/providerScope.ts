import apiService from '@/services/api';
import type { LlmProviderResponse, RefreshModelsResponse, UpdateLlmProviderRequest } from '@/types';

// Platform rows live under the canonical admin paths; personal rows under the
// user endpoints. Everything else about the two is identical.
export function updateProvider(
  provider: LlmProviderResponse,
  body: UpdateLlmProviderRequest,
): Promise<LlmProviderResponse> {
  return provider.platform
    ? apiService.updateAdminLlmProvider(provider.id, body)
    : apiService.updateLlmProvider(provider.id, body);
}

export function deleteProvider(provider: LlmProviderResponse): Promise<void> {
  return provider.platform
    ? apiService.deleteAdminLlmProvider(provider.id)
    : apiService.deleteLlmProvider(provider.id);
}

export function refreshProviderModels(provider: LlmProviderResponse): Promise<RefreshModelsResponse> {
  return provider.platform
    ? apiService.refreshAdminLlmProviderModels(provider.id)
    : apiService.refreshLlmProviderModels(provider.id);
}
