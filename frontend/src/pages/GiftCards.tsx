/**
 * Gift Cards page — buy, redeem, and manage gift cards
 * Phase 1.2 — Deliveroo-inspired digital gift cards
 */

import { useState, useEffect } from 'react';
import { useToastStore } from '../store';
import subscriptionService, { GiftCardDTO, GiftCardBalance } from '../services/subscription.service';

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

const VALUE_OPTIONS = [500, 1000, 1500, 2000, 2500, 5000]; // cents

export default function GiftCards() {
  const toast = useToastStore();

  const [tab, setTab] = useState<'buy' | 'redeem' | 'history'>('buy');
  const [balance, setBalance] = useState<GiftCardBalance | null>(null);
  const [sentCards, setSentCards] = useState<GiftCardDTO[]>([]);
  const [redeemedCards, setRedeemedCards] = useState<GiftCardDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const [redeeming, setRedeeming] = useState(false);

  // Buy form
  const [selectedValue, setSelectedValue] = useState(2500);
  const [customValue, setCustomValue] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [personalMessage, setPersonalMessage] = useState('');
  const [useCustomValue, setUseCustomValue] = useState(false);

  // Redeem form
  const [redeemCode, setRedeemCode] = useState('');

  // Success state
  const [purchasedCard, setPurchasedCard] = useState<GiftCardDTO | null>(null);

  useEffect(() => {
    loadBalance();
  }, []);

  const loadBalance = async () => {
    try {
      const res = await subscriptionService.getGiftCardBalance();
      setBalance(res);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  const handlePurchase = async () => {
    const value = useCustomValue ? Math.round(parseFloat(customValue) * 100) : selectedValue;
    if (!value || value < 500) {
      toast.error('Minimum gift card value is $5.00');
      return;
    }
    if (!recipientEmail.trim()) {
      toast.error('Recipient email is required');
      return;
    }

    setPurchasing(true);
    try {
      const purchaseData = {
        valueCents: value,
        recipientEmail: recipientEmail.trim(),
        recipientName: recipientName.trim() || undefined,
        personalMessage: personalMessage.trim() || undefined,
      };

      // 1. Create Razorpay order
      const order = await subscriptionService.createGiftCardOrder(purchaseData);

      // 2. Load Razorpay SDK
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        toast.error('Razorpay SDK failed to load. Please check your internet connection.');
        setPurchasing(false);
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
        setPurchasing(false);
        return;
      }

      // 4. Verify payment and create gift card
      const res = await subscriptionService.verifyGiftCardPurchase({
        razorpay_payment_id: paymentResult.razorpay_payment_id,
        razorpay_order_id: paymentResult.razorpay_order_id,
        razorpay_signature: paymentResult.razorpay_signature,
        valueCents: value,
        recipientEmail: recipientEmail.trim(),
        recipientName: recipientName.trim() || undefined,
        personalMessage: personalMessage.trim() || undefined,
      });
      setPurchasedCard(res);
      toast.success('Gift card purchased! 🎁');
      setRecipientEmail('');
      setRecipientName('');
      setPersonalMessage('');
    } catch (err: any) {
      toast.error(err?.message || 'Purchase failed');
    } finally {
      setPurchasing(false);
    }
  };

  const handleRedeem = async () => {
    if (!redeemCode.trim()) {
      toast.error('Enter a gift card code');
      return;
    }
    setRedeeming(true);
    try {
      await subscriptionService.redeemGiftCard(redeemCode.trim());
      toast.success('Gift card redeemed! Balance updated.');
      setRedeemCode('');
      loadBalance();
    } catch (err: any) {
      toast.error(err?.message || 'Redeem failed');
    } finally {
      setRedeeming(false);
    }
  };

  const loadHistory = async () => {
    try {
      const [sentRes, redeemedRes] = await Promise.all([
        subscriptionService.getSentGiftCards(),
        subscriptionService.getRedeemedGiftCards(),
      ]);
      setSentCards(Array.isArray(sentRes) ? sentRes : [sentRes]);
      setRedeemedCards(Array.isArray(redeemedRes) ? redeemedRes : [redeemedRes]);
    } catch {
      toast.error('Failed to load gift card history');
    }
  };

  useEffect(() => {
    if (tab === 'history') loadHistory();
  }, [tab]);

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      {/* Hero */}
      <div className="text-center mb-8">
        <div className="text-5xl mb-3">🎁</div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Gift Cards</h1>
        <p className="text-gray-500">
          Share the love of great food. Buy a gift card for someone special.
        </p>
      </div>

      {/* Balance banner */}
      {balance && balance.balanceCents > 0 && (
        <div className="mb-6 bg-gradient-to-r from-teal-50 to-emerald-50 border border-teal-200 rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-sm text-teal-600 font-medium">Your Gift Card Balance</p>
            <p className="text-2xl font-bold text-teal-700">{balance.balanceDisplay}</p>
          </div>
          <div className="text-3xl">💳</div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex bg-gray-100 rounded-xl p-1 mb-8">
        {(['buy', 'redeem', 'history'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-colors capitalize ${
              tab === t ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {t === 'buy' ? '🎁 Buy' : t === 'redeem' ? '🔑 Redeem' : '📋 History'}
          </button>
        ))}
      </div>

      {/* Buy tab */}
      {tab === 'buy' && (
        <div className="space-y-6">
          {purchasedCard ? (
            /* Success state */
            <div className="text-center py-8">
              <div className="text-6xl mb-4">🎉</div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Gift Card Purchased!</h2>
              <div className="bg-gray-50 rounded-2xl p-6 max-w-sm mx-auto mb-6">
                <p className="text-3xl font-bold text-teal-600 mb-2">{purchasedCard.valueDisplay}</p>
                <p className="font-mono text-lg bg-white border rounded-lg px-4 py-2 tracking-wider select-all">
                  {purchasedCard.code}
                </p>
                <p className="text-sm text-gray-500 mt-3">
                  Sent to <strong>{purchasedCard.recipientEmail}</strong>
                </p>
                {purchasedCard.personalMessage && (
                  <p className="text-sm text-gray-400 mt-1 italic">"{purchasedCard.personalMessage}"</p>
                )}
              </div>
              <button
                onClick={() => setPurchasedCard(null)}
                className="px-6 py-2.5 bg-teal-600 text-white rounded-xl font-medium hover:bg-teal-700"
              >
                Buy Another
              </button>
            </div>
          ) : (
            <>
              {/* Value selector */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">Select Amount</label>
                <div className="grid grid-cols-3 gap-3 mb-3">
                  {VALUE_OPTIONS.map((v) => (
                    <button
                      key={v}
                      onClick={() => { setSelectedValue(v); setUseCustomValue(false); }}
                      className={`py-3 rounded-xl text-center font-semibold transition-all ${
                        !useCustomValue && selectedValue === v
                          ? 'bg-teal-600 text-white ring-2 ring-teal-300'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      ${(v / 100).toFixed(0)}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setUseCustomValue(!useCustomValue)}
                    className={`text-sm ${useCustomValue ? 'text-teal-600 font-medium' : 'text-gray-500'}`}
                  >
                    Custom amount
                  </button>
                  {useCustomValue && (
                    <div className="flex items-center border rounded-lg overflow-hidden">
                      <span className="px-2 bg-gray-50 text-gray-500">$</span>
                      <input
                        type="number"
                        value={customValue}
                        onChange={(e) => setCustomValue(e.target.value)}
                        placeholder="50.00"
                        min="5"
                        max="500"
                        className="w-24 px-2 py-1.5 text-sm focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Recipient */}
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Recipient Email *</label>
                  <input
                    type="email"
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                    placeholder="friend@example.com"
                    className="w-full px-4 py-2.5 border rounded-xl focus:ring-2 focus:ring-teal-300 focus:border-teal-400 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Recipient Name</label>
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="Their name"
                    className="w-full px-4 py-2.5 border rounded-xl focus:ring-2 focus:ring-teal-300 focus:border-teal-400 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Personal Message</label>
                  <textarea
                    value={personalMessage}
                    onChange={(e) => setPersonalMessage(e.target.value)}
                    placeholder="Enjoy some great food! 🍕"
                    rows={3}
                    maxLength={500}
                    className="w-full px-4 py-2.5 border rounded-xl focus:ring-2 focus:ring-teal-300 focus:border-teal-400 outline-none resize-none"
                  />
                  <p className="text-xs text-gray-400 text-right mt-1">{personalMessage.length}/500</p>
                </div>
              </div>

              {/* Purchase button */}
              <button
                onClick={handlePurchase}
                disabled={purchasing || !recipientEmail.trim()}
                className="w-full py-3.5 bg-teal-600 text-white rounded-xl font-semibold hover:bg-teal-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-lg"
              >
                {purchasing ? 'Processing...' : `Buy $${((useCustomValue ? Math.round(parseFloat(customValue || '0') * 100) : selectedValue) / 100).toFixed(2)} Gift Card`}
              </button>
            </>
          )}
        </div>
      )}

      {/* Redeem tab */}
      {tab === 'redeem' && (
        <div className="space-y-6">
          <div className="bg-gray-50 rounded-2xl p-6">
            <h3 className="font-semibold text-gray-900 mb-3">Enter Gift Card Code</h3>
            <div className="flex gap-3">
              <input
                type="text"
                value={redeemCode}
                onChange={(e) => setRedeemCode(e.target.value.toUpperCase())}
                placeholder="XXXX-XXXX-XXXX"
                className="flex-1 px-4 py-3 border rounded-xl font-mono text-lg tracking-wider focus:ring-2 focus:ring-teal-300 focus:border-teal-400 outline-none text-center"
                maxLength={14}
              />
            </div>
            <button
              onClick={handleRedeem}
              disabled={redeeming || !redeemCode.trim()}
              className="mt-4 w-full py-3 bg-teal-600 text-white rounded-xl font-semibold hover:bg-teal-700 transition-colors disabled:opacity-50"
            >
              {redeeming ? 'Redeeming...' : 'Redeem Gift Card'}
            </button>
          </div>

          <div className="text-center text-sm text-gray-500">
            <p>Enter the code from your gift card email or printout.</p>
            <p className="mt-1">The balance will be added to your account instantly.</p>
          </div>
        </div>
      )}

      {/* History tab */}
      {tab === 'history' && (
        <div className="space-y-6">
          {/* Sent */}
          <div>
            <h3 className="font-semibold text-gray-900 mb-3">🎁 Gift Cards Sent</h3>
            {sentCards.length === 0 ? (
              <p className="text-gray-400 text-sm bg-gray-50 rounded-xl p-4 text-center">No gift cards sent yet</p>
            ) : (
              <div className="space-y-2">
                {sentCards.map((card) => (
                  <div key={card.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                    <div>
                      <p className="font-medium text-gray-900">{card.valueDisplay} → {card.recipientEmail}</p>
                      <p className="text-xs text-gray-500 font-mono">{card.code}</p>
                      {card.personalMessage && <p className="text-xs text-gray-400 italic mt-0.5">"{card.personalMessage}"</p>}
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      card.status === 'ACTIVE' ? 'bg-green-100 text-green-700' :
                      card.status === 'REDEEMED' ? 'bg-blue-100 text-blue-700' :
                      'bg-gray-100 text-gray-600'
                    }`}>{card.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Redeemed */}
          <div>
            <h3 className="font-semibold text-gray-900 mb-3">💰 Gift Cards Redeemed</h3>
            {redeemedCards.length === 0 ? (
              <p className="text-gray-400 text-sm bg-gray-50 rounded-xl p-4 text-center">No gift cards redeemed yet</p>
            ) : (
              <div className="space-y-2">
                {redeemedCards.map((card) => (
                  <div key={card.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                    <div>
                      <p className="font-medium text-gray-900">{card.valueDisplay} from {card.senderEmail || 'Unknown'}</p>
                      <p className="text-xs text-gray-500">
                        Redeemed {card.redeemedAt ? new Date(card.redeemedAt).toLocaleDateString() : ''}
                      </p>
                    </div>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">REDEEMED</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
