/**
 * Promo code service — validate and manage promo codes
 */

import api from './api';
import { PromoValidateResponse } from '../types';

export const promoService = {
  /** Validate a promo code for a given subtotal */
  validatePromo: async (code: string, subtotalCents: number): Promise<PromoValidateResponse> => {
    return api.get<any, any>('/promos/validate', {
      params: { code, subtotalCents },
    });
  },

  /** List all promo codes (admin) */
  getPromos: async (): Promise<any[]> => {
    const res = await api.get<any, any>('/promos');
    return Array.isArray(res) ? res : res?.content || [];
  },

  /** Get a single promo code by ID */
  getPromo: async (id: string): Promise<any> => {
    return api.get<any, any>(`/promos/${id}`);
  },

  /** Create a new promo code (admin) */
  createPromo: async (data: Record<string, any>): Promise<any> => {
    return api.post<any, any>('/promos', data);
  },

  /** Update a promo code (admin) */
  updatePromo: async (id: string, data: Record<string, any>): Promise<any> => {
    return api.put<any, any>(`/promos/${id}`, data);
  },

  /** Delete a promo code (admin) */
  deletePromo: async (id: string): Promise<void> => {
    await api.delete(`/promos/${id}`);
  },
};

export default promoService;
