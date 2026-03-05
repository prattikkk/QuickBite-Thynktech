/**
 * Offers page — shows all active vendor offers / deals
 */

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { offerService } from '../services/offer.service';
import { VendorOfferDTO } from '../types';
import { LoadingSpinner } from '../components';
import { useToastStore } from '../store';

export default function Offers() {
  const [offers, setOffers] = useState<VendorOfferDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const { error: showError } = useToastStore();

  useEffect(() => {
    loadOffers();
  }, []);

  const loadOffers = async () => {
    try {
      setLoading(true);
      const data = await offerService.getActiveOffers();
      setOffers(Array.isArray(data) ? data : []);
    } catch (err: any) {
      showError(err?.message || 'Failed to load offers');
    } finally {
      setLoading(false);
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
      {/* Hero */}
      <div className="bg-gradient-to-br from-rose-500 to-orange-500 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <Link
            to="/vendors"
            className="inline-flex items-center gap-1 text-white/80 hover:text-white text-sm mb-4"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            Back to restaurants
          </Link>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-2">
            Deals & Offers
          </h1>
          <p className="text-white/80 text-lg max-w-2xl">
            Save on your favourite restaurants with these limited-time deals
          </p>
          <p className="mt-3 text-white/60 text-sm">
            {offers.length} active offer{offers.length !== 1 ? 's' : ''}
          </p>
        </div>
      </div>

      {/* Offers grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {offers.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm p-12 text-center">
            <div className="text-5xl mb-4">🏷️</div>
            <h3 className="font-bold text-lg text-charcoal mb-2">No offers right now</h3>
            <p className="text-gray-500 text-sm">Check back soon — restaurants add new deals regularly!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {offers.map((offer) => (
              <div
                key={offer.id}
                className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300"
              >
                {/* Discount badge */}
                <div className="relative bg-gradient-to-r from-rose-500/10 to-orange-500/10 p-5 pb-3">
                  <div className="absolute top-3 right-3">
                    <span className="bg-rose-500 text-white text-sm font-extrabold px-3 py-1.5 rounded-full">
                      {offer.discountPercent ?? 0}% OFF
                    </span>
                  </div>
                  <h3 className="font-bold text-charcoal text-lg pr-20 line-clamp-2">
                    {offer.title}
                  </h3>
                  {offer.vendorName && (
                    <Link
                      to={`/vendors/${offer.vendorId}`}
                      className="text-primary-600 hover:text-primary-700 text-sm font-semibold mt-1 inline-block"
                    >
                      {offer.vendorName} →
                    </Link>
                  )}
                </div>

                <div className="px-5 pb-5 pt-2">
                  {offer.description && (
                    <p className="text-sm text-gray-500 mb-3 line-clamp-2">{offer.description}</p>
                  )}

                  <div className="flex flex-wrap gap-2 text-xs text-gray-400">
                    {offer.minOrderCents != null && offer.minOrderCents > 0 && (
                      <span className="bg-gray-100 rounded-full px-2.5 py-1">
                        Min. order ₹{(offer.minOrderCents / 100).toFixed(0)}
                      </span>
                    )}
                    {offer.validUntil && (
                      <span className="bg-gray-100 rounded-full px-2.5 py-1">
                        Until {new Date(offer.validUntil).toLocaleDateString()}
                      </span>
                    )}
                  </div>

                  <Link
                    to={`/vendors/${offer.vendorId}`}
                    className="mt-4 block w-full text-center bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-xl py-2.5 text-sm transition-colors"
                  >
                    Order now
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
