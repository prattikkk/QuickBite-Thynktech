/**
 * CuisineFilter – Deliveroo-style horizontal scrolling category cards with images
 */

import React, { useRef, useState } from 'react';

interface CuisineOption {
  label: string;
  emoji: string;
  value: string;
  image: string;
  color: string;
}

const CUISINES: CuisineOption[] = [
  { label: 'All', emoji: '🍽️', value: '', image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=200&h=200&fit=crop', color: 'from-gray-700 to-gray-900' },
  { label: 'Pizza', emoji: '🍕', value: 'pizza', image: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=200&h=200&fit=crop', color: 'from-red-500 to-orange-500' },
  { label: 'Burgers', emoji: '🍔', value: 'burger', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=200&h=200&fit=crop', color: 'from-amber-600 to-yellow-500' },
  { label: 'Indian', emoji: '🍛', value: 'indian', image: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=200&h=200&fit=crop', color: 'from-orange-500 to-red-600' },
  { label: 'Chinese', emoji: '🥡', value: 'chinese', image: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?w=200&h=200&fit=crop', color: 'from-red-600 to-rose-500' },
  { label: 'Sushi', emoji: '🍣', value: 'sushi', image: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=200&h=200&fit=crop', color: 'from-pink-500 to-rose-400' },
  { label: 'Mexican', emoji: '🌮', value: 'mexican', image: 'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=200&h=200&fit=crop', color: 'from-green-600 to-lime-500' },
  { label: 'Desserts', emoji: '🍰', value: 'dessert', image: 'https://images.unsplash.com/photo-1551024601-bec78aea704b?w=200&h=200&fit=crop', color: 'from-pink-400 to-purple-400' },
  { label: 'Healthy', emoji: '🥗', value: 'healthy', image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=200&h=200&fit=crop', color: 'from-emerald-500 to-teal-400' },
  { label: 'Cafe', emoji: '☕', value: 'cafe', image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=200&h=200&fit=crop', color: 'from-amber-700 to-yellow-600' },
  { label: 'Biryani', emoji: '🍚', value: 'biryani', image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=200&h=200&fit=crop', color: 'from-yellow-600 to-orange-500' },
  { label: 'Thali', emoji: '🍱', value: 'thali', image: 'https://images.unsplash.com/photo-1606491956689-2ea866880049?w=200&h=200&fit=crop', color: 'from-orange-400 to-amber-500' },
];

interface CuisineFilterProps {
  selected: string;
  onChange: (value: string) => void;
}

export const CuisineFilter: React.FC<CuisineFilterProps> = ({ selected, onChange }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const checkScroll = () => {
    if (!scrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    setCanScrollLeft(scrollLeft > 10);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
  };

  const scroll = (dir: 'left' | 'right') => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollBy({ left: dir === 'left' ? -240 : 240, behavior: 'smooth' });
    setTimeout(checkScroll, 400);
  };

  return (
    <div className="relative group">
      {/* Left arrow */}
      {canScrollLeft && (
        <button
          onClick={() => scroll('left')}
          className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-9 h-9 bg-white rounded-full shadow-lg flex items-center justify-center hover:bg-gray-50 transition-all opacity-0 group-hover:opacity-100 -ml-4"
        >
          <svg className="w-4 h-4 text-charcoal" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
      )}

      <div
        ref={scrollRef}
        onScroll={checkScroll}
        className="flex gap-3 overflow-x-auto scrollbar-hide py-2 px-1"
      >
        {CUISINES.map((c) => {
          const isActive = selected === c.value;
          return (
            <button
              key={c.value}
              onClick={() => onChange(c.value)}
              className={`
                relative flex flex-col items-center shrink-0 group/card
                transition-all duration-200 select-none
                ${isActive ? 'scale-105' : 'hover:scale-105'}
              `}
            >
              {/* Image circle */}
              <div className={`
                w-[72px] h-[72px] rounded-2xl overflow-hidden mb-2 transition-all duration-200
                ${isActive
                  ? 'ring-2 ring-primary-500 ring-offset-2 shadow-lg shadow-primary-500/20'
                  : 'shadow-sm ring-1 ring-gray-100 group-hover/card:shadow-md'
                }
              `}>
                <img
                  src={c.image}
                  alt={c.label}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover/card:scale-110"
                  loading="lazy"
                />
              </div>
              <span className={`text-xs font-semibold whitespace-nowrap transition-colors ${
                isActive ? 'text-primary-600' : 'text-charcoal'
              }`}>
                {c.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Right arrow */}
      {canScrollRight && (
        <button
          onClick={() => scroll('right')}
          className="absolute right-0 top-1/2 -translate-y-1/2 z-10 w-9 h-9 bg-white rounded-full shadow-lg flex items-center justify-center hover:bg-gray-50 transition-all opacity-0 group-hover:opacity-100 -mr-4"
        >
          <svg className="w-4 h-4 text-charcoal" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      )}
    </div>
  );
};

export default CuisineFilter;
