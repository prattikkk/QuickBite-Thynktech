/**
 * Checkout page with Razorpay payment integration
 */

import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useCartStore, useToastStore } from '../store';
import { addressService, orderService, promoService, vendorService, subscriptionService } from '../services';
import { groupOrderService } from '../services/groupOrder.service';
import api from '../services/api';
import { AddressDTO, PaymentMethod } from '../types';
import { formatCurrencyCompact } from '../utils';
import { LoadingSpinner, MapAddressPicker } from '../components';
import type { PickedLocation } from '../components/MapAddressPicker';

const RAZORPAY_KEY_ID = import.meta.env.VITE_RAZORPAY_KEY_ID || '';

/** Load Razorpay checkout.js script dynamically */
function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (document.getElementById('razorpay-checkout-js')) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.id = 'razorpay-checkout-js';
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function Checkout() {
  return <CheckoutForm />;
}

const EMPTY_ADDRESS: Omit<AddressDTO, 'id'> = {
  line1: '',
  line2: '',
  city: '',
  state: '',
  postal: '',
  country: 'IN',
};

function CheckoutForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const groupOrderId = searchParams.get('groupOrderId');
  const { items, clearCart, getSubtotalCents } = useCartStore();
  const vendorId = useCartStore((s) => s.vendorId);
  const { success, error: showError } = useToastStore();

  const [addresses, setAddresses] = useState<AddressDTO[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CARD');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Promo code state
  const [promoCode, setPromoCode] = useState('');
  const [promoApplied, setPromoApplied] = useState(false);
  const [promoDiscount, setPromoDiscount] = useState(0);
  const [promoMessage, setPromoMessage] = useState('');
  const [validatingPromo, setValidatingPromo] = useState(false);

  // Scheduled order state
  const [scheduleOrder, setScheduleOrder] = useState(false);
  const [scheduledTime, setScheduledTime] = useState('');

  // Delivery type (PICKUP vs DELIVERY)
  const [deliveryType, setDeliveryType] = useState<'DELIVERY' | 'PICKUP'>('DELIVERY');

  // Pickup time slots (Phase 1.6)
  const [pickupSlots, setPickupSlots] = useState<Array<{ date: string; startTime: string; endTime: string; label: string }>>([]);
  const [selectedPickupSlot, setSelectedPickupSlot] = useState<string | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);

  // Plus subscription free delivery (Phase 1.1)
  const [freeDeliveryEligible, setFreeDeliveryEligible] = useState(false);

  // Gift card balance (Phase 1.2)
  const [giftCardBalance, setGiftCardBalance] = useState(0);
  const [useGiftCard, setUseGiftCard] = useState(false);

  // Inline "Add Address" form state
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [newAddress, setNewAddress] = useState<Omit<AddressDTO, 'id'>>(EMPTY_ADDRESS);
  const [savingAddress, setSavingAddress] = useState(false);
  const [useMapPicker, setUseMapPicker] = useState(true);

  // Out-of-range delivery warning
  const [rangeWarning, setRangeWarning] = useState<string | null>(null);
  const [checkingRange, setCheckingRange] = useState(false);

  // Phase 3.2: Delivery instructions & drop-off preference
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [dropOffPreference, setDropOffPreference] = useState<'MEET_AT_DOOR' | 'LEAVE_AT_DOOR' | 'MEET_OUTSIDE'>('MEET_AT_DOOR');

  // Phase 3.5: Express delivery
  const [deliveryPriority, setDeliveryPriority] = useState<'STANDARD' | 'EXPRESS'>('STANDARD');

  const checkDeliveryRange = useCallback(async (lat: number | undefined, lng: number | undefined) => {
    if (!lat || !lng || !vendorId) {
      setRangeWarning(null);
      return;
    }
    try {
      setCheckingRange(true);
      const res = await api.get<any, any>(`/vendors/${vendorId}/delivery-check?lat=${lat}&lng=${lng}`);
      const data = res?.data ?? res;
      if (!data.vendorLocationSet) {
        setRangeWarning(null);
      } else if (!data.inRange) {
        setRangeWarning(`This address is ${data.distanceKm?.toFixed(1) || '?'} km from the restaurant (max ${data.radiusKm || 10} km). Delivery may not be available.`);
      } else {
        setRangeWarning(null);
      }
    } catch {
      setRangeWarning(null);
    } finally {
      setCheckingRange(false);
    }
  }, [vendorId]);

  // Check range when selected address changes
  useEffect(() => {
    if (deliveryType !== 'DELIVERY' || !selectedAddressId) {
      setRangeWarning(null);
      return;
    }
    const addr = addresses.find((a) => a.id === selectedAddressId);
    if (addr?.lat && addr?.lng) {
      checkDeliveryRange(addr.lat, addr.lng);
    } else {
      setRangeWarning(null);
    }
  }, [selectedAddressId, deliveryType, addresses, checkDeliveryRange]);

  useEffect(() => {
    loadAddresses();
    // Load gift card balance (Phase 1.2)
    subscriptionService.getGiftCardBalance()
      .then(b => setGiftCardBalance(b?.balanceCents || 0))
      .catch(() => {});
  }, []);

  // Check Plus subscription free delivery when subtotal or delivery type changes (Phase 1.1)
  useEffect(() => {
    if (deliveryType === 'PICKUP') {
      setFreeDeliveryEligible(false);
      return;
    }
    const sub = getSubtotalCents();
    subscriptionService.checkFreeDelivery(sub)
      .then(r => setFreeDeliveryEligible(r?.eligible || false))
      .catch(() => setFreeDeliveryEligible(false));
  }, [deliveryType, items]);

  // Load pickup time slots when PICKUP is selected (Phase 1.6)
  useEffect(() => {
    if (deliveryType === 'PICKUP' && vendorId) {
      setLoadingSlots(true);
      vendorService.getPickupSlots(vendorId)
        .then(slots => setPickupSlots(slots))
        .catch(() => setPickupSlots([]))
        .finally(() => setLoadingSlots(false));
    }
  }, [deliveryType, vendorId]);

  useEffect(() => {
    if (items.length === 0) {
      navigate('/cart');
    }
  }, [items]);

  const loadAddresses = async () => {
    try {
      const data = await addressService.getMyAddresses();
      setAddresses(data);
      if (data.length > 0) {
        // Default to the most recently added address (last in the list)
        setSelectedAddressId(data[data.length - 1].id!);
      }
    } catch (err: any) {
      showError(err.message || 'Failed to load addresses');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAddress = async () => {
    if (!newAddress.line1.trim() || !newAddress.city.trim() || !newAddress.state.trim() || !newAddress.postal.trim()) {
      showError('Please fill in all required address fields');
      return;
    }
    try {
      setSavingAddress(true);
      const saved = await addressService.createAddress(newAddress as AddressDTO);
      setAddresses((prev) => [...prev, saved]);
      setSelectedAddressId(saved.id!);
      setShowAddressForm(false);
      setNewAddress(EMPTY_ADDRESS);
      success('Address saved!');
    } catch (err: any) {
      showError(err.message || 'Failed to save address');
    } finally {
      setSavingAddress(false);
    }
  };

  const handleApplyPromo = async () => {
    if (!promoCode.trim()) return;
    try {
      setValidatingPromo(true);
      setPromoMessage('');
      const subtotal = getSubtotalCents();
      const result = await promoService.validatePromo(promoCode.trim(), subtotal);
      if (result.valid) {
        setPromoApplied(true);
        setPromoDiscount(result.discountCents ?? 0);
        setPromoMessage(result.message || 'Promo applied!');
      } else {
        setPromoApplied(false);
        setPromoDiscount(0);
        setPromoMessage(result.message || 'Invalid promo code');
      }
    } catch (err: any) {
      setPromoApplied(false);
      setPromoDiscount(0);
      setPromoMessage(err.message || 'Failed to validate promo');
    } finally {
      setValidatingPromo(false);
    }
  };

  const handleRemovePromo = () => {
    setPromoCode('');
    setPromoApplied(false);
    setPromoDiscount(0);
    setPromoMessage('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (deliveryType === 'DELIVERY' && !selectedAddressId) {
      showError('Please select a delivery address');
      return;
    }

    // Guard: validate Razorpay SDK is available for online payments
    if (paymentMethod === 'CARD' || paymentMethod === 'UPI') {
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        showError('Razorpay SDK failed to load — please check your internet connection and try again.');
        return;
      }
    }

    try {
      setSubmitting(true);

      // 0. Validate scheduled time if scheduling
      if (scheduleOrder && scheduledTime && vendorId) {
        try {
          const validation = await orderService.validateSchedule(scheduledTime, vendorId);
          if (!validation.valid) {
            showError(validation.message || 'Scheduled time is invalid');
            setSubmitting(false);
            return;
          }
        } catch (err: any) {
          showError(err.message || 'Failed to validate scheduled time');
          setSubmitting(false);
          return;
        }
      }

      // 1. Create the order on the backend
      const orderData = {
        items: items.map((item) => ({
          menuItemId: item.menuItemId,
          quantity: item.quantity,
          itemNote: item.itemNote || undefined,
        })),
        addressId: deliveryType === 'DELIVERY' ? selectedAddressId! : (selectedAddressId || undefined),
        paymentMethod,
        specialInstructions: specialInstructions.trim() || undefined,
        promoCode: promoApplied ? promoCode.trim() : undefined,
        scheduledTime: scheduleOrder && scheduledTime ? scheduledTime : undefined,
        deliveryType,
        pickupSlot: deliveryType === 'PICKUP' && selectedPickupSlot ? selectedPickupSlot : undefined,
        // Phase 3 fields
        deliveryInstructions: deliveryType === 'DELIVERY' && deliveryInstructions.trim() ? deliveryInstructions.trim() : undefined,
        dropOffPreference: deliveryType === 'DELIVERY' ? dropOffPreference : undefined,
        deliveryPriority: deliveryType === 'DELIVERY' ? deliveryPriority : undefined,
      };

      const order = await orderService.createOrder(orderData);

      // 2. For CARD/UPI — open Razorpay checkout modal
      if ((paymentMethod === 'CARD' || paymentMethod === 'UPI') && order.paymentClientSecret) {
        const razorpayOrderId = order.paymentClientSecret; // backend sends Razorpay order_id here

        const paymentSuccess = await new Promise<boolean>((resolve) => {
          const options = {
            key: RAZORPAY_KEY_ID,
            amount: total, // in paise/cents — Razorpay expects smallest currency unit
            currency: 'INR',
            name: 'QuickBite',
            description: `Order #${order.orderNumber || order.id}`,
            order_id: razorpayOrderId,
            handler: async (response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => {
              try {
                // Verify payment on backend
                await api.post('/payments/verify', {
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_signature: response.razorpay_signature,
                });
                resolve(true);
              } catch {
                resolve(false);
              }
            },
            modal: {
              ondismiss: () => resolve(false),
            },
            prefill: {
              email: '', // will be filled by Razorpay from logged-in user
            },
            theme: {
              color: '#00CCBC',
            },
          };

          const rzp = new (window as any).Razorpay(options);
          rzp.on('payment.failed', () => resolve(false));
          rzp.open();
        });

        if (!paymentSuccess) {
          showError('Payment was not completed. Your order has been placed — you can retry payment from order details.');
          navigate(`/orders/${order.id}`);
          return;
        }
      }

      // 3. If this was a group order, mark it as submitted
      if (groupOrderId) {
        try {
          await api.put(`/group-orders/${groupOrderId}/submit?orderId=${order.id}`, {});
        } catch {
          // non-blocking — order already placed
        }
      }

      // 4. Done — clear cart and go to order tracking
      clearCart();
      success('Order placed successfully!');
      navigate(`/orders/${order.id}`);
    } catch (err: any) {
      showError(err.message || 'Failed to place order');
    } finally {
      setSubmitting(false);
    }
  };

  const subtotal = getSubtotalCents();
  const deliveryFee = deliveryType === 'PICKUP' ? 0 : freeDeliveryEligible ? 0 : 5000;
  const expressFee = deliveryType === 'DELIVERY' && deliveryPriority === 'EXPRESS' ? 3000 : 0;
  const tax = Math.round(subtotal * 0.05);
  const giftCardApplied = useGiftCard ? Math.min(giftCardBalance, subtotal + deliveryFee + expressFee + tax - promoDiscount) : 0;
  const total = subtotal + deliveryFee + expressFee + tax - promoDiscount - giftCardApplied;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface py-8 pb-20 md:pb-0">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-extrabold text-charcoal mb-8">Checkout</h1>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Delivery Type Toggle */}
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <h2 className="text-xl font-extrabold text-charcoal mb-4">Order Type</h2>
            <div className="grid grid-cols-2 gap-3">
              {(['DELIVERY', 'PICKUP'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setDeliveryType(type)}
                  className={`flex items-center justify-center gap-2 p-4 rounded-xl border-2 transition-colors font-medium ${
                    deliveryType === type
                      ? 'border-primary-500 bg-primary-50 text-primary-600'
                      : 'border-gray-200 hover:border-gray-300 text-charcoal/60'
                  }`}
                >
                  <span className="text-xl">{type === 'DELIVERY' ? '🛵' : '🏪'}</span>
                  <span>{type === 'DELIVERY' ? 'Delivery' : 'Pickup'}</span>
                </button>
              ))}
            </div>
            {deliveryType === 'PICKUP' && (
              <div className="mt-3">
                <p className="text-sm text-charcoal/50 mb-3">
                  Pick up your order directly from the restaurant. No delivery fee!
                </p>
                {/* Pickup Time Slot Selector (Phase 1.6) */}
                <div className="mt-3">
                  <p className="text-sm font-medium text-charcoal mb-2">Select pickup time:</p>
                  {loadingSlots ? (
                    <p className="text-sm text-gray-400">Loading available slots...</p>
                  ) : pickupSlots.length === 0 ? (
                    <p className="text-sm text-gray-400">No pickup slots available today</p>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-40 overflow-y-auto">
                      {pickupSlots.slice(0, 16).map(slot => (
                        <button
                          key={slot.label}
                          type="button"
                          onClick={() => setSelectedPickupSlot(slot.startTime)}
                          className={`px-2 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                            selectedPickupSlot === slot.startTime
                              ? 'border-primary-500 bg-primary-50 text-primary-700'
                              : 'border-gray-200 text-gray-600 hover:border-primary-300'
                          }`}
                        >
                          {slot.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Delivery Address */}
          {deliveryType === 'DELIVERY' && (
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-extrabold text-charcoal">Delivery Address</h2>
              {!showAddressForm && (
                <button
                  type="button"
                  onClick={() => setShowAddressForm(true)}
                  className="text-sm text-primary-500 hover:text-primary-600 font-medium"
                >
                  + Add New Address
                </button>
              )}
            </div>

            {/* Existing addresses */}
            {addresses.length > 0 && (
              <div className="space-y-3 mb-4">
                {addresses.map((address) => (
                  <label
                    key={address.id}
                    className="flex items-start gap-3 p-4 border rounded-xl cursor-pointer hover:border-primary-500 transition-colors"
                  >
                    <input
                      type="radio"
                      name="address"
                      value={address.id}
                      checked={selectedAddressId === address.id}
                      onChange={() => setSelectedAddressId(address.id!)}
                      className="mt-1"
                    />
                    <div>
                      <p className="font-medium">{address.line1}</p>
                      {address.line2 && <p className="text-sm text-charcoal/60">{address.line2}</p>}
                      <p className="text-sm text-charcoal/60">
                        {address.city}, {address.state} {address.postal}
                      </p>
                    </div>
                  </label>
                ))}
              </div>
            )}

            {addresses.length === 0 && !showAddressForm && (
              <p className="text-charcoal/60 mb-2">
                No saved addresses.{' '}
                <button
                  type="button"
                  onClick={() => setShowAddressForm(true)}
                  className="text-primary-500 hover:underline font-medium"
                >
                  Add one to continue
                </button>
              </p>
            )}

            {/* Inline Add Address Form */}
            {showAddressForm && (
              <div className="border border-primary-200 bg-primary-50 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-charcoal">New Address</h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setUseMapPicker(true)}
                      className={`text-xs px-3 py-1 rounded-full font-medium transition-colors ${
                        useMapPicker
                          ? 'bg-primary-500 text-white'
                          : 'bg-gray-200 text-charcoal/60 hover:bg-gray-300'
                      }`}
                    >
                      🗺️ Map
                    </button>
                    <button
                      type="button"
                      onClick={() => setUseMapPicker(false)}
                      className={`text-xs px-3 py-1 rounded-full font-medium transition-colors ${
                        !useMapPicker
                          ? 'bg-primary-500 text-white'
                          : 'bg-gray-200 text-charcoal/60 hover:bg-gray-300'
                      }`}
                    >
                      ✏️ Manual
                    </button>
                  </div>
                </div>

                {/* Map picker */}
                {useMapPicker && (
                  <MapAddressPicker
                    label="Pin your delivery location"
                    height="260px"
                    onLocationSelect={(loc: PickedLocation) => {
                      setNewAddress({
                        line1: loc.line1,
                        line2: loc.line2 || '',
                        city: loc.city,
                        state: loc.state,
                        postal: loc.postal,
                        country: loc.country || 'IN',
                        lat: loc.lat,
                        lng: loc.lng,
                      });
                    }}
                  />
                )}

                {/* Address fields (auto-filled from map or manual entry) */}
                <input
                  type="text"
                  placeholder="Address Line 1 *"
                  value={newAddress.line1}
                  onChange={(e) => setNewAddress({ ...newAddress, line1: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
                <input
                  type="text"
                  placeholder="Address Line 2 (Optional)"
                  value={newAddress.line2 || ''}
                  onChange={(e) => setNewAddress({ ...newAddress, line2: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="City *"
                    value={newAddress.city}
                    onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                    className="px-3 py-2 border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                  <input
                    type="text"
                    placeholder="State *"
                    value={newAddress.state}
                    onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
                    className="px-3 py-2 border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Postal Code *"
                    value={newAddress.postal}
                    onChange={(e) => setNewAddress({ ...newAddress, postal: e.target.value })}
                    className="px-3 py-2 border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                  <input
                    type="text"
                    placeholder="Country"
                    value={newAddress.country}
                    onChange={(e) => setNewAddress({ ...newAddress, country: e.target.value })}
                    className="px-3 py-2 border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div className="flex gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleSaveAddress}
                    disabled={savingAddress}
                    className="px-4 py-2 bg-primary-500 text-white rounded-xl hover:bg-primary-600 disabled:opacity-50 text-sm font-medium"
                  >
                    {savingAddress ? 'Saving...' : 'Save Address'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddressForm(false);
                      setNewAddress(EMPTY_ADDRESS);
                    }}
                    className="px-4 py-2 border border-gray-300 rounded-xl text-charcoal/80 hover:bg-gray-100 text-sm font-medium"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
          )}

          {/* Out-of-range delivery warning */}
          {rangeWarning && deliveryType === 'DELIVERY' && (
            <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex items-start gap-3">
              <span className="text-xl flex-shrink-0 mt-0.5">⚠️</span>
              <div>
                <p className="text-amber-800 font-semibold text-sm">Delivery may not be available</p>
                <p className="text-amber-700 text-sm mt-0.5">{rangeWarning}</p>
              </div>
            </div>
          )}
          {checkingRange && deliveryType === 'DELIVERY' && (
            <div className="text-xs text-charcoal/50 flex items-center gap-1.5 px-1">
              <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
              </svg>
              Checking delivery range...
            </div>
          )}

          {/* Payment Method */}
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <h2 className="text-xl font-extrabold text-charcoal mb-4">Payment Method</h2>
            <div className="space-y-2">
              {(['CARD', 'UPI', 'CASH_ON_DELIVERY'] as PaymentMethod[]).map((method) => (
                <label
                  key={method}
                  className="flex items-center gap-3 p-4 border rounded-xl cursor-pointer hover:border-primary-500 transition-colors"
                >
                  <input
                    type="radio"
                    name="payment"
                    value={method}
                    checked={paymentMethod === method}
                    onChange={() => setPaymentMethod(method)}
                  />
                  <span className="font-medium">
                    {method === 'CASH_ON_DELIVERY'
                      ? 'Cash on Delivery'
                      : method === 'CARD'
                        ? 'Credit / Debit Card'
                        : method}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Razorpay Payment Info — visible for CARD and UPI */}
          {(paymentMethod === 'CARD' || paymentMethod === 'UPI') && (
            <div className="bg-white rounded-2xl shadow-sm p-6">
              <h2 className="text-xl font-extrabold text-charcoal mb-4">Payment</h2>
              <div className="p-4 border rounded-xl bg-gradient-to-r from-teal-50 to-emerald-50 flex items-center gap-4">
                <div className="text-3xl">🔒</div>
                <div>
                  <p className="font-medium text-gray-800">Secure Razorpay Checkout</p>
                  <p className="text-sm text-gray-500">
                    You'll be redirected to Razorpay's secure payment page to complete your payment via Card, UPI, Net Banking, or Wallet.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Promo Code */}
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <h2 className="text-xl font-extrabold text-charcoal mb-4">Promo Code</h2>
            {promoApplied ? (
              <div className="flex items-center justify-between p-3 bg-green-50 border border-green-200 rounded-xl">
                <div>
                  <span className="text-green-700 font-medium">{promoCode.toUpperCase()}</span>
                  <span className="text-green-600 text-sm ml-2">-{formatCurrencyCompact(promoDiscount)}</span>
                </div>
                <button
                  type="button"
                  onClick={handleRemovePromo}
                  className="text-sm text-red-600 hover:text-red-700 font-medium"
                >
                  Remove
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  placeholder="Enter promo code"
                  className="flex-1 px-4 py-2 border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  disabled={validatingPromo || !promoCode.trim()}
                  className="px-4 py-2 bg-primary-500 text-white rounded-xl hover:bg-primary-600 disabled:opacity-50 font-medium text-sm"
                >
                  {validatingPromo ? 'Checking...' : 'Apply'}
                </button>
              </div>
            )}
            {promoMessage && !promoApplied && (
              <p className="text-sm text-red-600 mt-2">{promoMessage}</p>
            )}
          </div>

          {/* Special Instructions */}
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <h2 className="text-xl font-extrabold text-charcoal mb-4">Special Instructions</h2>
            <textarea
              value={specialInstructions}
              onChange={(e) => setSpecialInstructions(e.target.value)}
              placeholder="Any special requests for the restaurant..."
              rows={3}
              className="w-full px-4 py-2 border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          {/* Phase 3.2: Delivery Instructions & Drop-off Preference */}
          {deliveryType === 'DELIVERY' && (
            <div className="bg-white rounded-2xl shadow-sm p-6 space-y-4">
              <h2 className="text-xl font-extrabold text-charcoal">Delivery Instructions</h2>

              {/* Drop-off Preference */}
              <div>
                <p className="text-sm font-medium text-charcoal/70 mb-2">Drop-off preference</p>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { key: 'MEET_AT_DOOR' as const, label: 'Meet at Door', icon: '🚪' },
                    { key: 'LEAVE_AT_DOOR' as const, label: 'Leave at Door', icon: '📦' },
                    { key: 'MEET_OUTSIDE' as const, label: 'Meet Outside', icon: '🏠' },
                  ]).map(opt => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setDropOffPreference(opt.key)}
                      className={`flex flex-col items-center gap-1 p-3 rounded-xl border-2 transition-colors text-sm font-medium ${
                        dropOffPreference === opt.key
                          ? 'border-primary-500 bg-primary-50 text-primary-600'
                          : 'border-gray-200 hover:border-gray-300 text-charcoal/60'
                      }`}
                    >
                      <span className="text-lg">{opt.icon}</span>
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Delivery Instructions Text */}
              <div>
                <textarea
                  value={deliveryInstructions}
                  onChange={(e) => setDeliveryInstructions(e.target.value)}
                  placeholder="Buzzer code, floor, landmark, gate colour..."
                  rows={2}
                  className="w-full px-4 py-2 border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                />
              </div>
            </div>
          )}

          {/* Phase 3.5: Express Delivery Toggle */}
          {deliveryType === 'DELIVERY' && (
            <div className="bg-white rounded-2xl shadow-sm p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-extrabold text-charcoal flex items-center gap-2">
                    ⚡ Express Delivery
                  </h2>
                  <p className="text-sm text-charcoal/50 mt-1">Priority handling &amp; faster dispatch (+₹30)</p>
                </div>
                <button
                  type="button"
                  onClick={() => setDeliveryPriority(deliveryPriority === 'STANDARD' ? 'EXPRESS' : 'STANDARD')}
                  className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                    deliveryPriority === 'EXPRESS' ? 'bg-primary-500' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform shadow ${
                      deliveryPriority === 'EXPRESS' ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              {deliveryPriority === 'EXPRESS' && (
                <p className="mt-2 text-xs text-primary-600 font-medium">
                  🚀 Express delivery selected — your order will be dispatched with priority!
                </p>
              )}
            </div>
          )}

          {/* Schedule Order — Phase 4 */}
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-extrabold text-charcoal">Schedule Order</h2>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={scheduleOrder}
                  onChange={(e) => {
                    setScheduleOrder(e.target.checked);
                    if (!e.target.checked) setScheduledTime('');
                  }}
                  className="h-4 w-4 text-primary-500 rounded border-gray-300"
                />
                <span className="text-sm text-charcoal/80">Schedule for later</span>
              </label>
            </div>
            {scheduleOrder && (
              <div>
                <input
                  type="datetime-local"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  min={new Date(Date.now() + 30 * 60000).toISOString().slice(0, 16)}
                  className="w-full px-4 py-2 border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
                <p className="text-xs text-charcoal/50 mt-1">Must be at least 30 minutes from now</p>
              </div>
            )}
          </div>

          {/* Order Summary */}
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <h2 className="text-xl font-extrabold text-charcoal mb-4">Order Summary</h2>
            <div className="space-y-2 mb-4">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatCurrencyCompact(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery Fee</span>
                {freeDeliveryEligible && deliveryType === 'DELIVERY' ? (
                  <span className="flex items-center gap-1">
                    <span className="line-through text-gray-400">{formatCurrencyCompact(5000)}</span>
                    <span className="text-teal-600 font-semibold">FREE</span>
                    <span className="bg-teal-100 text-teal-700 text-[10px] px-1.5 py-0.5 rounded font-bold">PLUS</span>
                  </span>
                ) : (
                  <span>{formatCurrencyCompact(deliveryFee)}</span>
                )}
              </div>
              <div className="flex justify-between">
                <span>Tax</span>
                <span>{formatCurrencyCompact(tax)}</span>
              </div>
              {expressFee > 0 && (
                <div className="flex justify-between text-primary-500">
                  <span>⚡ Express Fee</span>
                  <span>+{formatCurrencyCompact(expressFee)}</span>
                </div>
              )}
              {promoDiscount > 0 && (
                <div className="flex justify-between text-green-600">
                  <span>Discount</span>
                  <span>-{formatCurrencyCompact(promoDiscount)}</span>
                </div>
              )}
              {/* Gift Card Balance (Phase 1.2) */}
              {giftCardBalance > 0 && (
                <div className="mt-2 pt-2 border-t border-dashed border-gray-200">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={useGiftCard}
                        onChange={(e) => setUseGiftCard(e.target.checked)}
                        className="w-4 h-4 text-primary-500 rounded"
                      />
                      <span className="text-sm">Use gift card balance</span>
                      <span className="text-xs text-gray-400">({formatCurrencyCompact(giftCardBalance)} available)</span>
                    </span>
                    {useGiftCard && <span className="text-green-600 font-medium">-{formatCurrencyCompact(giftCardApplied)}</span>}
                  </label>
                </div>
              )}
              <div className="border-t pt-2 flex justify-between text-lg font-bold">
                <span>Total</span>
                <span className="text-primary-500">{formatCurrencyCompact(total)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || (deliveryType === 'DELIVERY' && addresses.length === 0)}
              className="w-full bg-primary-500 text-white py-3 rounded-xl hover:bg-primary-600 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {submitting && <LoadingSpinner size="sm" />}
              {submitting
                ? 'Processing...'
                : (paymentMethod === 'CARD' || paymentMethod === 'UPI')
                  ? 'Pay & Place Order'
                  : 'Place Order'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
