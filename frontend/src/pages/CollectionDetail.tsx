/**
 * CollectionDetail — shows vendors in a curated collection
 */

import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { collectionService } from '../services/collection.service';
import { CollectionDTO, VendorDTO } from '../types';
import { LoadingSpinner, FavoriteButton } from '../components';
import { useToastStore } from '../store';

const CARD_GRADIENTS = [
  'from-teal-400 to-cyan-500',
  'from-emerald-400 to-teal-500',
  'from-cyan-400 to-blue-500',
  'from-primary-400 to-primary-600',
  'from-violet-400 to-purple-500',
  'from-rose-400 to-pink-500',
];

export default function CollectionDetail() {
  const { slug } = useParams<{ slug: string }>();
  const [collection, setCollection] = useState<CollectionDTO | null>(null);
  const [vendors, setVendors] = useState<VendorDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const { error: showError } = useToastStore();

  useEffect(() => {
    if (!slug) return;
    loadCollection();
  }, [slug]);

  const loadCollection = async () => {
    try {
      setLoading(true);
      const [coll, vends] = await Promise.all([
        collectionService.getBySlug(slug!),
        collectionService.getCollectionVendors(slug!),
      ]);
      setCollection(coll);
      setVendors(Array.isArray(vends) ? vends : []);
    } catch (err: any) {
      showError(err?.message || 'Failed to load collection');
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

  if (!collection) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500 mb-4">Collection not found</p>
          <Link to="/vendors" className="text-primary-600 font-semibold hover:underline">
            Back to restaurants
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface pb-20 md:pb-8">
      {/* Hero */}
      <div className="bg-gradient-to-br from-primary-500 to-teal-600 text-white">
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
            {collection.title}
          </h1>
          {collection.description && (
            <p className="text-white/80 text-lg max-w-2xl">{collection.description}</p>
          )}
          <p className="mt-3 text-white/60 text-sm">
            {vendors.length} restaurant{vendors.length !== 1 ? 's' : ''} in this collection
          </p>
        </div>
      </div>

      {/* Vendor grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {vendors.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm p-12 text-center">
            <p className="text-gray-500">No restaurants in this collection yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {vendors.map((vendor, idx) => (
              <Link
                key={vendor.id}
                to={`/vendors/${vendor.id}`}
                className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 group"
              >
                <div className={`relative h-40 bg-gradient-to-br ${CARD_GRADIENTS[idx % CARD_GRADIENTS.length]} overflow-hidden`}>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-5xl opacity-30">🍽️</span>
                  </div>
                  <div className="absolute top-3 left-3">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${vendor.isCurrentlyOpen !== false ? 'bg-white/90 text-green-600' : 'bg-white/90 text-gray-500'}`}>
                      {vendor.isCurrentlyOpen !== false ? 'Open' : vendor.opensAt ? `Opens ${vendor.opensAt}` : 'Closed'}
                    </span>
                  </div>
                  <div className="absolute top-3 right-3">
                    <FavoriteButton vendorId={vendor.id} className="bg-white/90 shadow-sm" />
                  </div>
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h3 className="font-bold text-charcoal group-hover:text-primary-600 transition-colors line-clamp-1">
                      {vendor.name}
                    </h3>
                    {vendor.rating != null && vendor.rating > 0 && (
                      <span className="flex items-center gap-1 bg-primary-50 text-primary-700 px-2 py-0.5 rounded-full text-xs font-bold shrink-0">
                        ★ {vendor.rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                  {vendor.description && (
                    <p className="text-sm text-gray-500 line-clamp-1 mb-2">{vendor.description}</p>
                  )}
                  <div className="flex items-center gap-3 text-xs text-gray-400">
                    {vendor.cuisineType && <span>{vendor.cuisineType}</span>}
                    {vendor.estimatedDeliveryMinutesMin && vendor.estimatedDeliveryMinutesMax && (
                      <span>{vendor.estimatedDeliveryMinutesMin}–{vendor.estimatedDeliveryMinutesMax} min</span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
