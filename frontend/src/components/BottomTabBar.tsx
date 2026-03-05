/**
 * BottomTabBar – Deliveroo-style mobile bottom navigation
 * Only shown for customers on mobile viewports.
 */

import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useCartStore } from '../store';
import { useAuth } from '../hooks/useAuth';

const BottomTabBar: React.FC = () => {
  const { isAuthenticated, isCustomer } = useAuth();
  const location = useLocation();
  const itemCount = useCartStore((s) => s.items.reduce((sum, i) => sum + i.quantity, 0));

  // Only show for authenticated customers
  if (!isAuthenticated || !isCustomer()) return null;

  // Don't show on certain pages
  const hidePaths = ['/login', '/register', '/forgot-password', '/reset-password', '/verify-email'];
  if (hidePaths.some((p) => location.pathname.startsWith(p))) return null;

  const tabClass = ({ isActive }: { isActive: boolean }) =>
    `flex flex-col items-center justify-center gap-0.5 py-2 px-3 text-xs font-medium transition-colors ${
      isActive ? 'text-primary-500' : 'text-gray-400 hover:text-gray-600'
    }`;

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 z-50 safe-area-pb">
      <div className="flex items-stretch justify-around h-16">
        {/* Home */}
        <NavLink to="/vendors" className={tabClass}>
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
          <span>Home</span>
        </NavLink>

        {/* Search / Browse */}
        <NavLink to="/vendors" end={false} className={tabClass}>
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <span>Browse</span>
        </NavLink>

        {/* Orders */}
        <NavLink to="/orders" className={tabClass}>
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
          <span>Orders</span>
        </NavLink>

        {/* Cart */}
        <NavLink to="/cart" className={tabClass}>
          <div className="relative">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            {itemCount > 0 && (
              <span className="absolute -top-2 -right-2 bg-primary-500 text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center">
                {itemCount > 9 ? '9+' : itemCount}
              </span>
            )}
          </div>
          <span>Basket</span>
        </NavLink>

        {/* Account */}
        <NavLink to="/profile" className={tabClass}>
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
          <span>Account</span>
        </NavLink>
      </div>
    </nav>
  );
};

export default BottomTabBar;
