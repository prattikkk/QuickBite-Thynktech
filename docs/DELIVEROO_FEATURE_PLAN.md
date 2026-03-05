# QuickBite — Deliveroo-Inspired Feature Plan

> **Status**: Phases 1–3 COMPLETE — Phase 4 next  
> **Date**: June 2025 (Updated: February 2026)  
> **Scope**: New features inspired by Deliveroo.co.uk that QuickBite currently lacks

---

## Gap Analysis Summary

### What QuickBite ALREADY Has (no work needed)
- ✅ Real-time order tracking with live map & driver location
- ✅ Rider-nearby browser notification
- ✅ Cuisine category filter carousel
- ✅ Search & sort (name, rating, nearest, etc.)
- ✅ Promo codes (CRUD, validation, usage limits)
- ✅ Scheduled orders (date/time picker)
- ✅ Delivery & pickup modes
- ✅ Stripe payment integration (Card, Cash, UPI)
- ✅ Favorites (vendor-level)
- ✅ Reorder from past orders
- ✅ Driver tipping
- ✅ Vendor reviews & driver reviews
- ✅ Chat (customer ↔ driver/vendor)
- ✅ Push notifications (in-app + device registration)
- ✅ PWA install prompt + offline banner
- ✅ Dark mode
- ✅ Admin: user/vendor/order management, refunds, analytics, promos, commissions, reviews
- ✅ Vendor: KDS, menu management, inventory, analytics, scheduled orders
- ✅ Driver: shift management, proof-of-delivery (photo + OTP), GPS tracking, assigned/available orders
- ✅ Address management with MapAddressPicker
- ✅ Modifier/customization groups on menu items
- ✅ Sentry error monitoring + service worker updates
- ✅ Idempotency keys on orders/payments

---

## NEW Features to Add — 6 Phases, 30 Features

---

### PHASE 1: Customer Experience Essentials (High Impact, Medium Effort)

#### 1.1 — Deliveroo Plus (Subscription Tiers)
**What Deliveroo has**: Plus Silver (£3.49/mo) and Plus Gold (£4.99/mo) with free delivery thresholds, late-delivery credit, and exclusive offers.  
**What to build**:
- **Backend**: `Subscription` entity (tier: FREE/SILVER/GOLD, billing cycle, start/end dates, auto-renew), Stripe subscription integration (`/api/subscriptions`), middleware to check subscription status for fee calculation
- **Frontend**: `/plus` subscription page with tier comparison cards, subscribe/cancel flow, account badge showing current tier, automatic delivery fee waiver at checkout when thresholds met
- **Cart/Checkout impact**: Conditionally zero delivery fee based on subscription tier + order minimum

#### 1.2 — Gift Cards
**What Deliveroo has**: Digital gift cards (buy/redeem/bulk), gift card balance on account.  
**What to build**:
- **Backend**: `GiftCard` entity (code, valueCents, balanceCents, senderEmail, recipientEmail, message, redeemedBy, expiresAt), endpoints: `POST /gift-cards` (purchase), `POST /gift-cards/redeem` (apply to account), `GET /gift-cards/balance`
- **Frontend**: `/gift-cards` page (buy for someone — value selector, recipient email, personal message), redeem code input on Profile/Checkout, balance display in account
- **Checkout impact**: Gift card balance as payment method alongside Card/Cash/UPI

#### 1.3 — Allergen & Dietary Labels
**What Deliveroo has**: Allergen info on every menu item (nuts, gluten, dairy, etc.), dietary filters (Vegetarian, Vegan, Halal, Gluten-Free).  
**What to build**:
- **Backend**: Add `allergens` (JSON array) and `dietaryTags` (VEGAN, VEGETARIAN, HALAL, GLUTEN_FREE, DAIRY_FREE, NUT_FREE) fields to `MenuItem` entity, filter endpoint support
- **Frontend**: Allergen icons/badges on menu item cards, dietary filter pills on VendorDetail menu, filter by dietary preference on VendorList, allergen detail modal on item tap
- **Vendor Dashboard**: Multi-select allergen/dietary tag picker in menu item create/edit form

