/**
 * CartDrawer – Deliveroo-style slide-in cart panel
 * Opens from the right side as an overlay drawer instead of navigating to /cart
 */

import { Fragment } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCartStore } from '../store';
import { formatCurrencyCompact } from '../utils';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
}

export default function CartDrawer({ open, onClose }: CartDrawerProps) {
  const navigate = useNavigate();
  const { items, removeItem, updateQuantity, clearCart, getSubtotalCents } = useCartStore();

  const subtotal = getSubtotalCents();
  const deliveryFee = 5000; // ₹50
  const tax = Math.round(subtotal * 0.05);
  const freeDeliveryThreshold = 50000; // ₹500
  const amountToFreeDelivery = freeDeliveryThreshold - subtotal;
  const hasFreeDelivery = subtotal >= freeDeliveryThreshold;
  const effectiveDeliveryFee = hasFreeDelivery ? 0 : deliveryFee;
  const effectiveTotal = subtotal + effectiveDeliveryFee + tax;

  const handleCheckout = () => {
    onClose();
    navigate('/checkout');
  };

  return (
    <Fragment>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/50 backdrop-blur-sm z-50 transition-opacity duration-300 ${
          open ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
      />

      {/* Drawer panel */}
      <div
        className={`fixed top-0 right-0 h-full w-full max-w-md bg-white z-50 shadow-2xl transform transition-transform duration-300 ease-out flex flex-col ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-primary-50 rounded-xl flex items-center justify-center">
              <svg className="w-5 h-5 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
            <h2 className="text-lg font-extrabold text-charcoal">Your Basket</h2>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors"
            aria-label="Close basket"
          >
            <svg className="w-5 h-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {items.length === 0 ? (
          /* Empty state */
          <div className="flex-1 flex items-center justify-center px-6">
            <div className="text-center">
              <div className="w-20 h-20 mx-auto bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <svg className="w-10 h-10 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-charcoal mb-1">Your basket is empty</h3>
              <p className="text-sm text-gray-400 mb-5">Add items from a restaurant to get started</p>
              <Link
                to="/vendors"
                onClick={onClose}
                className="inline-block px-6 py-2.5 bg-primary-500 text-white rounded-full text-sm font-semibold hover:bg-primary-600 transition-colors"
              >
                Browse restaurants
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Restaurant name */}
            <div className="px-5 py-3 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xl">🏪</span>
                <span className="font-bold text-charcoal text-sm">{items[0].vendorName}</span>
              </div>
              <button
                onClick={clearCart}
                className="text-xs text-red-500 hover:text-red-600 font-semibold"
              >
                Clear all
              </button>
            </div>

            {/* Free delivery progress bar */}
            {!hasFreeDelivery && (
              <div className="px-5 py-3 bg-green-50 border-b border-green-100">
                <div className="flex items-center gap-2 mb-1.5">
                  <svg className="w-4 h-4 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-xs font-semibold text-green-700">
                    Add {formatCurrencyCompact(amountToFreeDelivery)} more for free delivery
                  </span>
                </div>
                <div className="h-1.5 bg-green-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-green-500 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min((subtotal / freeDeliveryThreshold) * 100, 100)}%` }}
                  />
                </div>
              </div>
            )}
            {hasFreeDelivery && (
              <div className="px-5 py-2.5 bg-green-50 border-b border-green-100 flex items-center gap-2">
                <span className="text-lg">🎉</span>
                <span className="text-xs font-bold text-green-700">You've got free delivery!</span>
              </div>
            )}

            {/* Items list */}
            <div className="flex-1 overflow-y-auto">
              <div className="divide-y divide-gray-100">
                {items.map((item) => (
                  <div key={item.menuItemId} className="px-5 py-3 flex gap-3">
                    <div className="w-14 h-14 bg-gray-100 rounded-xl overflow-hidden flex-shrink-0">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.menuItemName} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xl opacity-30">🍽️</div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-semibold text-charcoal line-clamp-1">{item.menuItemName}</h4>
                      <p className="text-sm font-bold text-primary-600 mt-0.5">
                        {formatCurrencyCompact(item.priceCents * item.quantity)}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <div className="flex items-center bg-gray-50 rounded-full border border-gray-200">
                        <button
                          onClick={() => updateQuantity(item.menuItemId, item.quantity - 1)}
                          className="w-7 h-7 flex items-center justify-center text-charcoal hover:bg-gray-200 rounded-full transition-colors"
                          aria-label="Decrease"
                        >
                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M20 12H4" />
                          </svg>
                        </button>
                        <span className="w-6 text-center text-xs font-bold text-charcoal">{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(item.menuItemId, item.quantity + 1)}
                          className="w-7 h-7 flex items-center justify-center text-charcoal hover:bg-gray-200 rounded-full transition-colors"
                          aria-label="Increase"
                        >
                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                          </svg>
                        </button>
                      </div>
                      <button
                        onClick={() => removeItem(item.menuItemId)}
                        className="text-[10px] text-red-400 hover:text-red-500 font-medium"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Summary + CTA */}
            <div className="border-t border-gray-200 bg-white px-5 py-4">
              <div className="space-y-2 text-sm mb-4">
                <div className="flex justify-between text-gray-500">
                  <span>Subtotal</span>
                  <span className="font-medium text-charcoal">{formatCurrencyCompact(subtotal)}</span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>Delivery fee</span>
                  {hasFreeDelivery ? (
                    <span className="font-medium text-green-600">
                      <span className="line-through text-gray-300 mr-1">₹50</span> FREE
                    </span>
                  ) : (
                    <span className="font-medium text-charcoal">{formatCurrencyCompact(effectiveDeliveryFee)}</span>
                  )}
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>Tax (5%)</span>
                  <span className="font-medium text-charcoal">{formatCurrencyCompact(tax)}</span>
                </div>
                <div className="border-t border-gray-100 pt-2 flex justify-between">
                  <span className="font-bold text-charcoal">Total</span>
                  <span className="font-bold text-charcoal text-lg">{formatCurrencyCompact(effectiveTotal)}</span>
                </div>
              </div>
              <button
                onClick={handleCheckout}
                className="w-full bg-primary-500 text-white py-3.5 rounded-2xl hover:bg-primary-600 transition-colors font-bold text-base shadow-lg shadow-primary-500/20"
              >
                Go to Checkout · {formatCurrencyCompact(effectiveTotal)}
              </button>
            </div>
          </>
        )}
      </div>
    </Fragment>
  );
}
