/**
 * VendorList – Deliveroo-inspired restaurant browse page
 * Features: hero banner carousel, deals section, reorder, popular section,
 *           category carousel, sort/filter, delivery fee & ETA on cards,
 *           rich skeleton loading states
 */

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { vendorService } from '../services/vendor.service';
import { orderService } from '../services/order.service';
import { collectionService } from '../services/collection.service';
import { offerService } from '../services/offer.service';
import { searchService } from '../services/search.service';
import { VendorDTO, CollectionDTO, VendorOfferDTO, SearchSuggestions } from '../types/vendor.types';
import { OrderDTO } from '../types/order.types';
import { FavoriteButton } from '../components';
import { CuisineFilter } from '../components/CuisineFilter';
import { useToastStore } from '../store/toastStore';
import { haversineKm, formatDistance } from '../utils/geo';
import { formatCurrencyCompact } from '../utils';
import { mapboxgl, MAP_STYLES, MAPBOX_TOKEN, DEFAULT_CENTER } from '../utils/mapbox';
import 'mapbox-gl/dist/mapbox-gl.css';

type SortOption = 'name' | 'rating' | 'reviewCount' | 'nearest';
type VendorTypeTab = 'ALL' | 'RESTAURANT' | 'GROCERY' | 'SHOP' | 'CAFE';

/* Gradient pool for restaurant cards without images */
const CARD_GRADIENTS = [
  'from-teal-400 to-cyan-500',
  'from-emerald-400 to-teal-500',
  'from-cyan-400 to-blue-500',
  'from-primary-400 to-primary-600',
  'from-violet-400 to-purple-500',
  'from-rose-400 to-pink-500',
  'from-amber-400 to-orange-500',
  'from-lime-400 to-green-500',
];

/* Hero promo banners for the carousel */
const PROMO_BANNERS = [
  {
    title: '25% off your first order',
    subtitle: 'Use code WELCOME25 at checkout',
    gradient: 'from-primary-500 to-teal-600',
    emoji: '🎉',
    badge: 'New user offer',
  },
  {
    title: 'Free delivery this weekend',
    subtitle: 'On orders above ₹500 · Limited time',
    gradient: 'from-violet-500 to-purple-600',
    emoji: '🚀',
    badge: 'Free delivery',
  },
  {
    title: 'Buy 1 Get 1 Free',
    subtitle: 'On selected restaurants · T&Cs apply',
    gradient: 'from-rose-500 to-pink-600',
    emoji: '🔥',
    badge: 'BOGO deal',
  },
  {
    title: 'Lunch deals from ₹99',
    subtitle: 'Weekdays 11AM – 3PM only',
    gradient: 'from-amber-500 to-orange-600',
    emoji: '🍱',
    badge: 'Lunch special',
  },
];

