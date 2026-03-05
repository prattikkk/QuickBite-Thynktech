/**
 * QuickBite Plus — Subscription tiers page
 * Phase 1.1 — Deliveroo Plus inspired subscription model
 */

import { useState, useEffect } from 'react';
import { useToastStore } from '../store';
import subscriptionService, { TierInfo, SubscriptionDTO } from '../services/subscription.service';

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

const TIER_COLORS: Record<string, { bg: string; border: string; badge: string; text: string }> = {
  SILVER: { bg: 'bg-gradient-to-br from-gray-100 to-gray-200', border: 'border-gray-300', badge: 'bg-gray-500', text: 'text-gray-700' },
  GOLD:   { bg: 'bg-gradient-to-br from-amber-50 to-yellow-100', border: 'border-amber-400', badge: 'bg-amber-500', text: 'text-amber-700' },
};

export default function PlusSubscription() {
  const toast = useToastStore();

  const [tiers, setTiers] = useState<TierInfo[]>([]);
  const [currentSub, setCurrentSub] = useState<SubscriptionDTO | null>(null);
  const [history, setHistory] = useState<SubscriptionDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [subscribing, setSubscribing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [tiersRes, subRes] = await Promise.all([
        subscriptionService.getTiers(),
        subscriptionService.getMySubscription(),
      ]);
      setTiers(tiersRes);
      setCurrentSub(subRes);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load subscription data');
    } finally {
      setLoading(false);
    }
  };

  const handleSubscribe = async (tier: string) => {
    setSubscribing(true);
    try {
      // 1. Create Razorpay order
      const order = await subscriptionService.createSubscriptionOrder(tier, billingCycle);

      // 2. Load Razorpay SDK
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        toast.error('Razorpay SDK failed to load. Please check your internet connection.');
        setSubscribing(false);
        return;
      }

      // 3. Open Razorpay checkout
      const paymentResult = await new Promise<{ razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string } | null>((resolve) => {
        const options = {
          key: RAZORPAY_KEY_ID,
          amount: order.amountCents,
          currency: order.currency,
          name: 'QuickBite',
          description: order.description,
          order_id: order.razorpayOrderId,
          handler: (response: any) => resolve(response),
          modal: { ondismiss: () => resolve(null) },
          theme: { color: '#00CCBC' },
        };
        const rzp = new (window as any).Razorpay(options);
        rzp.on('payment.failed', () => resolve(null));
        rzp.open();
      });

      if (!paymentResult) {
        toast.error('Payment was cancelled');
        setSubscribing(false);
        return;
      }

      // 4. Verify payment and activate subscription
      const res = await subscriptionService.verifySubscriptionPayment({
        razorpay_payment_id: paymentResult.razorpay_payment_id,
        razorpay_order_id: paymentResult.razorpay_order_id,
        razorpay_signature: paymentResult.razorpay_signature,
        tier,
        billingCycle,
      });
      setCurrentSub(res);
      toast.success(`Subscribed to Plus ${tier === 'GOLD' ? 'Gold' : 'Silver'}! 🎉`);
    } catch (err: any) {
      toast.error(err?.message || 'Subscription failed');
    } finally {
      setSubscribing(false);
    }
  };

  const handleCancel = async () => {
    setCancelling(true);
    try {
      const res = await subscriptionService.cancel();
      setCurrentSub(res);
      toast.success('Subscription cancelled');
    } catch (err: any) {
      toast.error(err?.message || 'Cancel failed');
    } finally {
      setCancelling(false);
    }
  };

  const handleUpgrade = async (tier: string) => {
    setSubscribing(true);
    try {
      // 1. Create Razorpay order for upgrade
      const order = await subscriptionService.createUpgradeOrder(tier);

      const loaded = await loadRazorpayScript();
      if (!loaded) {
        toast.error('Razorpay SDK failed to load.');
        setSubscribing(false);
        return;
      }

      // 2. Open Razorpay checkout
      const paymentResult = await new Promise<{ razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string } | null>((resolve) => {
        const options = {
          key: RAZORPAY_KEY_ID,
          amount: order.amountCents,
          currency: order.currency,
          name: 'QuickBite',
          description: order.description,
          order_id: order.razorpayOrderId,
          handler: (response: any) => resolve(response),
          modal: { ondismiss: () => resolve(null) },
          theme: { color: '#F59E0B' },
        };
        const rzp = new (window as any).Razorpay(options);
        rzp.on('payment.failed', () => resolve(null));
        rzp.open();
      });

      if (!paymentResult) {
        toast.error('Payment was cancelled');
        setSubscribing(false);
        return;
      }

      // 3. Verify and apply upgrade
      const res = await subscriptionService.verifyUpgradePayment({
        razorpay_payment_id: paymentResult.razorpay_payment_id,
        razorpay_order_id: paymentResult.razorpay_order_id,
        razorpay_signature: paymentResult.razorpay_signature,
        tier,
      });
      setCurrentSub(res);
      toast.success(`Upgraded to Plus ${tier === 'GOLD' ? 'Gold' : 'Silver'}!`);
    } catch (err: any) {
      toast.error(err?.message || 'Upgrade failed');
    } finally {
      setSubscribing(false);
    }
  };

  const loadHistory = async () => {
    try {
      const res = await subscriptionService.getHistory();
      setHistory(Array.isArray(res) ? res : [res]);
      setShowHistory(true);
    } catch {
      toast.error('Failed to load history');
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary" />
      </div>
    );
  }

  const isActive = !!(currentSub && currentSub.status === 'ACTIVE');
  const currentTier = currentSub?.tier || 'FREE';

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Hero */}
      <div className="text-center mb-10">
        <div className="inline-flex items-center gap-2 bg-teal-50 text-teal-700 px-4 py-1.5 rounded-full text-sm font-medium mb-4">
          ⚡ QuickBite Plus
        </div>
        <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-3">
          Save on every order with Plus
        </h1>
        <p className="text-gray-500 text-lg max-w-xl mx-auto">
          Free delivery, cashback rewards, and exclusive member perks. Cancel anytime.
        </p>
      </div>

      {/* Current subscription banner */}
      {isActive && (
        <div className={`mb-8 rounded-2xl p-6 ${TIER_COLORS[currentTier]?.bg || 'bg-gray-100'} border ${TIER_COLORS[currentTier]?.border || 'border-gray-200'}`}>
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className={`px-2.5 py-0.5 rounded-full text-white text-xs font-bold ${TIER_COLORS[currentTier]?.badge}`}>
                  {currentSub?.tierDisplayName}
                </span>
                <span className="text-sm text-gray-500">Active</span>
              </div>
              <p className="font-semibold text-gray-900">{currentSub?.priceDisplay}</p>
              <p className="text-sm text-gray-500">
                Renews {currentSub?.endsAt ? new Date(currentSub.endsAt).toLocaleDateString() : 'monthly'}
              </p>
            </div>
            <div className="flex gap-2">
              {currentTier === 'SILVER' && (
                <button
                  onClick={() => handleUpgrade('GOLD')}
                  disabled={subscribing}
                  className="px-4 py-2 bg-amber-500 text-white rounded-xl font-medium hover:bg-amber-600 transition-colors disabled:opacity-50"
                >
                  {subscribing ? 'Upgrading...' : 'Upgrade to Gold ✨'}
                </button>
              )}
              <button
                onClick={handleCancel}
                disabled={cancelling}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-xl font-medium hover:bg-gray-50 transition-colors disabled:opacity-50"
              >
                {cancelling ? 'Cancelling...' : 'Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Billing toggle */}
      <div className="flex justify-center mb-8">
        <div className="inline-flex bg-gray-100 rounded-xl p-1">
          <button
            onClick={() => setBillingCycle('MONTHLY')}
            className={`px-6 py-2 rounded-lg text-sm font-medium transition-colors ${
              billingCycle === 'MONTHLY' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'
            }`}
          >
            Monthly
          </button>
          <button
            onClick={() => setBillingCycle('ANNUAL')}
            className={`px-6 py-2 rounded-lg text-sm font-medium transition-colors ${
              billingCycle === 'ANNUAL' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'
            }`}
          >
            Annual <span className="text-teal-600 text-xs font-bold ml-1">Save 17%</span>
          </button>
        </div>
      </div>

      {/* Tier cards */}
      <div className="grid md:grid-cols-2 gap-6 mb-12">
        {tiers.map((tier) => {
          const colors = TIER_COLORS[tier.tier] || TIER_COLORS.SILVER;
          const price = billingCycle === 'ANNUAL' ? tier.annualPriceCents : tier.monthlyPriceCents;
          const isCurrentTier = isActive && currentTier === tier.tier;

          return (
            <div
              key={tier.tier}
              className={`relative rounded-2xl border-2 p-6 ${colors.bg} ${
                isCurrentTier ? 'ring-2 ring-teal-500 ' + colors.border : colors.border
              }`}
            >
              {tier.tier === 'GOLD' && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="bg-amber-500 text-white text-xs font-bold px-3 py-1 rounded-full">
                    BEST VALUE
                  </span>
                </div>
              )}
              <div className="text-center mb-6">
                <h3 className={`text-xl font-bold ${colors.text} mb-1`}>{tier.displayName}</h3>
                <div className="text-3xl font-bold text-gray-900">
                  ${(price / 100).toFixed(2)}
                  <span className="text-base font-normal text-gray-500">
                    /{billingCycle === 'ANNUAL' ? 'yr' : 'mo'}
                  </span>
                </div>
                {tier.freeDeliveryMinCents > 0 ? (
                  <p className="text-sm text-gray-500 mt-1">
                    Free delivery on orders over ${(tier.freeDeliveryMinCents / 100).toFixed(0)}
                  </p>
                ) : (
                  <p className="text-sm text-teal-600 font-semibold mt-1">
                    Free delivery on ALL orders
                  </p>
                )}
              </div>

              <ul className="space-y-3 mb-6">
                {tier.benefits.map((benefit, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-teal-500 mt-0.5">✓</span>
                    <span className="text-gray-700 text-sm">{benefit}</span>
                  </li>
                ))}
              </ul>

              <button
                onClick={() => isCurrentTier ? undefined : isActive ? handleUpgrade(tier.tier) : handleSubscribe(tier.tier)}
                disabled={subscribing || isCurrentTier}
                className={`w-full py-3 rounded-xl font-semibold transition-colors ${
                  isCurrentTier
                    ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                    : tier.tier === 'GOLD'
                    ? 'bg-amber-500 text-white hover:bg-amber-600'
                    : 'bg-gray-800 text-white hover:bg-gray-900'
                } disabled:opacity-50`}
              >
                {isCurrentTier ? 'Current Plan' : subscribing ? 'Processing...' : isActive ? `Switch to ${tier.displayName}` : `Get ${tier.displayName}`}
              </button>
            </div>
          );
        })}
      </div>

      {/* History link */}
      <div className="text-center">
        <button
          onClick={loadHistory}
          className="text-teal-600 hover:text-teal-700 text-sm font-medium underline"
        >
          View subscription history
        </button>
      </div>

      {/* History modal */}
      {showHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setShowHistory(false)}>
          <div className="bg-white rounded-2xl max-w-md w-full p-6 max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold mb-4">Subscription History</h3>
            {history.length === 0 ? (
              <p className="text-gray-500 text-sm">No subscription history</p>
            ) : (
              <div className="space-y-3">
                {history.map((sub) => (
                  <div key={sub.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                    <div>
                      <span className="font-medium">{sub.tierDisplayName}</span>
                      <span className={`ml-2 text-xs px-2 py-0.5 rounded-full ${
                        sub.status === 'ACTIVE' ? 'bg-green-100 text-green-700' :
                        sub.status === 'CANCELLED' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-600'
                      }`}>{sub.status}</span>
                      <p className="text-xs text-gray-500 mt-0.5">{sub.priceDisplay} • {sub.billingCycle}</p>
                    </div>
                    <span className="text-xs text-gray-400">
                      {sub.createdAt ? new Date(sub.createdAt).toLocaleDateString() : '—'}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <button
              onClick={() => setShowHistory(false)}
              className="mt-4 w-full py-2 border border-gray-200 rounded-xl text-gray-600 hover:bg-gray-50"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
