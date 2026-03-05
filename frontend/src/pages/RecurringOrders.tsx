/**
 * Recurring Orders management page (Phase 3.3)
 * View, toggle, and delete recurring order schedules.
 */

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { recurringOrderService } from '../services/recurringOrder.service';
import { useToastStore } from '../store';
import { RecurringOrderDTO } from '../types';
import { LoadingSpinner } from '../components';
import { formatCurrencyCompact } from '../utils';

const DAY_LABELS = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function RecurringOrders() {
  const { success, error: showError } = useToastStore();
  const [orders, setOrders] = useState<RecurringOrderDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    try {
      setLoading(true);
      const data = await recurringOrderService.list();
      setOrders(data);
    } catch (err: any) {
      showError(err.message || 'Failed to load recurring orders');
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = async (id: string) => {
    try {
      const updated = await recurringOrderService.toggle(id);
      setOrders((prev) => prev.map((o) => (o.id === id ? updated : o)));
      success(updated.isActive ? 'Recurring order resumed' : 'Recurring order paused');
    } catch (err: any) {
      showError(err.message || 'Failed to toggle');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this recurring order?')) return;
    try {
      await recurringOrderService.delete(id);
      setOrders((prev) => prev.filter((o) => o.id !== id));
      success('Recurring order deleted');
    } catch (err: any) {
      showError(err.message || 'Failed to delete');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface pb-20 md:pb-8">
      <div className="max-w-3xl mx-auto px-4 pt-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-extrabold text-charcoal">Recurring Orders</h1>
          <span className="text-xs text-gray-400">{orders.length} schedule{orders.length !== 1 ? 's' : ''}</span>
        </div>

        {orders.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-5xl mb-4">🔄</div>
            <h2 className="text-xl font-bold text-charcoal mb-2">No recurring orders yet</h2>
            <p className="text-gray-400 mb-6">Set up weekly orders from your favourite restaurants!</p>
            <Link
              to="/vendors"
              className="inline-block px-8 py-3 bg-primary-500 text-white rounded-full hover:bg-primary-600 font-semibold"
            >
              Browse Restaurants
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((ro) => (
              <div key={ro.id} className={`bg-white rounded-2xl shadow-sm p-5 border-l-4 transition-opacity ${
                ro.isActive ? 'border-primary-500' : 'border-gray-300 opacity-60'
              }`}>
                {/* Header */}
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-bold text-charcoal">{ro.vendorName}</h3>
                    <p className="text-xs text-gray-400">
                      {ro.deliveryType === 'PICKUP' ? '🏪 Pickup' : '🛵 Delivery'}
                      {ro.addressLine1 && ` · ${ro.addressLine1}`}
                    </p>
                  </div>
                  {/* Toggle */}
                  <button
                    onClick={() => handleToggle(ro.id)}
                    className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                      ro.isActive ? 'bg-primary-500' : 'bg-gray-300'
                    }`}
                  >
                    <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform shadow ${
                      ro.isActive ? 'translate-x-6' : 'translate-x-1'
                    }`} />
                  </button>
                </div>

                {/* Days & time */}
                <div className="flex items-center gap-2 mb-3">
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                      <span
                        key={d}
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                          ro.daysOfWeek.includes(d)
                            ? 'bg-primary-500 text-white'
                            : 'bg-gray-100 text-gray-300'
                        }`}
                      >
                        {DAY_LABELS[d]}
                      </span>
                    ))}
                  </div>
                  <span className="text-sm font-medium text-charcoal ml-2">@ {ro.timeSlot}</span>
                </div>

                {/* Items */}
                <div className="text-sm text-gray-500 mb-3">
                  {ro.items.map((item, i) => (
                    <span key={item.menuItemId}>
                      {i > 0 && ', '}
                      {item.quantity}× {item.menuItemName}
                    </span>
                  ))}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between pt-2 border-t border-gray-50">
                  <div className="text-xs text-gray-400">
                    {ro.nextTriggerAt ? (
                      <>Next: {new Date(ro.nextTriggerAt).toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' })}</>
                    ) : (
                      <>Paused</>
                    )}
                    {ro.paymentMethod && <span className="ml-2">· {ro.paymentMethod}</span>}
                  </div>
                  <button
                    onClick={() => handleDelete(ro.id)}
                    className="text-xs text-red-400 hover:text-red-500 font-medium transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