/* Deal cards */
const DEAL_CARDS = [
  { label: 'Up to 25% off', desc: 'On top-rated restaurants', icon: '🏷️', color: 'bg-primary-50 text-primary-700 border-primary-200' },
  { label: 'Free delivery', desc: 'Orders over ₹500', icon: '🚴', color: 'bg-green-50 text-green-700 border-green-200' },
  { label: 'Buy 1 Get 1', desc: 'Selected items', icon: '🎁', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  { label: '₹99 combos', desc: 'Lunch specials', icon: '⚡', color: 'bg-amber-50 text-amber-700 border-amber-200' },
];

/* Skeleton card for loading */
function SkeletonRestaurantCard() {
  return (
    <div className="bg-white rounded-2xl overflow-hidden shadow-sm animate-pulse">
      <div className="h-44 bg-gray-200" />
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="h-4 bg-gray-200 rounded-full w-2/3" />
          <div className="h-5 bg-gray-200 rounded-full w-12" />
        </div>
        <div className="h-3 bg-gray-200 rounded-full w-4/5" />
        <div className="flex gap-3">
          <div className="h-3 bg-gray-200 rounded-full w-16" />
          <div className="h-3 bg-gray-200 rounded-full w-16" />
          <div className="h-3 bg-gray-200 rounded-full w-12" />
        </div>
      </div>
    </div>
  );
}

export default function VendorList() {
  const [vendors, setVendors] = useState<VendorDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [cuisineFilter, setCuisineFilter] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('name');
  const [userLat, setUserLat] = useState<number | null>(null);
  const [userLng, setUserLng] = useState<number | null>(null);
  const [bannerIndex, setBannerIndex] = useState(0);
  const [recentOrders, setRecentOrders] = useState<OrderDTO[]>([]);
  const [reordering, setReordering] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [collections, setCollections] = useState<CollectionDTO[]>([]);
  const [liveOffers, setLiveOffers] = useState<VendorOfferDTO[]>([]);
  const [vendorTypeTab, setVendorTypeTab] = useState<VendorTypeTab>('ALL');
  const [suggestions, setSuggestions] = useState<SearchSuggestions | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const suggestionsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchWrapperRef = useRef<HTMLDivElement>(null);
  const { error: showError, success } = useToastStore();
  const navigate = useNavigate();

  // Auto-rotate banner
  useEffect(() => {
    const timer = setInterval(() => {
      setBannerIndex((i) => (i + 1) % PROMO_BANNERS.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  // Get user location
  useEffect(() => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserLat(pos.coords.latitude);
          setUserLng(pos.coords.longitude);
          setSortBy('nearest');
        },
        () => {},
        { enableHighAccuracy: false, timeout: 5000, maximumAge: 300000 },
      );
    }
  }, []);

  const getVendorDistance = useCallback((v: VendorDTO): number | null => {
    if (userLat == null || userLng == null || !v.lat || !v.lng) return null;
    return haversineKm(userLat, userLng, v.lat, v.lng);
  }, [userLat, userLng]);

  const getDeliveryTime = useCallback((v: VendorDTO): string => {
    const dist = getVendorDistance(v);
    if (dist == null) return '25–35 min';
    if (dist < 2) return '15–25 min';
    if (dist < 5) return '25–35 min';
    if (dist < 10) return '35–50 min';
    return '45–60 min';
  }, [getVendorDistance]);

  const getDeliveryFee = useCallback((v: VendorDTO): number => {
    const dist = getVendorDistance(v);
    if (dist == null) return 5000;
    if (dist < 3) return 2900;
    if (dist < 5) return 3900;
    if (dist < 10) return 5900;
    return 7900;
  }, [getVendorDistance]);

  const filteredVendors = useMemo(() => {
    let result = vendors;
    // Vendor type filter
    if (vendorTypeTab !== 'ALL') {
      result = result.filter((v) => v.vendorType === vendorTypeTab);
    }
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (v) =>
          v.name.toLowerCase().includes(query) ||
          v.description?.toLowerCase().includes(query) ||
          v.address?.toLowerCase().includes(query),
      );
    }
    if (cuisineFilter) {
      const kw = cuisineFilter.toLowerCase();
      result = result.filter(
        (v) =>
          v.name.toLowerCase().includes(kw) ||
          v.description?.toLowerCase().includes(kw),
      );
    }
    result = [...result].sort((a, b) => {
      // Always push closed vendors to bottom
      const aOpen = a.isCurrentlyOpen !== false;
      const bOpen = b.isCurrentlyOpen !== false;
      if (aOpen !== bOpen) return aOpen ? -1 : 1;

      if (sortBy === 'rating') return (b.rating ?? 0) - (a.rating ?? 0);
      if (sortBy === 'reviewCount') return (b.reviewCount ?? 0) - (a.reviewCount ?? 0);
      if (sortBy === 'nearest' && userLat != null && userLng != null) {
        const distA = a.lat && a.lng ? haversineKm(userLat, userLng, a.lat, a.lng) : 9999;
        const distB = b.lat && b.lng ? haversineKm(userLat, userLng, b.lat, b.lng) : 9999;
        return distA - distB;
      }
      return a.name.localeCompare(b.name);
    });
    return result;
  }, [vendors, searchQuery, cuisineFilter, sortBy, userLat, userLng, vendorTypeTab]);

  // Popular vendors (top-rated)
  const popularVendors = useMemo(
    () => [...vendors].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)).slice(0, 6),
    [vendors],
  );

  useEffect(() => {
    loadVendors();
    loadRecentOrders();
    loadCollections();
    loadLiveOffers();
  }, []);

  // Search typeahead
  useEffect(() => {
    if (suggestionsTimer.current) clearTimeout(suggestionsTimer.current);
    if (!searchQuery.trim() || searchQuery.trim().length < 2) {
      setSuggestions(null);
      setShowSuggestions(false);
      return;
    }
    suggestionsTimer.current = setTimeout(async () => {
      try {
        const data = await searchService.getSuggestions(searchQuery.trim());
        setSuggestions(data);
        setShowSuggestions(true);
      } catch {
        // silent
      }
    }, 300);
    return () => { if (suggestionsTimer.current) clearTimeout(suggestionsTimer.current); };
  }, [searchQuery]);

  // Close suggestions on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchWrapperRef.current && !searchWrapperRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const loadVendors = async () => {
    try {
      setLoading(true);
      const data = await vendorService.getAllVendors();
      setVendors(data);
    } catch (error: any) {
      showError('Failed to load restaurants. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const loadRecentOrders = async () => {
    try {
      const data = await orderService.getMyOrders({ page: 0, size: 5 });
      const list = (data as any)?.content || data || [];
      setRecentOrders(Array.isArray(list) ? list.filter((o: OrderDTO) => o.status === 'DELIVERED') : []);
    } catch {
      // silent – reorder section is optional
    }
  };

  const loadCollections = async () => {
    try {
      const data = await collectionService.getCollections();
      setCollections(Array.isArray(data) ? data : []);
    } catch {
      // silent
    }
  };

  const loadLiveOffers = async () => {
    try {
      const data = await offerService.getActiveOffers();
      setLiveOffers(Array.isArray(data) ? data.slice(0, 4) : []);
    } catch {
      // silent
    }
  };

  const handleReorder = async (orderId: string) => {
    try {
      setReordering(orderId);
      const newOrder = await orderService.reorder(orderId);
      success('Reorder placed!');
      navigate(`/orders/${newOrder.id}`);
    } catch (err: any) {
      showError(err.message || 'Failed to reorder');
    } finally {
      setReordering(null);
    }
  };

  /* ─── Render helpers ─── */

  const renderVendorCard = (vendor: VendorDTO, idx: number) => {
    const dist = getVendorDistance(vendor);
    const gradient = CARD_GRADIENTS[idx % CARD_GRADIENTS.length];
    const fee = getDeliveryFee(vendor);
    const isFreeDelivery = fee <= 2900;
    const isClosed = vendor.isCurrentlyOpen === false;

    return (
      <Link
        key={vendor.id}
        to={`/vendors/${vendor.id}`}
        className={`bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 group ${isClosed ? 'opacity-60 grayscale-[30%]' : ''}`}
      >
        {/* Image / Gradient */}
        <div className={`relative h-44 bg-gradient-to-br ${gradient} overflow-hidden`}>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-6xl opacity-30 group-hover:scale-110 transition-transform duration-300">🍽️</span>
          </div>

          {/* Top-left badges */}
          <div className="absolute top-3 left-3 flex flex-col gap-1.5">
            {isClosed ? (
              <span className="bg-white/90 backdrop-blur text-gray-500 text-xs font-bold px-2.5 py-1 rounded-full">
                {vendor.opensAt ? `Opens ${vendor.opensAt}` : 'Closed'}
              </span>
            ) : (
              <span className="bg-white/90 backdrop-blur text-green-600 text-xs font-bold px-2.5 py-1 rounded-full">
                Open
              </span>
            )}
            {idx % 3 === 0 && (
              <span className="bg-rose-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                20% OFF
              </span>
            )}
            {isFreeDelivery && (
              <span className="bg-green-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                Free delivery
              </span>
            )}
          </div>

          <div className="absolute top-3 right-3">
            <FavoriteButton vendorId={vendor.id} className="bg-white/90 backdrop-blur shadow-sm" />
          </div>

          {/* Bottom: delivery time pill */}
          <div className="absolute bottom-3 left-3 flex items-center gap-2">
            <span className="bg-white/95 backdrop-blur text-charcoal text-xs font-bold px-3 py-1.5 rounded-full shadow-sm flex items-center gap-1">
              <svg className="w-3.5 h-3.5 text-primary-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {getDeliveryTime(vendor)}
            </span>
          </div>
        </div>

        {/* Info */}
        <div className="p-4">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h3 className="text-base font-bold text-charcoal line-clamp-1 group-hover:text-primary-600 transition-colors">
              {vendor.name}
            </h3>
            {vendor.rating != null && vendor.rating > 0 && (
              <div className="flex items-center gap-1 bg-primary-50 text-primary-700 px-2 py-0.5 rounded-full shrink-0">
                <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 20 20">
                  <path d="M10 15l-5.878 3.09 1.123-6.545L.489 6.91l6.572-.955L10 0l2.939 5.955 6.572.955-4.756 4.635 1.123 6.545z" />
                </svg>
                <span className="text-xs font-bold">{vendor.rating.toFixed(1)}</span>
              </div>
            )}
          </div>

          {vendor.description && (
            <p className="text-sm text-gray-500 line-clamp-1 mb-2">{vendor.description}</p>
          )}

          <div className="flex items-center gap-3 text-xs text-gray-400 font-medium">
            {dist != null && (
              <span className="flex items-center gap-1">
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                </svg>
                {formatDistance(dist)}
              </span>
            )}
            <span className="flex items-center gap-1">
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
              </svg>
              {isFreeDelivery ? (
                <span className="text-green-600 font-semibold">Free</span>
              ) : (
                formatCurrencyCompact(fee)
              )}
              {' delivery'}
            </span>
            {vendor.menuItemCount > 0 && <span>{vendor.menuItemCount} items</span>}
            {/* Smart ETA (Phase 1.5) */}
            {vendor.estimatedDeliveryMinutesMin && vendor.estimatedDeliveryMinutesMax && (
              <span className="flex items-center gap-1">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {vendor.estimatedDeliveryMinutesMin}\u2013{vendor.estimatedDeliveryMinutesMax} min
              </span>
            )}
          </div>
        </div>
      </Link>
    );
  };

  return (
    <div className="min-h-screen bg-surface pb-20 md:pb-8">

      {/* ═══ HERO BANNER CAROUSEL ═══ */}
      <div className="relative overflow-hidden">
        <div
          className="flex transition-transform duration-700 ease-in-out"
          style={{ transform: `translateX(-${bannerIndex * 100}%)` }}
        >
          {PROMO_BANNERS.map((b, i) => (
            <div
              key={i}
              className={`min-w-full bg-gradient-to-br ${b.gradient} text-white`}
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 flex items-center justify-between">
                <div className="max-w-lg">
                  <span className="inline-block px-3 py-1 bg-white/20 backdrop-blur rounded-full text-xs font-bold mb-3">
                    {b.badge}
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2">
                    {b.title}
                  </h2>
                  <p className="text-white/80 text-sm sm:text-base">{b.subtitle}</p>
                </div>
                <span className="text-6xl sm:text-8xl hidden sm:block opacity-80">{b.emoji}</span>
              </div>
            </div>
          ))}
        </div>
        {/* Dots */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-2">
          {PROMO_BANNERS.map((_, i) => (
            <button
              key={i}
              onClick={() => setBannerIndex(i)}
              className={`w-2 h-2 rounded-full transition-all ${
                i === bannerIndex ? 'bg-white w-6' : 'bg-white/40'
              }`}
              aria-label={`Go to banner ${i + 1}`}
            />
          ))}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* ═══ SEARCH BAR (Sticky) with typeahead ═══ */}
        <div className="sticky top-16 z-30 bg-surface/95 backdrop-blur-md pt-4 pb-2 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="relative max-w-2xl" ref={searchWrapperRef}>
            <input
              type="text"
              placeholder="Search for restaurants, dishes, or cuisines..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => { if (suggestions) setShowSuggestions(true); }}
              aria-label="Search restaurants"
              className="w-full pl-12 pr-10 py-3 rounded-2xl bg-white text-charcoal placeholder-gray-400 shadow-sm border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent text-sm font-medium"
            />
            <svg
              className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            {searchQuery && (
              <button
                onClick={() => { setSearchQuery(''); setSuggestions(null); setShowSuggestions(false); }}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                aria-label="Clear"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}

            {/* Suggestions dropdown */}
            {showSuggestions && suggestions && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden z-50 max-h-80 overflow-y-auto">
                {suggestions.vendors && suggestions.vendors.length > 0 && (
                  <div className="p-3">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Restaurants</p>
                    {suggestions.vendors.map((v: any) => (
                      <Link
                        key={v.id}
                        to={`/vendors/${v.id}`}
                        className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-50 transition-colors"
                        onClick={() => { setShowSuggestions(false); searchService.saveSearch(searchQuery).catch(() => {}); }}
                      >
                        <span className="text-lg">🍽️</span>
                        <div>
                          <p className="text-sm font-semibold text-charcoal">{v.name}</p>
                          {v.cuisineType && <p className="text-xs text-gray-400">{v.cuisineType}</p>}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
                {suggestions.dishes && suggestions.dishes.length > 0 && (
                  <div className="p-3 border-t border-gray-50">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Dishes</p>
                    {suggestions.dishes.map((d: any, i: number) => (
                      <div
                        key={i}
                        className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-50 transition-colors cursor-pointer"
                        onClick={() => { setSearchQuery(typeof d === 'string' ? d : d.name || ''); setShowSuggestions(false); }}
                      >
                        <span className="text-lg">🍲</span>
                        <p className="text-sm text-charcoal">{typeof d === 'string' ? d : d.name || 'Unknown dish'}</p>
                      </div>
                    ))}
                  </div>
                )}
                {suggestions.cuisines && suggestions.cuisines.length > 0 && (
                  <div className="p-3 border-t border-gray-50">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Cuisines</p>
                    {suggestions.cuisines.map((c: string, i: number) => (
                      <div
                        key={i}
                        className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-50 transition-colors cursor-pointer"
                        onClick={() => { setCuisineFilter(c); setSearchQuery(''); setShowSuggestions(false); }}
                      >
                        <span className="text-lg">🏷️</span>
                        <p className="text-sm text-charcoal">{c}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ═══ VENDOR TYPE TABS ═══ */}
        <div className="flex items-center gap-2 mt-4 overflow-x-auto scrollbar-hide pb-1">
          {([
            { key: 'ALL', label: 'All', icon: '🍽️' },
            { key: 'RESTAURANT', label: 'Restaurants', icon: '🍔' },
            { key: 'GROCERY', label: 'Grocery', icon: '🛒' },
            { key: 'SHOP', label: 'Shops', icon: '🏪' },
            { key: 'CAFE', label: 'Cafés', icon: '☕' },
          ] as { key: VendorTypeTab; label: string; icon: string }[]).map((t) => (
            <button
              key={t.key}
              onClick={() => setVendorTypeTab(t.key)}
              className={`flex items-center gap-1.5 px-4 py-2.5 rounded-full text-sm font-semibold whitespace-nowrap transition-all ${
                vendorTypeTab === t.key
                  ? 'bg-primary-500 text-white shadow-sm'
                  : 'bg-white text-charcoal border border-gray-200 hover:border-primary-300'
              }`}
            >
              <span>{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>

        {/* ═══ CUISINE CATEGORY CAROUSEL ═══ */}
        <div className="mt-4">
          <CuisineFilter selected={cuisineFilter} onChange={setCuisineFilter} />
        </div>

        {/* Only show enriched sections when no search or filter is active */}
        {!searchQuery && !cuisineFilter && (
          <>
            {/* ═══ CURATED COLLECTIONS ═══ */}
            {collections.length > 0 && (
              <section className="mt-8">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-extrabold text-charcoal">Curated for you</h2>
                </div>
                <div className="flex gap-4 overflow-x-auto scrollbar-hide pb-2">
                  {collections.map((coll, i) => (
                    <Link
                      key={coll.id}
                      to={`/collections/${coll.slug}`}
                      className="min-w-[200px] sm:min-w-[240px] bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition-all shrink-0 group"
                    >
                      <div className={`h-24 bg-gradient-to-br ${CARD_GRADIENTS[i % CARD_GRADIENTS.length]} relative overflow-hidden`}>
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="text-4xl opacity-30">📚</span>
                        </div>
                        <div className="absolute bottom-2 right-2 bg-white/90 text-xs font-bold px-2 py-1 rounded-full text-charcoal">
                          {coll.vendorCount} places
                        </div>
                      </div>
                      <div className="p-3">
                        <h3 className="text-sm font-bold text-charcoal line-clamp-1 group-hover:text-primary-600 transition-colors">
                          {coll.title}
                        </h3>
                        {coll.description && (
                          <p className="text-xs text-gray-400 line-clamp-1 mt-0.5">{coll.description}</p>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* ═══ LIVE DEALS / OFFERS SECTION ═══ */}
            <section className="mt-8">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-extrabold text-charcoal">Deals & offers</h2>
                {liveOffers.length > 0 && (
                  <Link to="/offers" className="text-sm font-semibold text-primary-600 hover:text-primary-700">
                    View all
                  </Link>
                )}
              </div>
              {liveOffers.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {liveOffers.map((offer) => (
                    <Link
                      key={offer.id}
                      to={`/vendors/${offer.vendorId}`}
                      className="bg-gradient-to-br from-rose-50 to-orange-50 border border-rose-200 rounded-2xl p-4 hover:shadow-md transition-all group"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-2xl group-hover:scale-110 transition-transform">🏷️</span>
                        <span className="bg-rose-500 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                          {offer.discountPercent ?? 0}% OFF
                        </span>
                      </div>
                      <h3 className="font-bold text-sm text-charcoal mb-0.5 line-clamp-1">{offer.title}</h3>
                      <p className="text-xs text-gray-500 line-clamp-1">{offer.vendorName}</p>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {DEAL_CARDS.map((d, i) => (
                    <div
                      key={i}
                      className={`${d.color} border rounded-2xl p-4 hover:shadow-md transition-all cursor-pointer group`}
                    >
                      <span className="text-2xl mb-2 block group-hover:scale-110 transition-transform">{d.icon}</span>
                      <h3 className="font-bold text-sm mb-0.5">{d.label}</h3>
                      <p className="text-xs opacity-70">{d.desc}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* ═══ ORDER AGAIN (REORDER) ═══ */}
            {recentOrders.length > 0 && (
              <section className="mt-8">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-extrabold text-charcoal">Order again</h2>
                  <Link to="/orders" className="text-sm font-semibold text-primary-600 hover:text-primary-700">
                    View all
                  </Link>
                </div>
                <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-2">
                  {recentOrders.slice(0, 5).map((order) => (
                    <div
                      key={order.id}
                      className="min-w-[240px] bg-white rounded-2xl shadow-sm border border-gray-100 p-4 flex gap-3 items-center shrink-0 hover:shadow-md transition-all"
                    >
                      <div className="w-12 h-12 bg-primary-50 rounded-xl flex items-center justify-center text-xl shrink-0">
                        🍽️
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-sm font-bold text-charcoal line-clamp-1">{order.vendorName || 'Restaurant'}</h4>
                        <p className="text-xs text-gray-400">{order.items?.length || 0} items · {formatCurrencyCompact(order.totalCents)}</p>
                      </div>
                      <button
                        onClick={() => handleReorder(order.id)}
                        disabled={reordering === order.id}
                        className="px-3 py-1.5 bg-primary-500 text-white text-xs font-bold rounded-full hover:bg-primary-600 transition-colors shrink-0 disabled:opacity-50"
                      >
                        {reordering === order.id ? '...' : 'Reorder'}
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* ═══ POPULAR NEAR YOU ═══ */}
            {popularVendors.length > 0 && !loading && (
              <section className="mt-8">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-extrabold text-charcoal">Popular near you 🔥</h2>
                </div>
                <div className="flex gap-4 overflow-x-auto scrollbar-hide pb-2">
                  {popularVendors.map((v, i) => {
                    const gradient = CARD_GRADIENTS[i % CARD_GRADIENTS.length];
                    return (
                      <Link
                        key={v.id}
                        to={`/vendors/${v.id}`}
                        className="min-w-[200px] sm:min-w-[220px] bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition-all shrink-0 group"
                      >
                        <div className={`h-28 bg-gradient-to-br ${gradient} relative overflow-hidden`}>
                          <div className="absolute inset-0 flex items-center justify-center">
                            <span className="text-4xl opacity-30 group-hover:scale-110 transition-transform">🍽️</span>
                          </div>
                          <div className="absolute bottom-2 left-2">
                            <span className="bg-white/90 backdrop-blur text-charcoal text-[10px] font-bold px-2 py-1 rounded-full">
                              {getDeliveryTime(v)}
                            </span>
                          </div>
                          {v.rating != null && v.rating > 0 && (
                            <div className="absolute top-2 right-2 bg-white/90 backdrop-blur rounded-full px-1.5 py-0.5 flex items-center gap-0.5">
                              <svg className="h-3 w-3 text-primary-500 fill-current" viewBox="0 0 20 20">
                                <path d="M10 15l-5.878 3.09 1.123-6.545L.489 6.91l6.572-.955L10 0l2.939 5.955 6.572.955-4.756 4.635 1.123 6.545z" />
                              </svg>
                              <span className="text-[10px] font-bold text-charcoal">{v.rating.toFixed(1)}</span>
                            </div>
                          )}
                        </div>
                        <div className="p-3">
                          <h3 className="text-sm font-bold text-charcoal line-clamp-1 group-hover:text-primary-600 transition-colors">
                            {v.name}
                          </h3>
                          <p className="text-xs text-gray-400 line-clamp-1 mt-0.5">{v.description}</p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}

        {/* ═══ SORT PILLS ═══ */}
        <div className="flex items-center gap-2 mt-8 overflow-x-auto scrollbar-hide pb-1">
          <span className="text-sm font-bold text-charcoal shrink-0 mr-1">Sort:</span>
          {(['name', 'rating', 'reviewCount', ...(userLat != null ? ['nearest'] : [])] as SortOption[]).map((opt) => {
            const labels: Record<SortOption, string> = {
              name: 'A – Z',
              rating: '⭐ Rating',
              reviewCount: '💬 Reviews',
              nearest: '📍 Nearest',
            };
            return (
              <button
                key={opt}
                onClick={() => setSortBy(opt)}
                className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-all ${
                  sortBy === opt
                    ? 'bg-charcoal text-white'
                    : 'bg-white text-charcoal border border-gray-200 hover:border-charcoal'
                }`}
              >
                {labels[opt]}
              </button>
            );
          })}
        </div>

        {/* Result count + View toggle */}
        <div className="flex items-center justify-between mt-5 mb-4">
          <p className="text-sm text-gray-500 font-medium">
            {filteredVendors.length} {filteredVendors.length === 1 ? 'restaurant' : 'restaurants'} found
          </p>
          <div className="flex items-center bg-white border border-gray-200 rounded-full p-0.5">
            <button
              onClick={() => setViewMode('list')}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                viewMode === 'list' ? 'bg-charcoal text-white' : 'text-gray-500 hover:text-charcoal'
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 10h16M4 14h16M4 18h16" />
              </svg>
              List
            </button>
            <button
              onClick={() => setViewMode('map')}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                viewMode === 'map' ? 'bg-charcoal text-white' : 'text-gray-500 hover:text-charcoal'
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
              </svg>
              Map
            </button>
          </div>
        </div>

        {/* ═══ MAP VIEW ═══ */}
        {viewMode === 'map' && !loading && filteredVendors.length > 0 && (
          <VendorMapView
            vendors={filteredVendors}
            userLat={userLat}
            userLng={userLng}
            getDeliveryTime={getDeliveryTime}
            navigate={navigate}
          />
        )}

        {/* ═══ VENDOR GRID ═══ */}
        {viewMode === 'list' && loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonRestaurantCard key={i} />
            ))}
          </div>
        ) : viewMode === 'list' && filteredVendors.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-20 h-20 mx-auto bg-gray-100 rounded-full flex items-center justify-center mb-4">
              <svg className="h-10 w-10 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-charcoal">No restaurants found</h3>
            <p className="text-sm text-gray-500 mt-1">
              {searchQuery ? 'Try adjusting your search' : 'No restaurants available at the moment'}
            </p>
          </div>
        ) : viewMode === 'list' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredVendors.map((vendor, idx) => renderVendorCard(vendor, idx))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* ─── VendorMapView – Map with vendor markers ─── */
function VendorMapView({
  vendors,
  userLat,
  userLng,
  getDeliveryTime,
  navigate,
}: {
  vendors: VendorDTO[];
  userLat: number | null;
  userLng: number | null;
  getDeliveryTime: (v: VendorDTO) => string;
  navigate: (path: string) => void;
}) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);

  useEffect(() => {
    if (!mapContainer.current) return;

    const center: [number, number] =
      userLat != null && userLng != null
        ? [userLng, userLat]
        : DEFAULT_CENTER;

    const map = new mapboxgl.Map({
      container: mapContainer.current,
      style: MAP_STYLES.streets,
      center,
      zoom: 12,
      accessToken: MAPBOX_TOKEN,
    });
    mapRef.current = map;
    map.addControl(new mapboxgl.NavigationControl(), 'bottom-right');

    /* User location marker */
    if (userLat != null && userLng != null) {
      const userEl = document.createElement('div');
      userEl.innerHTML = `<div style="width:14px;height:14px;background:#4285F4;border:3px solid white;border-radius:50%;box-shadow:0 0 0 4px rgba(66,133,244,.3);"></div>`;
      new mapboxgl.Marker({ element: userEl }).setLngLat([userLng, userLat]).addTo(map);
    }

    return () => { map.remove(); };
  }, [userLat, userLng]);

  /* Update vendor markers when list changes */
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Remove old markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const bounds = new mapboxgl.LngLatBounds();
    let hasPoints = false;

    vendors.forEach((v) => {
      if (!v.lat || !v.lng) return;
      hasPoints = true;
      bounds.extend([v.lng, v.lat]);

      const el = document.createElement('div');
      el.style.cursor = 'pointer';
      el.innerHTML = `
        <div style="background:#00CCBC;color:white;border-radius:12px;padding:4px 10px;font-size:11px;
          font-weight:700;white-space:nowrap;box-shadow:0 2px 8px rgba(0,204,188,.4);border:2px solid white;
          display:flex;align-items:center;gap:4px;">
          <span>${v.name.length > 16 ? v.name.slice(0, 14) + '…' : v.name}</span>
          ${v.rating ? `<span style="opacity:.7">★${v.rating.toFixed(1)}</span>` : ''}
        </div>
        <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;
          border-top:6px solid #00CCBC;margin:0 auto;"></div>`;

      const popup = new mapboxgl.Popup({ offset: 25, closeButton: false, maxWidth: '220px' })
        .setHTML(`
          <div style="font-family:'Plus Jakarta Sans',sans-serif;">
            <h4 style="margin:0 0 4px;font-size:14px;font-weight:700;color:#2E3333;">${v.name}</h4>
            ${v.rating ? `<div style="font-size:12px;color:#00CCBC;margin-bottom:4px;">★ ${v.rating.toFixed(1)}${v.reviewCount ? ` (${v.reviewCount})` : ''}</div>` : ''}
            <div style="font-size:11px;color:#999;margin-bottom:6px;">${getDeliveryTime(v)} delivery</div>
            <div style="font-size:12px;color:#00CCBC;font-weight:600;cursor:pointer;"
              onmouseover="this.style.textDecoration='underline'"
              onmouseout="this.style.textDecoration='none'"
              id="popup-link-${v.id}">View menu →</div>
          </div>
        `);

      popup.on('open', () => {
        setTimeout(() => {
          const link = document.getElementById(`popup-link-${v.id}`);
          link?.addEventListener('click', () => navigate(`/vendors/${v.id}`));
        }, 0);
      });

      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([v.lng, v.lat])
        .setPopup(popup)
        .addTo(map);

      markersRef.current.push(marker);
    });

    if (userLat != null && userLng != null) {
      bounds.extend([userLng, userLat]);
      hasPoints = true;
    }

    if (hasPoints) {
      map.fitBounds(bounds, { padding: 60, maxZoom: 14 });
    }
  }, [vendors, userLat, userLng, getDeliveryTime, navigate]);

  return (
    <div className="mb-6 rounded-2xl overflow-hidden shadow-sm border border-gray-100">
      <div ref={mapContainer} className="w-full h-[420px]" />
      <div className="bg-white px-4 py-2 text-xs text-gray-400 flex items-center gap-1">
        <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
        </svg>
        Tap a restaurant to see details · {vendors.filter(v => v.lat && v.lng).length} shown on map
      </div>
    </div>
  );
}
