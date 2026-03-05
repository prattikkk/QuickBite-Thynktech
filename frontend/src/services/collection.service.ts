/**
 * Collection service — curated vendor collections
 */

import api from './api';
import { CollectionDTO, CollectionCreateRequest, VendorDTO } from '../types';

export const collectionService = {
  /** Get all active collections */
  getCollections: async (): Promise<CollectionDTO[]> => {
    const res = await api.get<any, any>('/collections');
    return Array.isArray(res) ? res : [];
  },

  /** Get collection by slug */
  getBySlug: async (slug: string): Promise<CollectionDTO> => {
    return api.get<any, CollectionDTO>(`/collections/${slug}`);
  },

  /** Get vendors in a collection */
  getCollectionVendors: async (slug: string): Promise<VendorDTO[]> => {
    const res = await api.get<any, any>(`/collections/${slug}/vendors`);
    return Array.isArray(res) ? res : [];
  },

  // ── Admin CRUD ──────────────────────────────────────────────────────

  /** List all collections (admin) */
  getAllAdmin: async (): Promise<CollectionDTO[]> => {
    const res = await api.get<any, any>('/admin/collections');
    return Array.isArray(res) ? res : [];
  },

  /** Create collection */
  create: async (data: CollectionCreateRequest): Promise<CollectionDTO> => {
    return api.post<any, CollectionDTO>('/admin/collections', data);
  },

  /** Update collection */
  update: async (id: string, data: CollectionCreateRequest): Promise<CollectionDTO> => {
    return api.put<any, CollectionDTO>(`/admin/collections/${id}`, data);
  },

  /** Delete collection */
  remove: async (id: string): Promise<void> => {
    await api.delete(`/admin/collections/${id}`);
  },
};

export default collectionService;
