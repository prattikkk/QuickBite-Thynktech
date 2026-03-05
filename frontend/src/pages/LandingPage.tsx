/**
 * LandingPage — Deliveroo-inspired homepage for QuickBite.
 * Shown to unauthenticated visitors at "/".
 *
 * Structure mirrors deliveroo.co.uk:
 *  1. Full-width hero with headline + address CTA
 *  2. Animated food image mosaic
 *  3. "How it works" steps
 *  4. Feature highlight cards
 *  5. Partner / Rider CTA cards
 *  6. App download / closing CTA
 */

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

/* ───── Food mosaic images (free Unsplash / Pexels URLs, small thumbs) ───── */
const FOOD_IMAGES = [
  { src: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400&q=80', alt: 'Pizza', span: 'col-span-2' },
  { src: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&q=80', alt: 'Burger', span: '' },
  { src: 'https://images.unsplash.com/photo-1563379926898-05f4575a45d8?w=400&q=80', alt: 'Pasta', span: '' },
  { src: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=400&q=80', alt: 'BBQ', span: 'col-span-2' },
  { src: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&q=80', alt: 'Salad', span: '' },
  { src: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=400&q=80', alt: 'Platter', span: '' },
  { src: 'https://images.unsplash.com/photo-1482049016688-2d3e1b311543?w=400&q=80', alt: 'Toast', span: 'col-span-2' },
  { src: 'https://images.unsplash.com/photo-1529042410759-befb1204b468?w=400&q=80', alt: 'Ramen', span: '' },
  { src: 'https://images.unsplash.com/photo-1551782450-a2132b4ba21d?w=400&q=80', alt: 'Sandwich', span: '' },
  { src: 'https://images.unsplash.com/photo-1606787366850-de6330128bfc?w=400&q=80', alt: 'Table spread', span: 'col-span-2' },
];

/* ───── Cuisine categories ───── */
const CUISINES = [
  { emoji: '🍕', label: 'Pizza' },
  { emoji: '🍔', label: 'Burgers' },
  { emoji: '🍣', label: 'Sushi' },
  { emoji: '🥘', label: 'Indian' },
  { emoji: '🍜', label: 'Chinese' },
  { emoji: '🌮', label: 'Mexican' },
  { emoji: '🥗', label: 'Healthy' },
  { emoji: '🧁', label: 'Desserts' },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const [address, setAddress] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    // For now, navigate to login/register — after auth the user lands on /vendors
    navigate('/register');
  };

  return (
    <div className="bg-white">
      {/* ════════════════════════  HERO  ════════════════════════ */}
      <section className="relative overflow-hidden bg-charcoal">
        {/* Decorative blurred blobs */}
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-primary-500/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -right-40 w-[500px] h-[500px] bg-primary-400/10 rounded-full blur-3xl" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 sm:pt-24 pb-20 sm:pb-32 flex flex-col lg:flex-row items-center gap-12">
          {/* Left: copy + search */}
          <div className="flex-1 text-center lg:text-left max-w-2xl">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white leading-[1.08] tracking-tight">
              Restaurants, takeaways
              <br className="hidden sm:block" />
              {' & more.'}
              <span className="block text-primary-400 mt-1">Delivered.</span>
            </h1>

            <p className="mt-5 text-lg sm:text-xl text-gray-400 max-w-lg mx-auto lg:mx-0">
              Your favourite food, from the best local restaurants, delivered to your door in minutes.
            </p>

            {/* Address search bar (mirrors Deliveroo) */}
            <form onSubmit={handleSearch} className="mt-8 flex flex-col sm:flex-row items-stretch gap-3 max-w-xl mx-auto lg:mx-0">
              <div className="relative flex-1">
                <svg
                  className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Enter your delivery address"
                  className="w-full pl-12 pr-4 py-4 rounded-xl bg-white text-charcoal placeholder-gray-400 text-base font-medium focus:outline-none focus:ring-2 focus:ring-primary-400 shadow-lg"
                />
              </div>
              <button
                type="submit"
                className="bg-primary-500 hover:bg-primary-600 text-white font-bold px-8 py-4 rounded-xl transition-colors shadow-lg shadow-primary-500/25 text-base whitespace-nowrap"
              >
                Get started
              </button>
            </form>

            <p className="mt-4 text-sm text-gray-500">
              <Link to="/login" className="text-primary-400 hover:text-primary-300 font-medium underline underline-offset-2">
                Log in
              </Link>{' '}
              for your recent addresses.
            </p>
          </div>

          {/* Right: food mosaic grid (desktop) */}
          <div className="hidden lg:grid grid-cols-3 grid-rows-2 gap-3 w-[420px] h-[310px] shrink-0">
            {FOOD_IMAGES.slice(0, 6).map((img, i) => (
              <div
                key={i}
                className={`rounded-2xl overflow-hidden ${i === 0 ? 'row-span-2' : ''}`}
              >
                <img
                  src={img.src}
                  alt={img.alt}
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                  loading="lazy"
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════  CUISINE PILLS  ════════════════════════ */}
      <section className="bg-surface py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-5 overflow-x-auto scrollbar-hide pb-2 justify-center flex-wrap">
            {CUISINES.map((c) => (
              <Link
                key={c.label}
                to="/register"
                className="flex flex-col items-center gap-2 group shrink-0"
              >
                <div className="w-16 h-16 sm:w-20 sm:h-20 bg-white rounded-2xl shadow-sm flex items-center justify-center text-3xl sm:text-4xl group-hover:shadow-md group-hover:-translate-y-1 transition-all duration-200">
                  {c.emoji}
                </div>
                <span className="text-xs sm:text-sm font-semibold text-charcoal group-hover:text-primary-500 transition-colors">
                  {c.label}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════  FOOD MOSAIC  ════════════════════════ */}
      <section className="py-14 bg-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 auto-rows-[140px] sm:auto-rows-[160px]">
            {FOOD_IMAGES.map((img, i) => (
              <div
                key={i}
                className={`rounded-2xl overflow-hidden ${img.span} group`}
              >
                <img
                  src={img.src}
                  alt={img.alt}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                  loading="lazy"
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════  HOW IT WORKS  ════════════════════════ */}
      <section className="bg-surface py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-charcoal text-center mb-4">
            How QuickBite works
          </h2>
          <p className="text-center text-gray-500 max-w-lg mx-auto mb-12 text-lg">
            Your food, your way — from restaurant to doorstep.
          </p>

          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            {[
              {
                icon: (
                  <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                ),
                title: 'Enter your address',
                desc: 'Tell us where you are so we can find the best restaurants near you.',
              },
              {
                icon: (
                  <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                ),
                title: 'Choose what you love',
                desc: 'Browse menus from the best local restaurants and add items to your basket.',
              },
              {
                icon: (
                  <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                ),
                title: 'Track your delivery',
                desc: 'Follow your rider in real time and know exactly when your food will arrive.',
              },
            ].map((step, i) => (
              <div key={i} className="text-center group">
                <div className="w-16 h-16 bg-primary-50 text-primary-500 rounded-2xl flex items-center justify-center mx-auto mb-5 group-hover:bg-primary-500 group-hover:text-white transition-colors duration-300">
                  {step.icon}
                </div>
                <h3 className="text-lg font-bold text-charcoal mb-2">{step.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════  FEATURE HIGHLIGHTS  ════════════════════════ */}
      <section className="bg-white py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
          {/* Feature 1: Track orders */}
          <div className="flex flex-col lg:flex-row items-center gap-10 lg:gap-16">
            <div className="flex-1">
              <span className="inline-block bg-primary-50 text-primary-600 text-xs font-bold px-3 py-1 rounded-full mb-4 uppercase tracking-wider">
                Live Tracking
              </span>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-charcoal mb-4 leading-tight">
                Track orders to your door
              </h3>
              <p className="text-gray-500 text-lg leading-relaxed mb-6">
                Get your favourite food delivered in a flash. See when your rider has picked up your order and follow them every step of the way. You'll get a notification when they're nearby, too.
              </p>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 bg-charcoal text-white px-6 py-3 rounded-xl font-bold text-sm hover:bg-gray-800 transition-colors"
              >
                Get started
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            </div>
            <div className="flex-1 max-w-md">
              <div className="bg-surface rounded-3xl p-8 relative">
                {/* Mock map illustration */}
                <div className="bg-gradient-to-br from-primary-100 to-primary-50 rounded-2xl h-52 flex items-center justify-center relative overflow-hidden">
                  <div className="absolute inset-0 opacity-20">
                    <div className="absolute top-4 left-4 w-16 h-1 bg-primary-300 rounded-full" />
                    <div className="absolute top-4 left-4 w-1 h-16 bg-primary-300 rounded-full" />
                    <div className="absolute bottom-4 right-4 w-20 h-1 bg-primary-300 rounded-full" />
                    <div className="absolute bottom-4 right-4 w-1 h-20 bg-primary-300 rounded-full" />
                    <div className="absolute top-1/2 left-1/4 w-32 h-0.5 bg-primary-200 rotate-45" />
                    <div className="absolute top-1/3 right-1/4 w-24 h-0.5 bg-primary-200 -rotate-12" />
                  </div>
                  <div className="text-center z-10">
                    <div className="w-12 h-12 bg-primary-500 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-primary-500/30 animate-bounce">
                      <span className="text-xl">🛵</span>
                    </div>
                    <p className="text-sm font-bold text-primary-700 mt-3">2 min away</p>
                  </div>
                </div>
                {/* Mock notification */}
                <div className="mt-4 bg-white rounded-xl shadow-md p-3 flex items-center gap-3 border border-gray-100">
                  <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center shrink-0">
                    <span className="text-lg">📦</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-charcoal">Your order is nearby!</p>
                    <p className="text-xs text-gray-400">Arriving in 2 minutes</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Feature 2: Deals */}
          <div className="flex flex-col lg:flex-row-reverse items-center gap-10 lg:gap-16">
            <div className="flex-1">
              <span className="inline-block bg-amber-50 text-amber-600 text-xs font-bold px-3 py-1 rounded-full mb-4 uppercase tracking-wider">
                Deals & Offers
              </span>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-charcoal mb-4 leading-tight">
                Exclusive offers & meal deals
              </h3>
              <p className="text-gray-500 text-lg leading-relaxed mb-6">
                Need a midweek pick-me-up? Discover exclusive discounts, buy-one-get-one deals, and promo codes from your favourite restaurants. Save big on every order.
              </p>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 bg-charcoal text-white px-6 py-3 rounded-xl font-bold text-sm hover:bg-gray-800 transition-colors"
              >
                Browse restaurants
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            </div>
            <div className="flex-1 max-w-md">
              <div className="bg-surface rounded-3xl p-8">
                <div className="space-y-3">
                  {[
                    { tag: '🔥 Flash deal', title: '25% off Tasty Burger', sub: 'Ends in 2 hours', color: 'bg-red-50 text-red-600' },
                    { tag: '🎉 BOGO', title: 'Buy 1 Get 1 Free Pizza', sub: 'Every Tuesday', color: 'bg-purple-50 text-purple-600' },
                    { tag: '🆕 New', title: 'Free delivery on first order', sub: 'Use code: QUICKBITE', color: 'bg-primary-50 text-primary-600' },
                  ].map((deal, i) => (
                    <div key={i} className="bg-white rounded-xl p-4 shadow-sm border border-gray-50 flex items-center gap-4 hover:shadow-md transition-shadow">
                      <div className="shrink-0">
                        <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${deal.color}`}>
                          {deal.tag}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-charcoal">{deal.title}</p>
                        <p className="text-xs text-gray-400">{deal.sub}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════  PARTNER / RIDER CTAs  ════════════════════════ */}
      <section className="bg-surface py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-charcoal text-center mb-12">
            Join QuickBite
          </h2>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                gradient: 'from-primary-500 to-teal-600',
                emoji: '🏪',
                title: 'Partner with us',
                desc: 'Reach more customers and grow your business. We handle delivery so you can focus on the food.',
                cta: 'Get started',
                link: '/register',
              },
              {
                gradient: 'from-cyan-500 to-blue-600',
                emoji: '🛵',
                title: 'Ride with us',
                desc: 'The freedom to fit work around your life. Plus great fees, perks and discounts.',
                cta: 'Apply now',
                link: '/register',
              },
              {
                gradient: 'from-violet-500 to-purple-600',
                emoji: '🎁',
                title: 'Gift an experience',
                desc: 'Looking for an easy way to treat someone? Share a meal with a QuickBite voucher.',
                cta: 'Learn more',
                link: '/register',
              },
            ].map((card, i) => (
              <Link
                key={i}
                to={card.link}
                className={`bg-gradient-to-br ${card.gradient} rounded-3xl p-8 text-white group hover:shadow-2xl hover:-translate-y-1 transition-all duration-300`}
              >
                <span className="text-4xl block mb-5">{card.emoji}</span>
                <h3 className="text-xl font-extrabold mb-2">{card.title}</h3>
                <p className="text-sm text-white/80 leading-relaxed mb-6">{card.desc}</p>
                <span className="inline-flex items-center gap-2 bg-white/20 backdrop-blur px-5 py-2.5 rounded-xl text-sm font-bold group-hover:bg-white/30 transition-colors">
                  {card.cta}
                  <svg className="w-4 h-4 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════  CLOSING CTA  ════════════════════════ */}
      <section className="bg-charcoal py-20 sm:py-24 text-center relative overflow-hidden">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-primary-500/10 rounded-full blur-3xl" />

        <div className="relative max-w-2xl mx-auto px-4">
          <div className="w-16 h-16 bg-primary-500 rounded-2xl flex items-center justify-center mx-auto mb-6">
            <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 20 20">
              <path d="M3 1a1 1 0 000 2h1.22l.305 1.222a.997.997 0 00.01.042l1.358 5.43-.893.892C3.74 11.846 4.632 14 6.414 14H15a1 1 0 000-2H6.414l1-1H14a1 1 0 00.894-.553l3-6A1 1 0 0017 3H6.28l-.31-1.243A1 1 0 005 1H3zM16 16.5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zM6.5 18a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" />
            </svg>
          </div>

          <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-4">
            Hungry? You're in the right place.
          </h2>
          <p className="text-gray-400 text-lg mb-8 max-w-md mx-auto">
            Sign up now and get your first delivery fee on us.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/register"
              className="bg-primary-500 hover:bg-primary-600 text-white font-bold px-8 py-4 rounded-xl transition-colors shadow-lg shadow-primary-500/25 text-base"
            >
              Create an account
            </Link>
            <Link
              to="/login"
              className="bg-white/10 hover:bg-white/20 text-white font-bold px-8 py-4 rounded-xl transition-colors text-base"
            >
              Log in
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
