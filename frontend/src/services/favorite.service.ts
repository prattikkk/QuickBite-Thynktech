/**
 * Favorite service — customer favorite vendors and menu items
 */

import api from './api';
import { FavoriteDTO } from '../types';

export const favoriteService = {
  /** Add vendor to favorites */
  addFavorite: async (vendorId: string): Promise<FavoriteDTO> => {
    return api.post<any, any>(`/favorites/${vendorId}`);
  },

  /** Remove vendor from favorites */
  removeFavorite: async (vendorId: string): Promise<void> => {
    await api.delete(`/favorites/${vendorId}`);
  },

  /** List favorites (optionally filter by type: VENDOR | MENU_ITEM) */
  getFavorites: async (type?: string): Promise<FavoriteDTO[]> => {
    const params = type ? { type } : {};
    const res = await api.get<any, any>('/favorites', { params });
    return Array.isArray(res) ? res : [];
  },

  /** Check if vendor is a favorite */
  isFavorite: async (vendorId: string): Promise<boolean> => {
    const res = await api.get<any, any>(`/favorites/${vendorId}/check`);
    return res?.isFavorite ?? false;
  },

  // ── Menu item favorites (2.6) ──────────────────────────────────────────

  /** Add menu item to favorites */
  addItemFavorite: async (menuItemId: string): Promise<FavoriteDTO> => {
    return api.post<any, any>(`/favorites/items/${menuItemId}`);
  },

  /** Remove menu item from favorites */
  removeItemFavorite: async (menuItemId: string): Promise<void> => {
    await api.delete(`/favorites/items/${menuItemId}`);
  },

  /** Check if menu item is a favorite */
  isItemFavorite: async (menuItemId: string): Promise<boolean> => {
    const res = await api.get<any, any>(`/favorites/items/${menuItemId}/check`);
    return res?.isFavorite ?? false;
  },
};

export default favoriteService;
