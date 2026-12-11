import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { getApiBaseUrl } from './services/apiConfig';

import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';
import PublicOnlyRoute from './components/PublicOnlyRoute';

// Route-level code splitting so public users only download what they need
const Home = lazy(() => import('./pages/Home'));
const About = lazy(() => import('./pages/About'));
const Register = lazy(() => import('./pages/Register'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'));
const SuperAdminDashboard = lazy(() => import('./pages/superadmin/SuperAdminDashboard'));
const SuperAdminLogin = lazy(() => import('./pages/superadmin/SuperAdminLogin'));
const SuperAdminSetup = lazy(() => import('./pages/superadmin/SuperAdminSetup'));
const Events = lazy(() => import('./pages/Events'));
const Gallery = lazy(() => import('./pages/Gallery'));
const MemberPortal = lazy(() => import('./pages/MemberPortal'));
const Membership = lazy(() => import('./pages/Membership'));
const SignUp = lazy(() => import('./pages/SignUp'));
const Login = lazy(() => import('./pages/Login'));
const EventRegistration = lazy(() => import('./pages/EventRegistration'));
const TicketView = lazy(() => import('./pages/TicketView'));
const MobileScanner = lazy(() => import('./pages/MobileScanner'));
const TallyAccountLogin = lazy(() => import('./pages/superadmin/sections/TallyAccountLogin'));
const Contact = lazy(() => import('./pages/Contact'));

const PageLoader = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="w-10 h-10 border-4 border-primary-600/20 border-t-primary-600 rounded-full animate-spin" />
  </div>
);

// Layout Component
const Layout = ({ children }) => {
  const location = useLocation();
  const { currentUser, userData, loading } = useAuth();

  // Pre-warm backend server once on initial visit so API actions respond immediately
  useEffect(() => {
    fetch(`${getApiBaseUrl()}/`).catch(() => {});
  }, []);

  if (!loading && currentUser) {
    const isAllowedForStaff =
      location.pathname === '/scan' ||
      location.pathname.startsWith('/ticket/') ||
      location.pathname.startsWith('/event-registration/') ||
      location.pathname === '/admin' ||
      location.pathname === '/super-admin' ||
      location.pathname === '/tally-login';

    if (userData?.role === 'admin' && !isAllowedForStaff) {
      return <Navigate to="/admin" replace />;
    }
    if (userData?.role === 'super-admin' && !isAllowedForStaff) {
      return <Navigate to="/super-admin" replace />;
    }
  }

  const hideNavFooter =
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/super-admin') ||
    location.pathname.startsWith('/tally') ||
    location.pathname.startsWith('/ticket/') ||
    location.pathname === '/scan' ||
    [
      '/admin-login',
      '/super-admin-login',
      '/super-admin-setup',
      '/tally-login'
    ].includes(location.pathname);

  return (
    <div className="flex flex-col min-h-screen bg-white text-slate-900">
      {!hideNavFooter && <Navbar />}

      <main className="flex-grow">
        <Suspense fallback={<PageLoader />}>
          {children}
        </Suspense>
      </main>

      {!hideNavFooter && <Footer />}
    </div>
  );
};

function App() {
  return (
    <Router>
      <AuthProvider>
        <LanguageProvider>
          <Layout>
            <Routes>

              {/* Public Routes */}
              <Route path="/" element={<Home />} />
              <Route path="/about" element={<About />} />
              <Route path="/events" element={<Events />} />
              <Route path="/gallery" element={<Gallery />} />
              <Route
                path="/login"
                element={
                  <PublicOnlyRoute>
                    <Login />
                  </PublicOnlyRoute>
                }
              />
              <Route
                path="/signup"
                element={
                  <PublicOnlyRoute>
                    <SignUp />
                  </PublicOnlyRoute>
                }
              />
              <Route path="/membership" element={<Membership />} />
              <Route path="/contact-us" element={<Contact />} />

              <Route
                path="/event-registration/:eventId"
                element={<EventRegistration />}
              />
              <Route
                path="/ticket/:code"
                element={<TicketView />}
              />
              <Route
                path="/scan"
                element={<MobileScanner />}
              />

              {/* Member Routes */}
              <Route
                path="/register"
                element={
                  <ProtectedRoute>
                    <Register />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/renew"
                element={
                  <ProtectedRoute>
                    <MemberPortal />
                  </ProtectedRoute>
                }
              />

              {/* Admin Routes */}
              <Route
                path="/admin-login"
                element={
                  <PublicOnlyRoute>
                    <AdminLogin />
                  </PublicOnlyRoute>
                }
              />

              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'super-admin']}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />

              {/* Super Admin Routes */}
              <Route
                path="/super-admin-login"
                element={
                  <PublicOnlyRoute>
                    <SuperAdminLogin />
                  </PublicOnlyRoute>
                }
              />
              <Route path="/super-admin-setup" element={<SuperAdminSetup />} />

              <Route
                path="/super-admin"
                element={
                  <ProtectedRoute allowedRoles={['super-admin']}>
                    <SuperAdminDashboard />
                  </ProtectedRoute>
                }
              />

              {/* Tally Routes */}
              <Route
                path="/tally-login"
                element={<TallyAccountLogin />}
              />

            </Routes>
          </Layout>
        </LanguageProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;