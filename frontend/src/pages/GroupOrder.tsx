/**
 * Group Order page — Create, join, and manage group orders (Phase 3.1)
 * Share a link with friends to build a shared basket from one restaurant.
 */

import { useState, useEffect, useCallback } from 'react';
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom';
import { groupOrderService } from '../services/groupOrder.service';
import { vendorService } from '../services';
import { useAuthStore, useToastStore, useCartStore } from '../store';
import { GroupOrderDTO, MenuItemDTO } from '../types';
import { LoadingSpinner } from '../components';
import { formatCurrencyCompact } from '../utils';

/** WebSocket subscription for real-time group updates */
function useGroupOrderWebSocket(shareCode: string | null, onUpdate: (data: GroupOrderDTO) => void) {
  useEffect(() => {
    if (!shareCode) return;
    // Simple polling fallback (WebSocket integration can be added later)
    const interval = setInterval(async () => {
      try {
        const data = await groupOrderService.getByShareCode(shareCode);
        onUpdate(data);
      } catch { /* ignore */ }
    }, 5000);
    return () => clearInterval(interval);
  }, [shareCode, onUpdate]);
}

export default function GroupOrder() {
  const { shareCode } = useParams<{ shareCode?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const { success, error: showError } = useToastStore();

  const [groupOrder, setGroupOrder] = useState<GroupOrderDTO | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItemDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [addingItemId, setAddingItemId] = useState<string | null>(null);

  // For creating new group order
  const vendorIdParam = searchParams.get('vendorId');

  const handleUpdate = useCallback((data: GroupOrderDTO) => {
    setGroupOrder(data);
  }, []);

  useGroupOrderWebSocket(groupOrder?.shareCode || null, handleUpdate);

  // Load or create group order
  useEffect(() => {
    if (shareCode) {
      loadGroupOrder(shareCode);
    } else if (vendorIdParam) {
      createGroupOrder(vendorIdParam);
    } else {
      setLoading(false);
    }
  }, [shareCode, vendorIdParam]);

  // Load menu items when vendor is known
  useEffect(() => {
    if (groupOrder?.vendorId) {
      vendorService.getVendorMenu(groupOrder.vendorId)
        .then(setMenuItems)
        .catch(() => setMenuItems([]));
    }
  }, [groupOrder?.vendorId]);

  const loadGroupOrder = async (code: string) => {
    try {
      setLoading(true);
      const data = await groupOrderService.getByShareCode(code);
      setGroupOrder(data);
    } catch (err: any) {
      showError(err.message || 'Failed to load group order');
    } finally {
      setLoading(false);
    }
  };

  const createGroupOrder = async (vendorId: string) => {
    try {
      setCreating(true);
      const data = await groupOrderService.create({ vendorId, expiryMinutes: 60 });
      setGroupOrder(data);
      // Update URL to include share code
      navigate(`/group-order/${data.shareCode}`, { replace: true });
      success('Group order created! Share the code with friends.');
    } catch (err: any) {
      showError(err.message || 'Failed to create group order');
    } finally {
      setCreating(false);
      setLoading(false);
    }
  };

  const handleAddItem = async (menuItemId: string, quantity = 1) => {
    if (!groupOrder) return;
    try {
      setAddingItemId(menuItemId);
      const updated = await groupOrderService.addItem(groupOrder.shareCode, { menuItemId, quantity });
      setGroupOrder(updated);
      success('Item added!');
    } catch (err: any) {
      showError(err.message || 'Failed to add item');
    } finally {
      setAddingItemId(null);
    }
  };

  const handleRemoveItem = async (itemId: string) => {
    if (!groupOrder) return;
    try {
      const updated = await groupOrderService.removeItem(groupOrder.shareCode, itemId);
      setGroupOrder(updated);
    } catch (err: any) {
      showError(err.message || 'Failed to remove item');
    }
  };

  const handleLock = async () => {
    if (!groupOrder) return;
    try {
      const updated = await groupOrderService.lock(groupOrder.id);
      setGroupOrder(updated);
      success('Basket locked! Proceed to checkout.');
    } catch (err: any) {
      showError(err.message || 'Failed to lock basket');
    }
  };

  const handleCancel = async () => {
    if (!groupOrder) return;
    try {
      const updated = await groupOrderService.cancel(groupOrder.id);
      setGroupOrder(updated);
      success('Group order cancelled');
    } catch (err: any) {
      showError(err.message || 'Failed to cancel');
    }
  };

  const handleProceedToCheckout = () => {
    if (!groupOrder) return;
    // Transfer group order items into the cart store
    const cartStore = useCartStore.getState();
    cartStore.clearCart();
    // Build cart items from group order items
    for (const item of groupOrder.items) {
      const cartItem = {
        menuItemId: item.menuItemId,
        menuItemName: item.menuItemName,
        vendorId: groupOrder.vendorId,
        vendorName: groupOrder.vendorName,
        priceCents: item.priceCents,
        quantity: item.quantity,
      };
      // Use forceAddItem for the first, addItem for rest (same vendor)
      if (cartStore.items.length === 0 && useCartStore.getState().vendorId === null) {
        cartStore.forceAddItem(cartItem);
      } else {
        cartStore.addItem(cartItem);
      }
    }
    navigate(`/checkout?groupOrderId=${groupOrder.id}`);
  };

  const copyShareLink = () => {
    if (!groupOrder) return;
    const url = `${window.location.origin}/group-order/${groupOrder.shareCode}`;
    navigator.clipboard.writeText(url).then(() => success('Link copied!')).catch(() => showError('Failed to copy'));
  };

  const isHost = user?.id === groupOrder?.hostUserId;
  const isOpen = groupOrder?.status === 'OPEN';
  const isLocked = groupOrder?.status === 'LOCKED';

  if (loading || creating) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!groupOrder) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center px-4">
        <div className="text-center">
          <div className="text-5xl mb-4">👥</div>
          <h2 className="text-2xl font-bold text-charcoal mb-2">Group Order</h2>
          <p className="text-gray-400 mb-6">No group order found. Start one from a restaurant page!</p>
          <Link to="/vendors" className="inline-block px-8 py-3 bg-primary-500 text-white rounded-full hover:bg-primary-600 transition-colors font-semibold">
            Browse Restaurants
          </Link>
        </div>
      </div>
    );
  }

  // Group by category for the menu
  const menuByCategory = menuItems.reduce((acc, item) => {
    const cat = item.category || 'Other';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(item);
    return acc;
  }, {} as Record<string, MenuItemDTO[]>);

  return (
    <div className="min-h-screen bg-surface pb-20 md:pb-8">
      <div className="max-w-4xl mx-auto px-4 pt-6">

        {/* Header */}
        <div className="bg-gradient-to-r from-violet-500 to-purple-600 rounded-2xl p-6 text-white mb-6">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <span className="text-3xl">👥</span>
              <div>
                <h1 className="text-2xl font-extrabold">Group Order</h1>
                <p className="opacity-80 text-sm">{groupOrder.vendorName}</p>
              </div>
            </div>

            {/* Status badge */}
            <span className={`px-3 py-1 rounded-full text-xs font-bold ${
              groupOrder.status === 'OPEN' ? 'bg-white/20' :
              groupOrder.status === 'LOCKED' ? 'bg-yellow-400/30 text-yellow-100' :
              groupOrder.status === 'SUBMITTED' ? 'bg-green-400/30 text-green-100' :
              'bg-red-400/30 text-red-100'
            }`}>
              {groupOrder.status}
            </span>
          </div>

          {/* Share code & link */}
          <div className="flex items-center gap-3 bg-white/10 rounded-xl p-3">
            <div className="flex-1">
              <p className="text-xs opacity-70">Share code</p>
              <p className="font-mono text-2xl font-bold tracking-wider">{groupOrder.shareCode}</p>
            </div>
            <button
              onClick={copyShareLink}
              className="px-4 py-2 bg-white/20 hover:bg-white/30 rounded-xl text-sm font-semibold transition-colors"
            >
              📋 Copy Link
            </button>
          </div>

          <p className="text-xs opacity-60 mt-2">
            Hosted by {groupOrder.hostName} · Expires {new Date(groupOrder.expiresAt).toLocaleTimeString()}
          </p>
        </div>

        {/* Participants Summary */}
        <div className="bg-white rounded-2xl shadow-sm p-5 mb-4">
          <h2 className="font-bold text-charcoal mb-3">
            Participants ({groupOrder.participants.length})
          </h2>
          <div className="space-y-2">
            {groupOrder.participants.map((p) => (
              <div key={p.userId} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center text-sm font-bold text-primary-600">
                    {p.userName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <span className="font-medium text-charcoal text-sm">{p.userName}</span>
                    {p.userId === groupOrder.hostUserId && (
                      <span className="ml-2 text-[10px] bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full font-bold">HOST</span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs text-gray-400">{p.itemCount} item{p.itemCount !== 1 ? 's' : ''}</span>
                  <span className="ml-2 font-semibold text-sm text-charcoal">{formatCurrencyCompact(p.subtotalCents)}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Total */}
          <div className="mt-3 pt-3 border-t border-gray-100 flex justify-between">
            <span className="font-bold text-charcoal">Total</span>
            <span className="font-bold text-lg text-primary-500">{formatCurrencyCompact(groupOrder.totalCents)}</span>
          </div>
        </div>

        {/* Items in basket */}
        {groupOrder.items.length > 0 && (
          <div className="bg-white rounded-2xl shadow-sm p-5 mb-4">
            <h2 className="font-bold text-charcoal mb-3">Basket ({groupOrder.itemCount} items)</h2>
            <div className="divide-y divide-gray-50">
              {groupOrder.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between py-3">
                  <div className="flex-1">
                    <p className="font-medium text-sm text-charcoal">{item.menuItemName}</p>
                    <p className="text-xs text-gray-400">
                      by {item.userName} · x{item.quantity}
                      {item.specialInstructions && <span className="italic"> — {item.specialInstructions}</span>}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-sm">{formatCurrencyCompact(item.totalCents)}</span>
                    {isOpen && (item.userId === user?.id || isHost) && (
                      <button
                        onClick={() => handleRemoveItem(item.id)}
                        className="text-xs text-red-400 hover:text-red-500 font-medium"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Host controls */}
        {isHost && isOpen && (
          <div className="flex gap-3 mb-6">
            <button
              onClick={handleLock}
              disabled={groupOrder.items.length === 0}
              className="flex-1 bg-primary-500 text-white py-3 rounded-2xl font-bold hover:bg-primary-600 disabled:opacity-50 transition-colors"
            >
              🔒 Lock Basket
            </button>
            <button
              onClick={handleCancel}
              className="px-6 py-3 border-2 border-red-200 text-red-500 rounded-2xl font-semibold hover:bg-red-50 transition-colors"
            >
              Cancel
            </button>
          </div>
        )}

        {/* Host: proceed to checkout when locked */}
        {isHost && isLocked && (
          <div className="mb-6">
            <button
              onClick={handleProceedToCheckout}
              className="block w-full text-center bg-primary-500 text-white py-4 rounded-2xl font-bold hover:bg-primary-600 transition-colors shadow-lg shadow-primary-500/20"
            >
              Proceed to Checkout · {formatCurrencyCompact(groupOrder.totalCents)}
            </button>
          </div>
        )}

        {/* Menu Items — only show when OPEN */}
        {isOpen && (
          <div className="mt-6">
            <h2 className="text-xl font-extrabold text-charcoal mb-4">Add Items</h2>

            {Object.entries(menuByCategory).map(([category, catItems]) => (
              <div key={category} className="mb-6">
                <h3 className="text-sm font-bold text-charcoal/50 uppercase tracking-wider mb-3">{category}</h3>
                <div className="space-y-2">
                  {catItems.map((item) => (
                    <div key={item.id} className="bg-white rounded-xl p-4 flex items-center justify-between shadow-sm">
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-sm text-charcoal truncate">{item.name}</h4>
                        {item.description && <p className="text-xs text-gray-400 line-clamp-1">{item.description}</p>}
                        <p className="text-primary-500 font-bold text-sm mt-1">{formatCurrencyCompact(item.priceCents)}</p>
                      </div>
                      <button
                        onClick={() => handleAddItem(item.id!)}
                        disabled={addingItemId === item.id}
                        className="ml-3 px-4 py-2 bg-primary-50 text-primary-600 rounded-xl font-semibold text-sm hover:bg-primary-100 disabled:opacity-50 transition-colors"
                      >
                        {addingItemId === item.id ? '...' : '+ Add'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}

            {menuItems.length === 0 && (
              <p className="text-gray-400 text-center py-8">Loading menu...</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
