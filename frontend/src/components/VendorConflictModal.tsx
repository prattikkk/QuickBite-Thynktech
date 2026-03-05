/**
 * VendorConflictModal – Deliveroo-style warning when adding items from a different restaurant
 * Listens for 'cart:vendor-conflict' custom events dispatched by cartStore
 */

import { useState, useEffect, useCallback } from 'react';
import { useCartStore } from '../store';
import { CartItem } from '../types';

interface ConflictData {
  currentVendor: string;
  newVendor: string;
  pendingItem: Omit<CartItem, 'quantity'>;
}

export default function VendorConflictModal() {
  const [conflict, setConflict] = useState<ConflictData | null>(null);
  const forceAddItem = useCartStore((s) => s.forceAddItem);

  const handleConflict = useCallback((e: Event) => {
    const detail = (e as CustomEvent).detail as ConflictData;
    setConflict(detail);
  }, []);

  useEffect(() => {
    window.addEventListener('cart:vendor-conflict', handleConflict);
    return () => window.removeEventListener('cart:vendor-conflict', handleConflict);
  }, [handleConflict]);

  if (!conflict) return null;

  const handleClear = () => {
    forceAddItem(conflict.pendingItem);
    setConflict(null);
  };

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60]" onClick={() => setConflict(null)} />

      {/* Modal */}
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden animate-scale-in">
          {/* Icon */}
          <div className="flex justify-center pt-6 pb-2">
            <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
          </div>

          <div className="px-6 pb-2 text-center">
            <h3 className="text-lg font-extrabold text-charcoal mb-2">Start a new order?</h3>
            <p className="text-sm text-gray-500 leading-relaxed">
              Your basket contains items from <span className="font-bold text-charcoal">{conflict.currentVendor}</span>. Adding items from{' '}
              <span className="font-bold text-charcoal">{conflict.newVendor}</span> will clear your current basket.
            </p>
          </div>

          <div className="p-4 space-y-2">
            <button
              onClick={handleClear}
              className="w-full py-3 bg-primary-500 text-white rounded-xl font-bold hover:bg-primary-600 transition-colors"
            >
              Start new order
            </button>
            <button
              onClick={() => setConflict(null)}
              className="w-full py-3 bg-gray-100 text-charcoal rounded-xl font-bold hover:bg-gray-200 transition-colors"
            >
              Keep current basket
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
