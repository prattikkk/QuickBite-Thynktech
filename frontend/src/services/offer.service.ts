/**
 * Offer service — vendor offers / deals
 */

import api from './api';
import { VendorOfferDTO, VendorOfferCreateRequest } from '../types';

export const offerService = {
  /** Get all active offers */
  getActiveOffers: async (): Promise<VendorOfferDTO[]> => {
    const res = await api.get<any, any>('/offers');
    return Array.isArray(res) ? res : [];
  },

  /** Get offers for a specific vendor */
  getVendorOffers: async (vendorId: string): Promise<VendorOfferDTO[]> => {
    const res = await api.get<any, any>(`/offers/vendor/${vendorId}`);
    return Array.isArray(res) ? res : [];
  },

  // ── Vendor CRUD ─────────────────────────────────────────────────────

  /** Get my offers (vendor) */
  getMyOffers: async (): Promise<VendorOfferDTO[]> => {
    const res = await api.get<any, any>('/offers/my');
    return Array.isArray(res) ? res : [];
  },

  /** Create offer */
  create: async (data: VendorOfferCreateRequest): Promise<VendorOfferDTO> => {
    return api.post<any, VendorOfferDTO>('/offers/my', data);
  },

  /** Update offer */
  update: async (offerId: string, data: VendorOfferCreateRequest): Promise<VendorOfferDTO> => {
    return api.put<any, VendorOfferDTO>(`/offers/${offerId}`, data);
  },

  /** Delete offer */
  remove: async (offerId: string): Promise<void> => {
    await api.delete(`/offers/${offerId}`);
  },
};

export default offerService;
