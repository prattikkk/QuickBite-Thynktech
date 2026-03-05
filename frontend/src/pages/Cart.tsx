/**
 * Cart page – Deliveroo basket style
 */

import { Link, useNavigate } from 'react-router-dom';
import { useCartStore } from '../store';
import { formatCurrencyCompact } from '../utils';

export default function Cart() {
  const navigate = useNavigate();
  const { items, removeItem, updateQuantity, updateItemNote, clearCart, getSubtotalCents } = useCartStore();

  const subtotal = getSubtotalCents();
  const deliveryFee = 5000;
  const tax = Math.round(subtotal * 0.05);
  const total = subtotal + deliveryFee + tax;

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center px-4 pb-20">
        <div className="text-center">
          <div className="w-24 h-24 mx-auto bg-gray-100 rounded-full flex items-center justify-center mb-6">
            <svg className="h-12 w-12 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-charcoal mb-2">Your basket is empty</h2>
          <p className="text-gray-400 mb-6">Add items from restaurants to get started</p>
          <Link
            to="/vendors"
            className="inline-block px-8 py-3 bg-primary-500 text-white rounded-full hover:bg-primary-600 transition-colors font-semibold"
          >
            Browse Restaurants
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface pb-20 md:pb-8">
      <div className="max-w-3xl mx-auto px-4 pt-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(-1)}
              className="w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-sm hover:bg-gray-50 transition-colors"
              aria-label="Go back"
            >
              <svg className="w-5 h-5 text-charcoal" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <h1 className="text-2xl font-extrabold text-charcoal">Your Basket</h1>
          </div>
          <button
            onClick={clearCart}
            className="text-sm text-red-500 hover:text-red-600 font-semibold transition-colors"
          >
            Clear all
          </button>
        </div>

        {/* Restaurant tag */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden mb-4">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
            <div className="w-8 h-8 bg-primary-50 rounded-lg flex items-center justify-center">
              <svg className="w-4 h-4 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
            </div>
            <span className="font-bold text-charcoal">{items[0].vendorName}</span>
          </div>

          {/* Cart items */}
          <div className="divide-y divide-gray-100">
            {items.map((item) => (
              <div key={item.menuItemId}>
                <div className="px-5 py-4 flex gap-4">
                <div className="w-16 h-16 bg-gray-100 rounded-xl flex-shrink-0 overflow-hidden">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.menuItemName} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-2xl opacity-30">🍽️</div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-charcoal text-sm mb-1">{item.menuItemName}</h3>
                  <p className="text-primary-600 font-bold text-sm">
                    {formatCurrencyCompact(item.priceCents * item.quantity)}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-2 shrink-0">
                  {/* Quantity control */}
                  <div className="flex items-center bg-gray-50 rounded-full">
                    <button
                      onClick={() => updateQuantity(item.menuItemId, item.quantity - 1)}
                      className="w-8 h-8 flex items-center justify-center text-charcoal hover:bg-gray-200 rounded-full transition-colors"
                      aria-label="Decrease quantity"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M20 12H4" />
                      </svg>
                    </button>
                    <span className="w-8 text-center text-sm font-bold text-charcoal">{item.quantity}</span>
                    <button
                      onClick={() => updateQuantity(item.menuItemId, item.quantity + 1)}
                      className="w-8 h-8 flex items-center justify-center text-charcoal hover:bg-gray-200 rounded-full transition-colors"
                      aria-label="Increase quantity"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                      </svg>
                    </button>
                  </div>

                  <button
                    onClick={() => removeItem(item.menuItemId)}
                    className="text-xs text-red-400 hover:text-red-500 font-medium transition-colors"
                  >
                    Remove
                  </button>
                </div>
              </div>

              {/* Per-item note (Phase 3.6) */}
              <div className="px-5 pb-3 -mt-2">
                <input
                  type="text"
                  value={item.itemNote || ''}
                  onChange={(e) => updateItemNote(item.menuItemId, e.target.value)}
                  placeholder="Add a note (e.g., no onions, extra spicy)..."
                  className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary-400 text-charcoal/70 placeholder-gray-300"
                />
              </div>
              </div>
            ))}
          </div>
        </div>

        {/* Add more items link */}
        <Link
          to="/vendors"
          className="flex items-center gap-2 text-sm text-primary-600 hover:text-primary-700 font-semibold mb-4 px-1"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Add more items
        </Link>

        {/* Order Summary */}
        <div className="bg-white rounded-2xl shadow-sm p-5 mb-4">
          <h2 className="text-base font-bold text-charcoal mb-4">Order Summary</h2>

          <div className="space-y-3 text-sm">
            <div className="flex justify-between text-gray-500">
              <span>Subtotal</span>
              <span className="font-medium text-charcoal">{formatCurrencyCompact(subtotal)}</span>
            </div>
            <div className="flex justify-between text-gray-500">
              <span>Delivery fee</span>
              <span className="font-medium text-charcoal">{formatCurrencyCompact(deliveryFee)}</span>
            </div>
            <div className="flex justify-between text-gray-500">
              <span>Service tax (5%)</span>
              <span className="font-medium text-charcoal">{formatCurrencyCompact(tax)}</span>
            </div>
            <div className="border-t border-gray-100 pt-3 flex justify-between">
              <span className="font-bold text-charcoal">Total</span>
              <span className="font-bold text-charcoal text-lg">{formatCurrencyCompact(total)}</span>
            </div>
          </div>
        </div>

        {/* Checkout button */}
        <button
          onClick={() => navigate('/checkout')}
          className="w-full bg-primary-500 text-white py-4 rounded-2xl hover:bg-primary-600 transition-colors font-bold text-lg shadow-lg shadow-primary-500/20"
        >
          Go to Checkout · {formatCurrencyCompact(total)}
        </button>
      </div>
    </div>
  );
}
