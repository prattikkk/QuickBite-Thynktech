/**
 * MenuItemCard – Deliveroo-style horizontal list item with thumbnail on right
 * Phase 1: Allergen badges, dietary tags, Popular/New indicators
 */

import React from 'react';
import { MenuItemDTO } from '../types';
import { formatCurrencyCompact } from '../utils';

/** Allergen emoji map */
const ALLERGEN_ICONS: Record<string, string> = {
  GLUTEN: '🌾', DAIRY: '🥛', NUTS: '🥜', EGGS: '🥚', SOY: '🫘',
  FISH: '🐟', SHELLFISH: '🦐', SESAME: '🫘', CELERY: '🥬', MUSTARD: '🟡',
  LUPIN: '🌸', MOLLUSCS: '🐚',
};

/** Dietary tag styling */
const DIETARY_STYLES: Record<string, { label: string; color: string; bg: string }> = {
  VEGAN: { label: 'Vegan', color: 'text-green-700', bg: 'bg-green-50' },
  VEGETARIAN: { label: 'Veg', color: 'text-green-700', bg: 'bg-green-50' },
  HALAL: { label: 'Halal', color: 'text-emerald-700', bg: 'bg-emerald-50' },
  GLUTEN_FREE: { label: 'GF', color: 'text-amber-700', bg: 'bg-amber-50' },
  DAIRY_FREE: { label: 'DF', color: 'text-blue-700', bg: 'bg-blue-50' },
  NUT_FREE: { label: 'NF', color: 'text-purple-700', bg: 'bg-purple-50' },
  KETO: { label: 'Keto', color: 'text-orange-700', bg: 'bg-orange-50' },
  LOW_CALORIE: { label: 'Low Cal', color: 'text-teal-700', bg: 'bg-teal-50' },
};

interface MenuItemCardProps {
  menuItem: MenuItemDTO;
  onAddToCart: (item: MenuItemDTO) => void;
  disabled?: boolean;
}

export const MenuItemCard: React.FC<MenuItemCardProps> = ({
  menuItem,
  onAddToCart,
  disabled = false,
}) => {
  const handleAddClick = () => {
    if (!disabled && menuItem.available) {
      onAddToCart(menuItem);
    }
  };

  return (
    <div
      className={`
        bg-white rounded-2xl p-4 flex gap-4 transition-all duration-200 border border-gray-100
        ${!disabled && menuItem.available ? 'hover:shadow-md hover:border-primary-200 cursor-pointer' : 'opacity-60'}
      `}
      onClick={handleAddClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleAddClick(); }}
      aria-label={`Add ${menuItem.name} to cart`}
    >
      {/* Text content */}
      <div className="flex-1 min-w-0 flex flex-col justify-between">
        <div>
          <div className="flex items-start gap-2 mb-1 flex-wrap">
            <h3 className="text-base font-bold text-charcoal line-clamp-1">{menuItem.name}</h3>
            {/* Popular badge */}
            {menuItem.isPopular && (
              <span className="text-[10px] font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full shrink-0 flex items-center gap-0.5">
                🔥 Popular
              </span>
            )}
            {/* New badge */}
            {menuItem.isNew && (
              <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full shrink-0 flex items-center gap-0.5">
                ✨ New
              </span>
            )}
            {!menuItem.available && (
              <span className="text-[10px] font-bold text-red-500 bg-red-50 px-2 py-0.5 rounded-full shrink-0">
                Sold out
              </span>
            )}
          </div>
          <p className="text-sm text-gray-400 line-clamp-2 mb-2">{menuItem.description}</p>

          {/* Dietary tags */}
          {menuItem.dietaryTags && menuItem.dietaryTags.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-2">
              {menuItem.dietaryTags.map(tag => {
                const style = DIETARY_STYLES[tag] || { label: tag, color: 'text-gray-600', bg: 'bg-gray-50' };
                return (
                  <span key={tag} className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${style.bg} ${style.color}`}>
                    {style.label}
                  </span>
                );
              })}
            </div>
          )}

          {/* Allergen icons */}
          {menuItem.allergens && menuItem.allergens.length > 0 && (
            <div className="flex items-center gap-1 mb-2" title={`Contains: ${menuItem.allergens.join(', ')}`}>
              <span className="text-[10px] text-gray-400 mr-0.5">⚠️</span>
              {menuItem.allergens.slice(0, 5).map(a => (
                <span key={a} className="text-xs" title={a}>
                  {ALLERGEN_ICONS[a] || '⚠️'}
                </span>
              ))}
              {menuItem.allergens.length > 5 && (
                <span className="text-[10px] text-gray-400">+{menuItem.allergens.length - 5}</span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between mt-auto">
          <span className="text-base font-bold text-charcoal">
            {formatCurrencyCompact(menuItem.priceCents)}
          </span>

          <div className="flex items-center gap-3 text-xs text-gray-400">
            {menuItem.category && (
              <span className="bg-primary-50 text-primary-700 font-semibold px-2 py-0.5 rounded-full">
                {menuItem.category}
              </span>
            )}
            <span className="flex items-center gap-1">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {menuItem.prepTimeMins || 15} min
            </span>
          </div>
        </div>
      </div>

      {/* Thumbnail */}
      <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden bg-gray-100 shrink-0">
        {menuItem.imageUrl ? (
          <img
            src={menuItem.imageUrl}
            alt={menuItem.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-3xl opacity-40">
            🍽️
          </div>
        )}

        {/* + Add button */}
        {!disabled && menuItem.available && (
          <button
            onClick={(e) => { e.stopPropagation(); handleAddClick(); }}
            className="absolute bottom-1.5 right-1.5 w-8 h-8 bg-primary-500 hover:bg-primary-600 text-white rounded-full flex items-center justify-center shadow-lg transition-colors"
            aria-label={`Add ${menuItem.name}`}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
};

export default MenuItemCard;
