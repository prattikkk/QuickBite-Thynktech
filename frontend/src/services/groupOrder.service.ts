import api from './api';
import type {
  GroupOrderDTO,
  GroupOrderCreateRequest,
  GroupOrderItemCreateRequest,
} from '../types/order.types';

/**
 * Service for group ordering (Feature 3.1).
 */
export const groupOrderService = {
  /** Host creates a new group order session. */
  create(data: GroupOrderCreateRequest): Promise<GroupOrderDTO> {
    return api.post('/group-orders', data);
  },

  /** Get group order by share code (for joining). */
  getByShareCode(shareCode: string): Promise<GroupOrderDTO> {
    return api.get(`/group-orders/code/${shareCode}`);
  },

  /** Get group order by ID. */
  getById(id: string): Promise<GroupOrderDTO> {
    return api.get(`/group-orders/${id}`);
  },

  /** List current user's group orders. */
  getMine(): Promise<GroupOrderDTO[]> {
    return api.get('/group-orders/mine');
  },

  /** Participant adds an item to the group basket. */
  addItem(shareCode: string, data: GroupOrderItemCreateRequest): Promise<GroupOrderDTO> {
    return api.post(`/group-orders/code/${shareCode}/items`, data);
  },

  /** Remove an item (own or host can remove any). */
  removeItem(shareCode: string, itemId: string): Promise<GroupOrderDTO> {
    return api.delete(`/group-orders/code/${shareCode}/items/${itemId}`);
  },

  /** Host locks the basket (no more edits). */
  lock(id: string): Promise<GroupOrderDTO> {
    return api.put(`/group-orders/${id}/lock`, {});
  },

  /** Host cancels the group order. */
  cancel(id: string): Promise<GroupOrderDTO> {
    return api.put(`/group-orders/${id}/cancel`, {});
  },
};

export default groupOrderService;
