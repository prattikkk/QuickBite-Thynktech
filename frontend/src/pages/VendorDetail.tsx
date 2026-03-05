/**
 * VendorDetail – Deliveroo-style restaurant page
 * Hero image, sticky category nav, list-style menu, sticky basket bar
 */

import { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { vendorService, offerService, favoriteService } from '../services';
import { useCartStore, useToastStore } from '../store';
import { VendorDTO, MenuItemDTO, VendorOfferDTO } from '../types';
import { LoadingSpinner, MenuItemCard, FavoriteButton, VendorReviews } from '../components';
import ModifierSelector from '../components/ModifierSelector';
import type { SelectedModifier } from '../types/phase4.types';
import { modifierService } from '../services/modifier.service';
import { formatCurrencyCompact } from '../utils';
import { mapboxgl, MAP_STYLES, MAPBOX_TOKEN } from '../utils/mapbox';
import 'mapbox-gl/dist/mapbox-gl.css';

/* Gradient pool for hero */
const HERO_GRADIENTS = [
  'from-primary-500 to-cyan-600',
  'from-emerald-500 to-teal-600',
  'from-violet-500 to-purple-600',
  'from-amber-500 to-orange-600',
];

export default function VendorDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [vendor, setVendor] = useState<VendorDTO | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItemDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('');
  const { addItem, items: cartItems, getSubtotalCents } = useCartStore();
  const { success } = useToastStore();
  const categoryRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Modifier modal state
  const [modifierItem, setModifierItem] = useState<MenuItemDTO | null>(null);

  // Dietary filter state (Phase 1.3)
  const [activeDietaryFilter, setActiveDietaryFilter] = useState<string | null>(null);

  // Phase 2: vendor offers & item favorites
  const [vendorOffers, setVendorOffers] = useState<VendorOfferDTO[]>([]);
  const [itemFavorites, setItemFavorites] = useState<Set<string>>(new Set());

  // Group menu items by category (respecting dietary filter)
  const filteredMenuItems = useMemo(() => {
    if (!activeDietaryFilter) return menuItems;
    return menuItems.filter(item =>
      item.dietaryTags && item.dietaryTags.includes(activeDietaryFilter)
    );
  }, [menuItems, activeDietaryFilter]);

  // Extract all unique dietary tags present in menu
  const availableDietaryTags = useMemo(() => {
    const tags = new Set<string>();
    menuItems.forEach(item => {
      item.dietaryTags?.forEach(t => tags.add(t));
    });
    return Array.from(tags);
  }, [menuItems]);

  const categories = useMemo(() => {
    const map = new Map<string, MenuItemDTO[]>();
    filteredMenuItems.forEach((item) => {
      const cat = item.category || 'Other';
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat)!.push(item);
    });
    return Array.from(map.entries());
  }, [filteredMenuItems]);

  // Set initial active category
  useEffect(() => {
    if (categories.length > 0 && !activeCategory) {
      setActiveCategory(categories[0][0]);
    }
  }, [categories, activeCategory]);

  useEffect(() => {
    loadVendorAndMenu();
  }, [id]);

  const loadVendorAndMenu = async () => {
    if (!id) return;
    try {
      setLoading(true);
      const [vendorData, menuData] = await Promise.all([
        vendorService.getVendorById(id),
        vendorService.getVendorMenu(id, { page: 0, size: 100 }),
      ]);
      setVendor(vendorData);
      setMenuItems(Array.isArray(menuData) ? menuData : []);

      // Load vendor offers (Phase 2.2)
      offerService.getVendorOffers(id).then((offers) => {
        setVendorOffers(Array.isArray(offers) ? offers : []);
      }).catch(() => {});

      // Load item favorites (Phase 2.6)
      favoriteService.getFavorites('MENU_ITEM').then((favs) => {
        const favSet = new Set<string>();
        (Array.isArray(favs) ? favs : []).forEach((f: any) => { if (f.menuItemId) favSet.add(f.menuItemId); });
        setItemFavorites(favSet);
      }).catch(() => {});
    } catch (err: any) {
      setError(err.message || 'Failed to load vendor details');
    } finally {
      setLoading(false);
    }
  };

  const toggleItemFavorite = async (menuItemId: string) => {
    try {
      if (itemFavorites.has(menuItemId)) {
        await favoriteService.removeItemFavorite(menuItemId);
        setItemFavorites((prev) => { const next = new Set(prev); next.delete(menuItemId); return next; });
      } else {
        await favoriteService.addItemFavorite(menuItemId);
        setItemFavorites((prev) => new Set(prev).add(menuItemId));
      }
    } catch (err: any) {
      // silent
    }
  };

  const handleAddToCart = async (menuItem: MenuItemDTO) => {
    if (!vendor) return;
    try {
      const groups = await modifierService.getModifiers(menuItem.id);
      if (groups.length > 0) {
        setModifierItem(menuItem);
        return;
      }
    } catch { /* no modifiers */ }

    addItem({
      menuItemId: menuItem.id,
      menuItemName: menuItem.name,
      vendorId: vendor.id,
      vendorName: vendor.name,
      priceCents: menuItem.priceCents,
      imageUrl: menuItem.imageUrl,
    });
    success(`${menuItem.name} added to cart!`);
  };

  const handleModifiersConfirmed = (_modifiers: SelectedModifier[], totalExtraCents: number) => {
    if (!vendor || !modifierItem) return;
    addItem({
      menuItemId: modifierItem.id,
      menuItemName: modifierItem.name,
      vendorId: vendor.id,
      vendorName: vendor.name,
      priceCents: modifierItem.priceCents + totalExtraCents,
      imageUrl: modifierItem.imageUrl,
    });
    success(`${modifierItem.name} added to cart with customizations!`);
    setModifierItem(null);
  };

  const scrollToCategory = (cat: string) => {
    setActiveCategory(cat);
    categoryRefs.current[cat]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const cartItemCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);
  const cartTotal = getSubtotalCents();
  const heroGradient = HERO_GRADIENTS[(id?.charCodeAt(0) ?? 0) % HERO_GRADIENTS.length];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error || !vendor) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-charcoal mb-2">Error</h2>
          <p className="text-gray-500 mb-4">{error || 'Vendor not found'}</p>
          <button
            onClick={() => navigate('/vendors')}
            className="px-6 py-2.5 bg-primary-500 text-white rounded-full hover:bg-primary-600 font-semibold transition-colors"
          >
            Back to Restaurants
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface pb-28 md:pb-8">
      {/* ── Hero ── */}
      <div className={`relative h-52 sm:h-64 bg-gradient-to-br ${heroGradient}`}>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-8xl opacity-20">🍽️</span>
        </div>

        {/* Floating buttons */}
        <div className="absolute top-4 left-4">
          <button
            onClick={() => navigate('/vendors')}
            className="w-10 h-10 bg-white/90 backdrop-blur rounded-full flex items-center justify-center shadow-lg hover:bg-white transition-colors"
            aria-label="Back"
          >
            <svg className="w-5 h-5 text-charcoal" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
        </div>
        <div className="absolute top-4 right-4">
          <FavoriteButton vendorId={vendor.id} className="bg-white/90 backdrop-blur shadow-lg" />
        </div>
      </div>

      {/* ── Restaurant Info Card ── */}
      <div className="max-w-4xl mx-auto px-4 -mt-8 relative z-10">
        <div className="bg-white rounded-2xl shadow-lg p-5 sm:p-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-charcoal mb-2">{vendor.name}</h1>

          {vendor.description && (
            <p className="text-gray-500 text-sm mb-3">{vendor.description}</p>
          )}

          <div className="flex flex-wrap items-center gap-3 text-sm">
            {vendor.rating != null && vendor.rating > 0 && (
              <div className="flex items-center gap-1 bg-primary-50 text-primary-700 px-3 py-1 rounded-full font-semibold">
                <svg className="h-4 w-4 fill-current" viewBox="0 0 20 20">
                  <path d="M10 15l-5.878 3.09 1.123-6.545L.489 6.91l6.572-.955L10 0l2.939 5.955 6.572.955-4.756 4.635 1.123 6.545z" />
                </svg>
                <span>{vendor.rating.toFixed(1)}</span>
                {vendor.reviewCount > 0 && (
                  <span className="text-primary-500 font-normal">({vendor.reviewCount}+)</span>
                )}
              </div>
            )}

            <span className="text-gray-400 flex items-center gap-1">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
              </svg>
              {vendor.address}
            </span>

            <span className="text-gray-400">•</span>
            <span className="text-gray-400">{vendor.menuItemCount} items</span>

            {/* Smart ETA (Phase 1.5) */}
            {vendor.estimatedDeliveryMinutesMin && vendor.estimatedDeliveryMinutesMax && (
              <>
                <span className="text-gray-400">•</span>
                <span className="flex items-center gap-1 text-gray-500 font-semibold">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {vendor.estimatedDeliveryMinutesMin}–{vendor.estimatedDeliveryMinutesMax} min
                </span>
              </>
            )}

            {/* Vendor type badge (Phase 2.3) */}
            {vendor.vendorType && vendor.vendorType !== 'RESTAURANT' && (
              <>
                <span className="text-gray-400">•</span>
                <span className="bg-purple-50 text-purple-700 px-2 py-0.5 rounded-full text-xs font-semibold">
                  {vendor.vendorType}
                </span>
              </>
            )}

            {/* Open/Closed status (Phase 2.5) */}
            {vendor.isCurrentlyOpen === false && (
              <span className="bg-yellow-50 text-yellow-700 px-3 py-1 rounded-full font-semibold text-xs">
                {vendor.opensAt ? `Opens at ${vendor.opensAt}` : 'Currently Closed'}
              </span>
            )}

            {!vendor.active && (
              <span className="bg-yellow-50 text-yellow-700 px-3 py-1 rounded-full font-semibold text-xs">
                Currently Closed
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── Start Group Order (Phase 3.1) ── */}
      <div className="max-w-4xl mx-auto px-4 mt-4">
        <button
          onClick={() => navigate(`/group-order/new?vendorId=${id}`)}
          className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700 text-white py-3 rounded-2xl font-semibold shadow-lg shadow-purple-500/20 transition-all"
        >
          <span className="text-lg">👥</span>
          <span>Start Group Order</span>
          <span className="text-xs opacity-80 ml-1">Share with friends!</span>
        </button>
      </div>

      {/* ── Vendor Offers Banner (Phase 2.2) ── */}
      {vendorOffers.length > 0 && (
        <div className="max-w-4xl mx-auto px-4 mt-4">
          <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-1">
            {vendorOffers.map((offer) => (
              <div
                key={offer.id}
                className="min-w-[220px] bg-gradient-to-r from-rose-50 to-orange-50 border border-rose-200 rounded-2xl p-4 shrink-0"
              >
                <div className="flex items-center gap-2 mb-1">
                  <span className="bg-rose-500 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                    {offer.discountPercent ?? 0}% OFF
                  </span>
                </div>
                <h4 className="font-bold text-sm text-charcoal line-clamp-1">{offer.title}</h4>
                {offer.description && <p className="text-xs text-gray-500 line-clamp-1">{offer.description}</p>}
                {offer.minOrderCents != null && offer.minOrderCents > 0 && (
                  <p className="text-[10px] text-gray-400 mt-1">Min. order ₹{(offer.minOrderCents / 100).toFixed(0)}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Vendor Mini-Map with Delivery Radius ── */}
      {vendor.lat != null && vendor.lng != null && (
        <VendorMiniMap vendor={vendor} />
      )}

      {/* ── Dietary Filter Pills (Phase 1.3) ── */}
      {availableDietaryTags.length > 0 && (
        <div className="max-w-4xl mx-auto px-4 mt-4">
          <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
            <button
              onClick={() => setActiveDietaryFilter(null)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all border ${
                !activeDietaryFilter
                  ? 'bg-charcoal text-white border-charcoal'
                  : 'bg-white text-charcoal border-gray-200 hover:border-charcoal'
              }`}
            >
              All
            </button>
            {availableDietaryTags.map(tag => (
              <button
                key={tag}
                onClick={() => setActiveDietaryFilter(activeDietaryFilter === tag ? null : tag)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all border ${
                  activeDietaryFilter === tag
                    ? 'bg-primary-500 text-white border-primary-500'
                    : 'bg-white text-charcoal border-gray-200 hover:border-primary-300'
                }`}
              >
                {tag === 'VEGAN' ? '🌱 Vegan' : tag === 'VEGETARIAN' ? '🥬 Vegetarian' :
                 tag === 'HALAL' ? '☪️ Halal' : tag === 'GLUTEN_FREE' ? '🌾 Gluten Free' :
                 tag === 'DAIRY_FREE' ? '🥛 Dairy Free' : tag === 'NUT_FREE' ? '🥜 Nut Free' :
                 tag === 'KETO' ? '🥑 Keto' : tag === 'LOW_CALORIE' ? '🔥 Low Cal' : tag}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Category Navigation (sticky) ── */}
      {categories.length > 1 && (
        <div className="sticky top-16 z-30 bg-white border-b border-gray-100 mt-4">
          <div className="max-w-4xl mx-auto px-4">
            <div className="flex gap-1 overflow-x-auto scrollbar-hide py-3">
              {categories.map(([cat]) => (
                <button
                  key={cat}
                  onClick={() => scrollToCategory(cat)}
                  className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-all ${
                    activeCategory === cat
                      ? 'bg-primary-500 text-white'
                      : 'text-charcoal hover:bg-gray-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Menu Items ── */}
      <div className="max-w-4xl mx-auto px-4 mt-6">
        {menuItems.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-gray-400 text-lg">No menu items available</p>
          </div>
        ) : (
          categories.map(([cat, items]) => (
            <div
              key={cat}
              ref={(el) => { categoryRefs.current[cat] = el; }}
              className="mb-8 scroll-mt-32"
            >
              <h2 className="text-xl font-bold text-charcoal mb-4">{cat}</h2>
              <div className="space-y-3">
                {items.map((item) => (
                  <div key={item.id} className="relative">
                    <MenuItemCard
                      menuItem={item}
                      onAddToCart={handleAddToCart}
                      disabled={!vendor.active}
                    />
                    {/* Item-level favorite heart (Phase 2.6) */}
                    <button
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleItemFavorite(item.id); }}
                      className="absolute top-3 right-3 p-1.5 rounded-full bg-white/90 shadow-sm hover:bg-white transition-colors z-10"
                      title={itemFavorites.has(item.id) ? 'Remove from favorites' : 'Add to favorites'}
                    >
                      <svg
                        className={`w-4 h-4 transition-colors ${itemFavorites.has(item.id) ? 'text-red-500 fill-current' : 'text-gray-400'}`}
                        viewBox="0 0 24 24"
                        fill={itemFavorites.has(item.id) ? 'currentColor' : 'none'}
                        stroke="currentColor"
                        strokeWidth={2}
                      >
                        <path d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}

        {/* Reviews Section */}
        {id && (
          <div className="mt-12">
            <VendorReviews vendorId={id} />
          </div>
        )}
      </div>

      {/* ── Sticky Basket Bar ── */}
      {cartItemCount > 0 && (
        <div className="fixed bottom-16 md:bottom-0 left-0 right-0 z-40 px-4 pb-4 pt-2">
          <Link
            to="/cart"
            className="max-w-4xl mx-auto flex items-center justify-between bg-primary-500 hover:bg-primary-600 text-white px-6 py-4 rounded-2xl shadow-2xl shadow-primary-500/30 transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="bg-white/20 text-white text-sm font-bold px-2.5 py-1 rounded-lg">
                {cartItemCount}
              </span>
              <span className="font-bold text-lg">View Basket</span>
            </div>
            <span className="font-bold text-lg">{formatCurrencyCompact(cartTotal)}</span>
          </Link>
        </div>
      )}

      {/* ── Modifier Modal ── */}
      {modifierItem && (
        <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full sm:max-w-md max-h-[85vh] overflow-y-auto">
            <div className="sticky top-0 bg-white rounded-t-3xl sm:rounded-t-2xl px-6 pt-6 pb-4 border-b border-gray-100">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-bold text-charcoal">Customize: {modifierItem.name}</h3>
                <button
                  onClick={() => setModifierItem(null)}
                  className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center hover:bg-gray-200 transition-colors"
                >
                  <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="p-6">
              <ModifierSelector
                menuItemId={modifierItem.id}
                onSelectModifiers={handleModifiersConfirmed}
              />

              <button
                onClick={() => setModifierItem(null)}
                className="w-full mt-4 py-3 border border-gray-200 rounded-xl text-charcoal hover:bg-gray-50 font-semibold transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── VendorMiniMap – small map with delivery radius circle ─── */
function VendorMiniMap({ vendor }: { vendor: VendorDTO }) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);

  useEffect(() => {
    if (!mapContainer.current || !vendor.lat || !vendor.lng) return;

    const map = new mapboxgl.Map({
      container: mapContainer.current,
      style: MAP_STYLES.streets,
      center: [vendor.lng, vendor.lat],
      zoom: 13,
      interactive: true,
      accessToken: MAPBOX_TOKEN,
    });
    mapRef.current = map;

    /* Vendor marker */
    const el = document.createElement('div');
    el.className = 'vendor-minimap-marker';
    el.innerHTML = `
      <div style="width:36px;height:36px;background:#00CCBC;border-radius:50%;display:flex;align-items:center;
        justify-content:center;box-shadow:0 2px 8px rgba(0,204,188,.4);border:3px solid white;">
        <svg width="18" height="18" fill="white" viewBox="0 0 20 20">
          <path d="M10 2a6 6 0 00-6 6c0 4.5 6 10 6 10s6-5.5 6-10a6 6 0 00-6-6zm0 8a2 2 0 110-4 2 2 0 010 4z"/>
        </svg>
      </div>`;
    new mapboxgl.Marker({ element: el }).setLngLat([vendor.lng, vendor.lat]).addTo(map);

    /* Delivery radius circle */
    map.on('load', () => {
      const radiusKm = vendor.deliveryRadiusKm ?? 5;

      // Generate GeoJSON circle polygon (64-sided)
      const points = 64;
      const coords: [number, number][] = [];
      for (let i = 0; i <= points; i++) {
        const angle = (i / points) * 2 * Math.PI;
        const dx = radiusKm / (111.32 * Math.cos((vendor.lat! * Math.PI) / 180));
        const dy = radiusKm / 110.574;
        coords.push([vendor.lng! + dx * Math.cos(angle), vendor.lat! + dy * Math.sin(angle)]);
      }

      map.addSource('delivery-radius', {
        type: 'geojson',
        data: { type: 'Feature', geometry: { type: 'Polygon', coordinates: [coords] }, properties: {} },
      });

      map.addLayer({
        id: 'delivery-radius-fill',
        type: 'fill',
        source: 'delivery-radius',
        paint: { 'fill-color': '#00CCBC', 'fill-opacity': 0.08 },
      });

      map.addLayer({
        id: 'delivery-radius-border',
        type: 'line',
        source: 'delivery-radius',
        paint: { 'line-color': '#00CCBC', 'line-width': 2, 'line-dasharray': [4, 3] },
      });
    });

    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'bottom-right');

    return () => { map.remove(); };
  }, [vendor.lat, vendor.lng, vendor.deliveryRadiusKm]);

  return (
    <div className="max-w-4xl mx-auto px-4 mt-4">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
          <h3 className="text-sm font-bold text-charcoal flex items-center gap-2">
            <svg className="w-4 h-4 text-primary-500" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
            </svg>
            Restaurant location
          </h3>
          <span className="text-xs text-gray-400">
            {vendor.deliveryRadiusKm ?? 5} km delivery radius
          </span>
        </div>
        <div ref={mapContainer} className="w-full h-48" />
        <div className="px-4 py-2 bg-gray-50 text-xs text-gray-500 flex items-center gap-1">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a2 2 0 01-2.828 0l-4.243-4.243a8 8 0 1111.314 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          {vendor.address}
        </div>
      </div>
    </div>
  );
}