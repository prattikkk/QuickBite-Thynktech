/**
 * Header component – Deliveroo-style top bar with location + persistent search + cart drawer
 */

import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks';
import { useCartStore } from '../store';
import NotificationBell from './NotificationBell';
import CartDrawer from './CartDrawer';
import { reverseGeocode } from '../utils/geo';

export default function Header() {
  const { isAuthenticated, user, logout, isCustomer, isVendor, isDriver, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [locationName, setLocationName] = useState<string>('Your location');
  const [locLoading, setLocLoading] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemCount = useCartStore((s) => s.items.reduce((sum, i) => sum + i.quantity, 0));

  const isLanding = location.pathname === '/' && !isAuthenticated;

  // Reverse-geocode user location for header display
  useEffect(() => {
    if (!isAuthenticated) return;
    const cached = sessionStorage.getItem('qb_location_name');
    if (cached) { setLocationName(cached); return; }

    if (!('geolocation' in navigator)) return;
    setLocLoading(true);
    const controller = new AbortController();

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const result = await reverseGeocode(pos.coords.latitude, pos.coords.longitude, controller.signal);
          if (result?.address) {
            // Extract a short neighbourhood/city name
            const parts = result.address.split(',').map((s: string) => s.trim());
            const short = parts.length >= 2 ? `${parts[0]}, ${parts[1]}` : parts[0];
            setLocationName(short);
            sessionStorage.setItem('qb_location_name', short);
          }
        } catch { /* ignore */ }
        setLocLoading(false);
      },
      () => setLocLoading(false),
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 300000 },
    );

    return () => controller.abort();
  }, [isAuthenticated]);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
  };

  return (
    <header className={`sticky top-0 z-40 transition-colors ${
      isLanding
        ? 'bg-charcoal border-b border-white/10'
        : 'bg-white border-b border-gray-100'
    }`} role="banner">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">

          {/* Left: Logo */}
          <Link
            to="/"
            className="flex items-center gap-2 shrink-0"
            aria-label="QuickBite Home"
          >
            <div className="w-9 h-9 bg-primary-500 rounded-xl flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path d="M3 1a1 1 0 000 2h1.22l.305 1.222a.997.997 0 00.01.042l1.358 5.43-.893.892C3.74 11.846 4.632 14 6.414 14H15a1 1 0 000-2H6.414l1-1H14a1 1 0 00.894-.553l3-6A1 1 0 0017 3H6.28l-.31-1.243A1 1 0 005 1H3zM16 16.5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zM6.5 18a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" />
              </svg>
            </div>
            <span className={`text-xl font-extrabold tracking-tight hidden sm:block ${
              isLanding ? 'text-white' : 'text-charcoal'
            }`}>
              QuickBite
            </span>
          </Link>

          {/* Center: Delivery address (customer only) */}
          {isAuthenticated && isCustomer() && (
            <button
              className="hidden md:flex items-center gap-2 px-4 py-2 bg-gray-50 hover:bg-gray-100 rounded-full transition-colors max-w-xs"
              onClick={() => navigate('/settings')}
              title="Change delivery address"
            >
              <svg className="w-4 h-4 text-primary-500 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
              </svg>
              <span className="text-sm font-medium text-charcoal truncate">
                {locLoading ? (
                  <span className="inline-flex items-center gap-1 text-gray-400">
                    <span className="w-3 h-3 border-2 border-primary-300 border-t-transparent rounded-full animate-spin" />
                    Locating…
                  </span>
                ) : locationName}
              </span>
              <svg className="w-3.5 h-3.5 text-gray-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          )}

          {/* Right side */}
          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <>
                {/* Desktop nav links for non-customer roles */}
                {isVendor() && (
                  <Link to="/vendor/dashboard" className="hidden md:block text-sm font-semibold text-charcoal hover:text-primary-600 transition-colors px-3 py-2">
                    Dashboard
                  </Link>
                )}
                {isDriver() && (
                  <Link to="/driver/dashboard" className="hidden md:block text-sm font-semibold text-charcoal hover:text-primary-600 transition-colors px-3 py-2">
                    Dashboard
                  </Link>
                )}
                {isAdmin() && (
                  <>
                    <Link to="/admin/health" className="hidden md:block text-sm font-semibold text-charcoal hover:text-primary-600 transition-colors px-3 py-2">Health</Link>
                    <Link to="/admin/management" className="hidden md:block text-sm font-semibold text-charcoal hover:text-primary-600 transition-colors px-3 py-2">Manage</Link>
                    <Link to="/admin/reports" className="hidden md:block text-sm font-semibold text-charcoal hover:text-primary-600 transition-colors px-3 py-2">Reports</Link>
                  </>
                )}

                {/* Plus badge (desktop) */}
                {isCustomer() && (
                  <Link to="/plus" className="hidden md:flex items-center gap-1 px-3 py-1.5 bg-primary-50 hover:bg-primary-100 rounded-full transition-colors" title="QuickBite Plus">
                    <span className="text-xs font-bold text-primary-600">Plus</span>
                  </Link>
                )}

                {/* Notification bell */}
                {isCustomer() && (
                  <div className="hidden md:block">
                    <NotificationBell />
                  </div>
                )}

                {/* Cart badge (desktop) – opens drawer */}
                {isCustomer() && (
                  <button
                    onClick={() => setCartOpen(true)}
                    className="hidden md:flex items-center gap-2 bg-primary-500 hover:bg-primary-600 text-white px-4 py-2 rounded-full transition-colors"
                  >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                    {itemCount > 0 && (
                      <span className="text-sm font-bold">{itemCount}</span>
                    )}
                  </button>
                )}

                {/* Profile dropdown */}
                <div className="relative" ref={menuRef}>
                  <button
                    onClick={() => setMenuOpen(!menuOpen)}
                    className="flex items-center gap-2 p-2 rounded-full hover:bg-gray-50 transition-colors"
                    aria-expanded={menuOpen}
                    aria-label="Account menu"
                  >
                    <div className="w-8 h-8 bg-primary-100 text-primary-700 rounded-full flex items-center justify-center text-sm font-bold">
                      {user?.fullName?.charAt(0)?.toUpperCase() || 'U'}
                    </div>
                    <svg className="w-3.5 h-3.5 text-gray-400 hidden md:block" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>

                  {menuOpen && (
                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-gray-100 py-2 z-50 animate-slide-in">
                      <div className="px-4 py-3 border-b border-gray-100">
                        <p className="text-sm font-semibold text-charcoal">{user?.fullName}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{user?.email}</p>
                      </div>

                      {isCustomer() && (
                        <>
                          <Link to="/vendors" onClick={() => setMenuOpen(false)} className="block px-4 py-2.5 text-sm text-charcoal hover:bg-gray-50 transition-colors">
                            Restaurants
                          </Link>
                          <Link to="/favorites" onClick={() => setMenuOpen(false)} className="block px-4 py-2.5 text-sm text-charcoal hover:bg-gray-50 transition-colors">
                            Favorites
                          </Link>
                          <Link to="/orders" onClick={() => setMenuOpen(false)} className="block px-4 py-2.5 text-sm text-charcoal hover:bg-gray-50 transition-colors">
                            My Orders
                          </Link>
                          <Link to="/plus" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm text-charcoal hover:bg-gray-50 transition-colors">
                            <span className="bg-primary-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">PLUS</span>
                            Subscription
                          </Link>
                          <Link to="/gift-cards" onClick={() => setMenuOpen(false)} className="block px-4 py-2.5 text-sm text-charcoal hover:bg-gray-50 transition-colors">
                            Gift Cards
                          </Link>
                        </>
                      )}

                      {isAdmin() && (
                        <>
                          <Link to="/admin/refunds" onClick={() => setMenuOpen(false)} className="block px-4 py-2.5 text-sm text-charcoal hover:bg-gray-50 transition-colors">Refunds</Link>
                          <Link to="/admin/promos" onClick={() => setMenuOpen(false)} className="block px-4 py-2.5 text-sm text-charcoal hover:bg-gray-50 transition-colors">Promos</Link>
                          <Link to="/admin/commissions" onClick={() => setMenuOpen(false)} className="block px-4 py-2.5 text-sm text-charcoal hover:bg-gray-50 transition-colors">Commissions</Link>
                          <Link to="/admin/reviews" onClick={() => setMenuOpen(false)} className="block px-4 py-2.5 text-sm text-charcoal hover:bg-gray-50 transition-colors">Reviews</Link>
                        </>
                      )}

                      <div className="border-t border-gray-100 mt-1 pt-1">
                        <Link to="/profile" onClick={() => setMenuOpen(false)} className="block px-4 py-2.5 text-sm text-charcoal hover:bg-gray-50 transition-colors">
                          Profile
                        </Link>
                        <Link to="/settings" onClick={() => setMenuOpen(false)} className="block px-4 py-2.5 text-sm text-charcoal hover:bg-gray-50 transition-colors">
                          Settings
                        </Link>
                        <button
                          onClick={handleLogout}
                          className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
                        >
                          Log out
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  to="/login"
                  className={`text-sm font-semibold transition-colors px-3 py-2 ${
                    isLanding ? 'text-white hover:text-primary-300' : 'text-charcoal hover:text-primary-600'
                  }`}
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="bg-primary-500 text-white px-5 py-2 rounded-full text-sm font-semibold hover:bg-primary-600 transition-colors"
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Slide-in cart drawer */}
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
    </header>
  );
}
