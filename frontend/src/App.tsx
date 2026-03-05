/**
 * Main App component with routing
 * Uses React.lazy for route-level code splitting
 */

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useEffect, lazy, Suspense } from 'react';
import { useAuthStore } from './store';
import { deviceService } from './services';
import { useAuth } from './hooks';
import { Header, Footer, Toast, ProtectedRoute, ErrorBoundary, PWAInstallPrompt, OfflineBanner, LoadingSpinner, BottomTabBar, VendorConflictModal } from './components';

// Lazy-loaded pages for code splitting
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const VendorList = lazy(() => import('./pages/VendorList'));
const VendorDetail = lazy(() => import('./pages/VendorDetail'));
const Cart = lazy(() => import('./pages/Cart'));
const Checkout = lazy(() => import('./pages/Checkout'));
const OrderTrack = lazy(() => import('./pages/OrderTrack'));
const MyOrders = lazy(() => import('./pages/MyOrders'));
const VendorDashboard = lazy(() => import('./pages/VendorDashboard'));
const DriverDashboard = lazy(() => import('./pages/DriverDashboard'));
const AdminOrderTimeline = lazy(() => import('./pages/AdminOrderTimeline'));
const AdminHealth = lazy(() => import('./pages/AdminHealth'));
const AdminManagement = lazy(() => import('./pages/AdminManagement'));
const Favorites = lazy(() => import('./pages/Favorites'));
const Profile = lazy(() => import('./pages/Profile'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'));
const Notifications = lazy(() => import('./pages/Notifications'));
const AdminReporting = lazy(() => import('./pages/AdminReporting'));
const Settings = lazy(() => import('./pages/Settings'));
const AdminRefunds = lazy(() => import('./pages/AdminRefunds'));
const AdminPromos = lazy(() => import('./pages/AdminPromos'));
const AdminCommissions = lazy(() => import('./pages/AdminCommissions'));
const AdminReviewModeration = lazy(() => import('./pages/AdminReviewModeration'));
const LandingPage = lazy(() => import('./pages/LandingPage'));
const PlusSubscription = lazy(() => import('./pages/PlusSubscription'));
const GiftCards = lazy(() => import('./pages/GiftCards'));
const CollectionDetail = lazy(() => import('./pages/CollectionDetail'));
const OffersPage = lazy(() => import('./pages/Offers'));
const GroupOrder = lazy(() => import('./pages/GroupOrder'));
const RecurringOrders = lazy(() => import('./pages/RecurringOrders'));

function App() {
  const loadFromStorage = useAuthStore((state) => state.loadFromStorage);
  const user = useAuthStore((state) => state.user);

  // Load auth from localStorage on app start
  useEffect(() => {
    loadFromStorage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Register device for push notifications when user is authenticated
  useEffect(() => {
    if (user) {
      deviceService.requestAndRegister().catch(() => {
        // silent — push is optional
      });
    }
  }, [user]);

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-surface flex flex-col">
        <OfflineBanner />
        <Header />
        <Toast />
        <VendorConflictModal />
        
        <main id="main-content" className="flex-1 pb-16 md:pb-0">
          <ErrorBoundary>
          <Suspense fallback={<div className="flex justify-center items-center min-h-[50vh]"><LoadingSpinner size="lg" /></div>}>
          <Routes>
            {/* Public routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route
              path="/vendors"
              element={
                <ProtectedRoute requiredRole="CUSTOMER">
                  <VendorList />
                </ProtectedRoute>
              }
            />
            <Route
              path="/vendors/:id"
              element={
                <ProtectedRoute requiredRole="CUSTOMER">
                  <VendorDetail />
                </ProtectedRoute>
              }
            />
            <Route
              path="/collections/:slug"
              element={
                <ProtectedRoute requiredRole="CUSTOMER">
                  <CollectionDetail />
                </ProtectedRoute>
              }
            />
            <Route
              path="/offers"
              element={
                <ProtectedRoute requiredRole="CUSTOMER">
                  <OffersPage />
                </ProtectedRoute>
              }
            />

            {/* Protected customer routes */}
            <Route
              path="/cart"
              element={
                <ProtectedRoute requiredRole="CUSTOMER">
                  <Cart />
                </ProtectedRoute>
              }
            />
            <Route
              path="/checkout"
              element={
                <ProtectedRoute requiredRole="CUSTOMER">
                  <Checkout />
                </ProtectedRoute>
              }
            />
            <Route
              path="/favorites"
              element={
                <ProtectedRoute requiredRole="CUSTOMER">
                  <Favorites />
                </ProtectedRoute>
              }
            />
            <Route
              path="/orders/:id"
              element={
                <ProtectedRoute>
                  <OrderTrack />
                </ProtectedRoute>
              }
            />
            <Route
              path="/orders"
              element={
                <ProtectedRoute requiredRole="CUSTOMER">
                  <MyOrders />
                </ProtectedRoute>
              }
            />
            <Route
              path="/group-order/new"
              element={
                <ProtectedRoute requiredRole="CUSTOMER">
                  <GroupOrder />
                </ProtectedRoute>
              }
            />
            <Route
              path="/group-order/:shareCode"
              element={
                <ProtectedRoute requiredRole="CUSTOMER">
                  <GroupOrder />
                </ProtectedRoute>
              }
            />
            <Route
              path="/recurring-orders"
              element={
                <ProtectedRoute requiredRole="CUSTOMER">
                  <RecurringOrders />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/plus"
              element={
                <ProtectedRoute requiredRole="CUSTOMER">
                  <PlusSubscription />
                </ProtectedRoute>
              }
            />
            <Route
              path="/gift-cards"
              element={
                <ProtectedRoute requiredRole="CUSTOMER">
                  <GiftCards />
                </ProtectedRoute>
              }
            />
            <Route
              path="/notifications"
              element={
                <ProtectedRoute>
                  <Notifications />
                </ProtectedRoute>
              }
            />

            {/* Vendor routes */}
            <Route
              path="/vendor/dashboard"
              element={
                <ProtectedRoute requiredRole="VENDOR">
                  <VendorDashboard />
                </ProtectedRoute>
              }
            />

            {/* Driver routes */}
            <Route
              path="/driver/dashboard"
              element={
                <ProtectedRoute requiredRole="DRIVER">
                  <DriverDashboard />
                </ProtectedRoute>
              }
            />

            {/* Admin routes */}
            <Route
              path="/admin/orders/:orderId/timeline"
              element={
                <ProtectedRoute requiredRole="ADMIN">
                  <AdminOrderTimeline />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/health"
              element={
                <ProtectedRoute requiredRole="ADMIN">
                  <AdminHealth />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/management"
              element={
                <ProtectedRoute requiredRole="ADMIN">
                  <AdminManagement />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute requiredRole="ADMIN">
                  <AdminReporting />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/refunds"
              element={
                <ProtectedRoute requiredRole="ADMIN">
                  <AdminRefunds />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/promos"
              element={
                <ProtectedRoute requiredRole="ADMIN">
                  <AdminPromos />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/commissions"
              element={
                <ProtectedRoute requiredRole="ADMIN">
                  <AdminCommissions />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reviews"
              element={
                <ProtectedRoute requiredRole="ADMIN">
                  <AdminReviewModeration />
                </ProtectedRoute>
              }
            />

            {/* Settings */}
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <Settings />
                </ProtectedRoute>
              }
            />

            {/* Default route - landing page or role-based redirect */}
            <Route path="/" element={<SmartHome />} />
            
            {/* 404 */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
          </ErrorBoundary>
        </main>

        <Footer />
        <BottomTabBar />
        <PWAInstallPrompt />
      </div>
    </BrowserRouter>
  );
}

// Smart home: landing page for guests, role redirect for authenticated
function SmartHome() {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LandingPage />;
  }

  // Redirect based on role
  switch (user?.role) {
    case 'VENDOR': return <Navigate to="/vendor/dashboard" replace />;
    case 'DRIVER': return <Navigate to="/driver/dashboard" replace />;
    case 'ADMIN': return <Navigate to="/admin/health" replace />;
    default: return <Navigate to="/vendors" replace />;
  }
}

// Simple 404 component
function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center">
      <div className="text-center">
        <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <span className="text-3xl">🔍</span>
        </div>
        <h1 className="text-3xl font-extrabold text-charcoal mb-2">404</h1>
        <p className="text-gray-400 mb-6">Page not found</p>
        <a href="/" className="inline-block px-6 py-3 bg-primary-500 text-white rounded-xl font-bold text-sm hover:bg-primary-600 transition-colors">
          Go home
        </a>
      </div>
    </div>
  );
}

export default App;
