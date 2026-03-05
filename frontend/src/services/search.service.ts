/**
 * Search service — suggestions + recent search history
 */

import api from './api';
import { SearchSuggestions } from '../types';

export const searchService = {
  /** Get typeahead suggestions */
  getSuggestions: async (q: string): Promise<SearchSuggestions> => {
    const res = await api.get<any, any>('/search/suggestions', { params: { q } });
    return res ?? { vendors: [], dishes: [], cuisines: [] };
  },

  /** Get recent searches */
  getRecentSearches: async (): Promise<string[]> => {
    const res = await api.get<any, any>('/search/recent');
    return Array.isArray(res) ? res : [];
  },

  /** Save search query */
  saveSearch: async (query: string): Promise<void> => {
    await api.post('/search/recent', { query });
  },

  /** Clear search history */
  clearHistory: async (): Promise<void> => {
    await api.delete('/search/recent');
  },
};

export default searchService;
