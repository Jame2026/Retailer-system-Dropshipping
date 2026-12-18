import apiClient from './api.client.js';
import type { ApiResponse } from '../types/api.types.js';
import type { BrandSettings } from '../../../server/shared/contracts.js';

/** Brand settings (DS-57). */
export const brandService = {
  async get(): Promise<BrandSettings> {
    const res = await apiClient.get<ApiResponse<BrandSettings>>('/api/brand');
    return res.data.data ?? { logoSeason: 'auto' };
  },

  async update(input: BrandSettings): Promise<BrandSettings> {
    const res = await apiClient.put<ApiResponse<BrandSettings>>('/api/admin/brand', input);
    if (!res.data.success || !res.data.data) throw new Error(res.data.error || 'Could not save the logo style');
    return res.data.data;
  },
};
