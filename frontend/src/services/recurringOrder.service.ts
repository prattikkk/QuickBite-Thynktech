import api from './api';
import type {
  RecurringOrderDTO,
  RecurringOrderCreateRequest,
} from '../types/order.types';

/**
 * Service for recurring / weekly orders (Feature 3.3).
 */
export const recurringOrderService = {
  /** Create a new recurring order schedule. */
  create(data: RecurringOrderCreateRequest): Promise<RecurringOrderDTO> {
    return api.post('/recurring-orders', data);
  },

  /** List current user's recurring orders. */
  list(): Promise<RecurringOrderDTO[]> {
    return api.get('/recurring-orders');
  },

  /** Get a single recurring order by ID. */
  getById(id: string): Promise<RecurringOrderDTO> {
    return api.get(`/recurring-orders/${id}`);
  },

  /** Update a recurring order. */
  update(id: string, data: RecurringOrderCreateRequest): Promise<RecurringOrderDTO> {
    return api.put(`/recurring-orders/${id}`, data);
  },

  /** Toggle pause/resume. */
  toggle(id: string): Promise<RecurringOrderDTO> {
    return api.put(`/recurring-orders/${id}/toggle`, {});
  },

  /** Delete a recurring order. */
  delete(id: string): Promise<void> {
    return api.delete(`/recurring-orders/${id}`);
  },
};

export default recurringOrderService;