#### 1.4 — "Popular" & "Trending" Item Badges
**What Deliveroo has**: "Popular" tags on frequently ordered items, "New" badges.  
**What to build**:
- **Backend**: Computed popularity score based on order frequency per item per week, endpoint `GET /vendors/{id}/menu?sort=popular`, `isNew` flag (auto-set for items < 7 days old)
- **Frontend**: 🔥 "Popular" badge and ✨ "New" badge on menu item cards, "Most Popular" section at top of vendor menu

#### 1.5 — Delivery Time Estimates (Smart ETA)
**What Deliveroo has**: Per-restaurant delivery time range (e.g., "20–35 min") shown on cards.  
**What to build**:
- **Backend**: Compute ETA from vendor `avgPrepTime` + estimated travel time (straight-line distance / average speed) + current load factor (active orders), expose in `VendorDTO.estimatedDeliveryMinutes`
- **Frontend**: "20–35 min" delivery time badge on VendorList cards (already have static delivery fee; add dynamic ETA), update on VendorDetail header
- Already have ETA countdown on OrderTrack — this extends ETA to *pre-order* browse

#### 1.6 — Collection/Pickup Time Slot Selection
**What Deliveroo has**: Pick exact time slot for collection orders.  
**What to build**:
- **Backend**: Generate available pickup time slots based on vendor's open hours and current order queue, `GET /vendors/{id}/pickup-slots`
- **Frontend**: When delivery type = PICKUP at checkout, show time slot picker grid (every 15 min), confirm slot → set as `scheduledTime`
- Already have DELIVERY vs PICKUP toggle — this enhances the PICKUP path

---

### PHASE 2: Discovery & Engagement (High Impact, Low-Medium Effort)

#### 2.1 — Curated Collections
**What Deliveroo has**: Editorial collections like "Best Burgers", "Under £10", "Date Night", "Healthy Picks", "Late Night Eats".  
**What to build**:
- **Backend**: `Collection` entity (title, description, imageUrl, slug, vendorIds[], sortOrder, isActive), CRUD endpoints for admin, public `GET /collections` + `GET /collections/{slug}`
- **Frontend**: Horizontal scrollable collection cards on VendorList homepage section, `/collections/{slug}` page showing filtered vendor grid
- **Admin**: Collection management page (create/edit, drag vendors in/out, reorder)

#### 2.2 — "Offers" Tab / Deals Section
**What Deliveroo has**: Prominent "Offers" section — "Up to 25% off meal deals", vendor-level offers banner.  
**What to build**:
- **Backend**: `VendorOffer` entity (vendorId, title, discountPercent, description, validFrom/Until, minOrderCents, isActive), `GET /vendors/offers` (all active offers), expose in VendorDTO
- **Frontend**: "Offers" filter/tab on VendorList, offer banner on vendor cards ("25% off"), offer badge on VendorDetail, dedicated `/offers` page
- **Vendor Dashboard**: Create/manage own offers

#### 2.3 — Grocery / Shop Category
**What Deliveroo has**: "Supermarkets and shops" alongside restaurants — Waitrose, Co-op, etc.  
**What to build**:
- **Backend**: Add `vendorType` field to Vendor (RESTAURANT, GROCERY, SHOP, CAFE), filter support
- **Frontend**: Top-level category tabs on VendorList: "Restaurants" | "Grocery" | "Shops", different card layout for grocery (aisle-style browsing), category-based filtering
- Minimal backend change (1 field + filter), but visible UX differentiation

