import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router';
import Dashboard from './pages/Dashboard';
import Discovery from './pages/Discovery';
import InvestorDatabase from './pages/InvestorDatabase';
import CRM from './pages/CRM';
import Analytics from './pages/Analytics';
import Battlecards from './pages/Battlecards';
import Admin from './pages/Admin';
import Onboarding from './pages/Onboarding';
import DataRoom from './pages/DataRoom';
import Help from './pages/Help';
import Lookup from './pages/Lookup';
import VDRPublicViewer from './components/vdr/VDRPublicViewer';
import Chatbot from './components/Chatbot';
import Sidebar from './components/Sidebar';
import CommandPalette from './components/CommandPalette';
import OnboardingTourModal from './components/OnboardingTourModal';
import LoginPage from './components/LoginPage';
import { useAuth } from './lib/auth';
import { CompanyProvider } from './lib/companyContext';
import { OnboardingProvider } from './lib/onboardingContext';
import { WorkspaceModeProvider } from './lib/workspaceModeContext';
import { IntegrationsProvider } from './lib/integrationsContext';
import IntegrationsHubModal from './components/integrations/IntegrationsHubModal';
import ErrorBoundary from './components/ErrorBoundary';

function AppContent() {
  const { user, loading, isLookupOnlyMode, isSuperAdmin } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-900 text-slate-300">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-3 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
          <p className="text-sm font-medium text-slate-400">Loading RainMaker AI...</p>
        </div>
      </div>
    );
  }

  // Allow public access to /view/:linkId without requiring founder login
  if (window.location.pathname.startsWith('/view/')) {
    return (
      <Router>
        <Routes>
          <Route path="/view/:linkId" element={<VDRPublicViewer />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    );
  }

  // Ensure password reset links with oobCode or reset routes always display the password reset handler
  if (
    typeof window !== 'undefined' && (
      window.location.search.includes('oobCode=') ||
      window.location.hash.includes('oobCode=') ||
      window.location.pathname.startsWith('/reset-password') ||
      window.location.pathname.startsWith('/__/auth/action')
    )
  ) {
    return <LoginPage />;
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <WorkspaceModeProvider>
      <CompanyProvider>
        <OnboardingProvider>
          <IntegrationsProvider>
            <Router>
              <div className="flex flex-col h-screen bg-slate-50 text-slate-900 font-sans overflow-hidden">
                {!isLookupOnlyMode && <CommandPalette />}

                <div className="flex flex-1 overflow-hidden">
                  <Sidebar />

                  {/* Main Content Area */}
                  <main className="flex-1 min-w-0 overflow-y-auto flex flex-col bg-slate-50">
                    <div className="p-5 md:p-7 max-w-6xl mx-auto w-full">
                      <ErrorBoundary>
                        <Routes>
                          <Route
                            path="/"
                            element={isLookupOnlyMode ? <Navigate to="/lookup" replace /> : <Dashboard />}
                          />
                          <Route path="/database" element={<InvestorDatabase />} />
                          <Route path="/investors" element={<InvestorDatabase />} />
                          <Route path="/discovery" element={<Discovery />} />
                          <Route path="/crm" element={<CRM />} />
                          <Route path="/analytics" element={<Navigate to="/crm?tab=analytics" replace />} />
                          <Route path="/battlecards" element={<Battlecards />} />
                          <Route path="/dataroom" element={isSuperAdmin ? <DataRoom /> : <Navigate to={isLookupOnlyMode ? '/lookup' : '/'} replace />} />
                          <Route path="/vdr" element={isSuperAdmin ? <DataRoom /> : <Navigate to={isLookupOnlyMode ? '/lookup' : '/'} replace />} />
                          <Route path="/data-room" element={isSuperAdmin ? <DataRoom /> : <Navigate to={isLookupOnlyMode ? '/lookup' : '/'} replace />} />
                          <Route path="/view/:linkId" element={<VDRPublicViewer />} />
                          <Route path="/admin" element={<Admin />} />
                          <Route path="/help" element={<Help />} />
                          <Route path="/support" element={<Help />} />
                          <Route path="/lookup" element={<Lookup />} />
                          <Route path="/lookup-only" element={<Navigate to="/lookup" replace />} />
                          <Route path="/contacts-lookup" element={<Navigate to="/lookup" replace />} />
                          <Route path="/onboarding" element={<Onboarding />} />
                          <Route path="/profile" element={<Onboarding />} />
                          {/* Legacy Route Redirects */}
                          <Route path="/bypass" element={<Navigate to={isLookupOnlyMode ? '/lookup' : '/'} replace />} />
                          <Route path="/eval" element={<Navigate to={isLookupOnlyMode ? '/lookup' : '/'} replace />} />
                          <Route path="/evaluator" element={<Navigate to={isLookupOnlyMode ? '/lookup' : '/'} replace />} />
                          <Route path="/guest" element={<Navigate to={isLookupOnlyMode ? '/lookup' : '/'} replace />} />
                          <Route path="/demo" element={<Navigate to={isLookupOnlyMode ? '/lookup' : '/'} replace />} />
                          <Route path="/preview" element={<Navigate to={isLookupOnlyMode ? '/lookup' : '/'} replace />} />
                          <Route path="/capital-compass" element={<Navigate to={isLookupOnlyMode ? '/lookup' : '/'} replace />} />
                          <Route path="/customer-compass" element={<Navigate to={isLookupOnlyMode ? '/lookup' : '/crm'} replace />} />
                          <Route path="/compass" element={<Navigate to={isLookupOnlyMode ? '/lookup' : '/'} replace />} />
                          <Route path="*" element={<Navigate to={isLookupOnlyMode ? '/lookup' : '/'} replace />} />
                        </Routes>
                      </ErrorBoundary>
                    </div>
                  </main>

                  {/* Permanent Right-Hand Docked Chat Panel (hidden in Lookup-Only Mode) */}
                  {!isLookupOnlyMode && <Chatbot />}

                  {!isLookupOnlyMode && <OnboardingTourModal />}
                  {!isLookupOnlyMode && <IntegrationsHubModal />}
                </div>
              </div>
            </Router>
          </IntegrationsProvider>
        </OnboardingProvider>
      </CompanyProvider>
    </WorkspaceModeProvider>
  );
}

export default function App() {
  return <AppContent />;
}