#### 2.4 — Search Suggestions & Recent Searches
**What Deliveroo has**: Autocomplete search with cuisine/restaurant/dish suggestions, recent searches.  
**What to build**:
- **Backend**: `GET /search/suggestions?q=piz` → returns matching vendors, menu items, cuisines (typeahead), `GET /search/recent` (user's recent searches stored server-side)
- **Frontend**: Search dropdown with sections: "Recent", "Cuisines", "Restaurants", "Dishes" — debounced typeahead, click to navigate
- **Header**: Enhanced search bar with dropdown overlay

#### 2.5 — Vendor Opening Hours & "Opens at X" / "Closed" Status
**What Deliveroo has**: Closed restaurants greyed out with "Opens at 11:00" text; pre-ordering available.  
**What to build**:
- **Backend**: Parse vendor `openHours` to determine real-time open/closed status, expose `isCurrentlyOpen` + `opensAt` in VendorDTO
- **Frontend**: Greyed-out card styling for closed vendors, "Opens at 11:00" badge, "Pre-order" option for closed vendors (links to scheduled ordering), sort closed vendors to bottom

#### 2.6 — Item-Level Favorites / "Order Again" Quick Add
**What Deliveroo has**: Heart icon on individual menu items (not just vendors), "Your favorites" section.  
**What to build**:
- **Backend**: Extend favorites to support `type: VENDOR | MENU_ITEM`, `GET /favorites?type=MENU_ITEM`
- **Frontend**: Heart icon on menu item cards in VendorDetail, "Your Favorites" section on VendorList showing recently hearted items with 1-tap add-to-cart
- Currently favorites are vendor-level only

---

### PHASE 3: Order & Checkout Enhancements (Medium Impact, Medium Effort) ✅ COMPLETE

> **Implemented**: V40 migration, all 6 features E2E-tested  
> **Backend**: GroupOrder + GroupOrderItem + RecurringOrder entities, GroupOrderService, RecurringOrderService, GroupOrderController, RecurringOrderController; Order/OrderItem extended with delivery instructions, drop-off preference, delivery priority, express fee, item notes  
> **Frontend**: GroupOrder.tsx, RecurringOrders.tsx pages; Checkout.tsx (delivery instructions, express toggle, drop-off preference); Cart.tsx (per-item notes); VendorDetail.tsx (Start Group Order button)

#### 3.1 — Group Ordering
**What Deliveroo has**: Share a link, friends add their items to a shared basket, one person pays.  
**What to build**:
- **Backend**: `GroupOrder` entity (hostUserId, vendorId, shareCode, expiresAt, status), `GroupOrderItem` (userId, menuItemId, quantity, modifiers), endpoints for create/join/submit
- **Frontend**: "Start group order" button on VendorDetail, shareable link generation, group basket view showing who added what, host locks basket and checks out
- **WebSocket**: Real-time updates as participants add items

#### 3.2 — Delivery Instructions (Detailed)
**What Deliveroo has**: "Leave at door", "Meet at door", buzzer code, floor number, detailed drop-off instructions.  
**What to build**:
- **Backend**: Add `deliveryInstructions` (free text) + `dropOffPreference` enum (MEET_AT_DOOR, LEAVE_AT_DOOR, MEET_OUTSIDE) to Order, persist with address
- **Frontend**: Radio selection + textarea at checkout, display to driver in DriverDashboard
- Already have `specialInstructions` (food-related) — this is separate delivery logistics instructions

#### 3.3 — Order Scheduling - Recurring / Weekly Orders
**What Deliveroo has**: Schedule for later + repeat orders.  
**What to build**:
- **Backend**: `RecurringOrder` entity (userId, vendorId, items, dayOfWeek[], timeSlot, addressId, isActive), cron job to auto-place orders
- **Frontend**: "Repeat this order weekly" toggle on order confirmation, manage recurring orders in Profile/MyOrders, pause/resume/cancel
- Extends existing scheduled ordering with recurrence

#### 3.4 — Multi-Vendor Cart (Split Orders)
**What Deliveroo has**: While Deliveroo doesn't fully support multi-vendor in one cart, users expect it.  
**What to build**:
- **Backend**: Support multiple vendorIds in a single checkout → creates separate orders per vendor but single payment intent, grouped under a `parentOrderId`
- **Frontend**: Remove the vendor conflict modal restriction OR keep it as optional ("merge" vs "replace"), show items grouped by vendor in cart, split delivery fee display
- **Note**: Complex feature — could be Phase 5 if too ambitious

#### 3.5 — Express / Priority Delivery
**What Deliveroo has**: Premium delivery option for faster delivery at extra cost.  
**What to build**:
- **Backend**: `deliveryPriority` field on Order (STANDARD / EXPRESS), express fee surcharge, priority sorting in driver assignment queue
- **Frontend**: Toggle at checkout: "Express delivery (+₹30, ~15 min faster)", update total
- Straightforward addition to checkout flow

#### 3.6 — Leave a Note for the Restaurant
**What Deliveroo has**: Per-item notes (e.g., "no onions") in addition to overall order notes.  
**What to build**:
- **Backend**: Add `note` field to `OrderItem`, pass through to vendor KDS
- **Frontend**: Small "Add note" link on each cart item, text input, display in KDS
- Currently only have order-level `specialInstructions`

---

### PHASE 4: Loyalty, Rewards & Social (Medium Impact, Higher Effort)

#### 4.1 — Loyalty Points / Rewards Program
**What Deliveroo has**: "Exclusive offers and rewards" for Plus members, stamp cards.  
**What to build**:
- **Backend**: `LoyaltyAccount` (userId, pointsBalance, lifetimePoints), `LoyaltyTransaction` (orderId, pointsEarned/redeemed, reason), earn rate (1 point per ₹10 spent), redemption tiers (500 pts = ₹50 off)
- **Frontend**: Points balance in header/profile, "Earn X points" on checkout, redemption at checkout, points history page, tier badges (Bronze/Silver/Gold based on lifetime points)

#### 4.2 — Referral Program
**What Deliveroo has**: "Refer a friend, both get £X off".  
**What to build**:
- **Backend**: `Referral` entity (referrerUserId, refereeUserId, referralCode, status, rewardCents), auto-generate unique code per user, credit both on referee's first order
- **Frontend**: Shareable referral link/code on Profile, "Invite friends" card, referral history, share via native share API / copy link

#### 4.3 — Social Proof: "X people ordered from here today"
**What Deliveroo has**: "200+ ratings", order count signals.  
**What to build**:
- **Backend**: Real-time order count per vendor (today + rolling 7 days), expose `ordersToday` in VendorDTO
- **Frontend**: "42 orders today" badge on vendor cards, "327 people ordered this week" on VendorDetail
- Low effort, high social proof impact

#### 4.4 — Push Notification Enhancements
**What Deliveroo has**: Personalized push: "Your fave restaurant has a new offer", "It's lunchtime — hungry?", re-engagement nudges.  
**What to build**:
- **Backend**: Scheduled notification campaigns: time-based (lunchtime, dinner), event-based (new offer at favorite vendor, item back in stock, price drop), abandoned cart reminders
- **Frontend**: Already have device registration + notification prefs — add category toggles for marketing vs transactional
- **Admin**: Campaign builder (audience segment, message, schedule, send)

#### 4.5 — Order Rating (Quick Feedback)
**What Deliveroo has**: Quick thumbs-up/down on order quality + delivery, in addition to detailed reviews.  
**What to build**:
- **Backend**: `OrderFeedback` entity (orderId, foodRating: 👍/👎, deliveryRating: 👍/👎, tags: [LATE, COLD, WRONG_ITEM, MISSING_ITEM], comment), light-weight vs full review
- **Frontend**: Post-delivery popup: "How was your order?" → thumbs up/down for food + delivery, optional quick tags, dismiss or expand to full review
- Supplementary to existing detailed review system

---

### PHASE 5: Business & Vendor Growth (Lower priority, Medium-High Effort)

#### 5.1 — "Deliveroo for Work" / Corporate Accounts
**What Deliveroo has**: Corporate meal allowances, team ordering, monthly invoicing, custom budgets.  
**What to build**:
- **Backend**: `CorporateAccount` (companyName, adminUserId, monthlyBudgetCents, perEmployeeLimitCents), link employees to corporate account, corporate billing/invoice generation
- **Frontend**: Corporate admin dashboard (manage employees, set budgets, view spend), employee orders charged to corporate wallet
- **Scope**: Large feature — could be a standalone module

#### 5.2 — Vendor Self-Onboarding Flow
**What Deliveroo has**: "Partner with us" → streamlined restaurant signup.  
**What to build**:
- **Backend**: Multi-step vendor application: business details, menu upload (CSV import), bank details for payouts, document verification queue
- **Frontend**: `/partner` landing page with benefits, multi-step onboarding wizard, application status tracker
- **Admin**: Vendor application review queue with approve/reject/request-more-info

#### 5.3 — Driver Earnings Dashboard
**What Deliveroo has**: Detailed rider earnings: per-delivery breakdown, tips, bonuses, weekly summary, payout history.  
**What to build**:
- **Backend**: `DriverEarning` (orderId, baseFee, tipAmount, bonusCents, timestamp), `GET /drivers/earnings?period=weekly`, payout simulation
- **Frontend**: Earnings tab in DriverDashboard: daily/weekly chart, per-delivery breakdown, tip total, projected weekly earnings

#### 5.4 — Vendor Performance Insights
**What Deliveroo has**: Restaurant manager dashboard with order acceptance rate, prep time analytics, customer satisfaction score, top items.  
**What to build**:
- **Backend**: Compute: acceptance rate, avg prep time, avg rating, cancellation rate, peak hours heat map, top/bottom items by revenue
- **Frontend**: Enhanced VendorAnalytics: add acceptance rate gauge, prep time trend, customer satisfaction score, "Items to promote" suggestions
- Already have basic analytics — this deepens them

#### 5.5 — Surge Pricing / Dynamic Delivery Fee
**What Deliveroo has**: Higher delivery fees during peak demand.  
**What to build**:
- **Backend**: Dynamic delivery fee calculation based on: time of day, active order volume, available drivers, weather API (optional), distance; expose `dynamicDeliveryFee` in VendorDTO
- **Frontend**: "Busy area — higher delivery fee" indicator on vendor cards, fee breakdown at checkout
- **Admin**: Configure surge multiplier brackets, view real-time demand heat map

---

### PHASE 6: Polish & Delight (Low Effort, High Delight)

#### 6.1 — Confetti / Celebration on Order Placed
**What to build**: Canvas confetti animation when order is successfully placed, Lottie animation on delivery completion
- Frontend-only, ~50 lines with `canvas-confetti` package

#### 6.2 — Skeleton Loading Everywhere
**What QuickBite has**: Skeleton in VendorList and some admin pages.  
**What to add**: Skeleton loading on VendorDetail menu, OrderTrack, Cart, Profile — consistent with Deliveroo's polish

#### 6.3 — "No Delivery Fee on First Order" Welcome Banner
**What to build**: First-order detection + promotional banner on VendorList for new users, auto-apply promo
- Backend: Check user's order count, auto-assign WELCOME promo
- Frontend: Prominent banner "🎉 Free delivery on your first order!"

#### 6.4 — Share Restaurant / Share Order
**What Deliveroo has**: Share button on restaurant pages.  
**What to build**: Native Web Share API button on VendorDetail + OrderTrack (share tracking link), copy-link fallback, Open Graph meta tags for rich previews

#### 6.5 — Micro-Interactions & Haptic Feedback
**What to build**: Add-to-cart bounce animation, cart badge pulse on add, pull-to-refresh on mobile, Capacitor haptic feedback on key actions (order placed, item added)

---

## Priority Matrix

| Priority | Phase | Features | Est. Effort | Business Impact |
|----------|-------|----------|-------------|-----------------|
| 🔴 P0 | 1 | 1.1 Plus, 1.3 Allergens, 1.4 Popular, 1.5 Smart ETA | 2–3 weeks | Revenue + Trust |
| 🟠 P1 | 1+2 | 1.2 Gift Cards, 1.6 Pickup Slots, 2.1 Collections, 2.2 Offers, 2.5 Open/Closed | 2–3 weeks | Discovery + Revenue |
| 🟡 P2 | 2+3 | 2.3 Grocery, 2.4 Search Suggestions, 2.6 Item Favs, 3.2 Delivery Instructions, 3.5 Express, 3.6 Item Notes | 2–3 weeks | UX + Engagement |
| 🟢 P3 | 3+4 | 3.1 Group Order, 3.3 Recurring, 4.1 Loyalty, 4.2 Referral, 4.3 Social Proof, 4.5 Quick Feedback | 3–4 weeks | Retention + Growth |
| 🔵 P4 | 5 | 5.1 Corporate, 5.2 Vendor Onboard, 5.3 Driver Earnings, 5.4 Vendor Insights, 5.5 Surge | 3–4 weeks | Platform Scale |
| ⚪ P5 | 6 | 6.1–6.5 Polish | 1 week | Delight |

---

## Recommended Implementation Order

**Sprint 1 (Week 1–2)**: Allergen labels (1.3) + Popular badges (1.4) + Smart ETA (1.5) + Open/Closed status (2.5)  
**Sprint 2 (Week 3–4)**: Deliveroo Plus subscription (1.1) + Offers section (2.2)  
**Sprint 3 (Week 5–6)**: Gift Cards (1.2) + Curated Collections (2.1) + Search Suggestions (2.4)  
**Sprint 4 (Week 7–8)**: Pickup Slots (1.6) + Delivery Instructions (3.2) + Item Notes (3.6) + Express Delivery (3.5)  
**Sprint 5 (Week 9–10)**: Loyalty Points (4.1) + Social Proof (4.3) + Quick Feedback (4.5) + Item Favorites (2.6)  
**Sprint 6 (Week 11–12)**: Group Ordering (3.1) + Referral (4.2) + Polish (6.1–6.5)  
**Sprint 7+ (Week 13+)**: Corporate Accounts (5.1) + Vendor Onboarding (5.2) + Driver Earnings (5.3) + Surge Pricing (5.5)

---

## Tech Stack Impact

| Feature | Backend Changes | Frontend Changes | New Dependencies |
|---------|----------------|-----------------|------------------|
| Plus Subscription | Stripe Subscriptions API, new entities | New page + checkout logic | None |
| Gift Cards | New entity + endpoints | New page + checkout payment method | None |
| Allergens | New fields on MenuItem | Filter UI + badges | None |
| Group Ordering | New entities + WebSocket topic | Share link + group basket UI | None |
| Loyalty | New entities + earn/redeem logic | Points display + checkout redemption | None |
| Confetti | None | Animation on order placed | `canvas-confetti` (~3KB) |
| Social Proof | Query aggregation | Badge on cards | None |
| Surge Pricing | Dynamic fee calculator | Fee display | Optional: weather API |

---

## What NOT to Build (Out of Scope)

- ❌ **Grocery aisle-by-aisle browsing** — Full grocery UX is massive; just add vendor type filter
- ❌ **Multi-vendor single cart** (3.4) — Listed but marked optional due to complexity
- ❌ **In-app payment wallets** — Stripe handles this adequately
- ❌ **Full CMS for marketing pages** — Static pages sufficient for MVP
- ❌ **AI-powered recommendations** — Good future feature but needs data pipeline
- ❌ **Rider insurance/compliance** — Legal/business concern, not a dev feature

---

*Please review and let me know which phases/features to proceed with, or if you'd like any modifications to the plan.*
