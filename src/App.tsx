import React, { useState, useEffect } from 'react';
import { Language, AppView, UserAccount } from './types';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { PortalCards } from './components/PortalCards';
import { ApplicationStatusView } from './components/ApplicationStatusView';
import { AdmissionRegistrationView } from './components/AdmissionRegistrationView';
import { LoginView } from './components/LoginView';
import { AdminDashboard } from './components/AdminDashboard';
import { TeacherPortalView } from './components/TeacherPortalView';
import { StudentPortalView } from './components/StudentPortalView';
import { ParentPortalView } from './components/ParentPortalView';
import { AboutSection } from './components/AboutSection';
import { HeritageTributeSection } from './components/HeritageTributeSection';
import { PublicNoticeBoardSection } from './components/PublicNoticeBoardSection';
import { Footer } from './components/Footer';
import { KgLearningHub } from './components/KgLearningHub';
import { Campus3DTourModal } from './components/Campus3DTourModal';
import { DigitalEBookReaderModal } from './components/DigitalEBookReaderModal';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './lib/firebase';
import { getActiveSession, setActiveSession, canUserAccessPortal } from './data/mockData';
import { scheduleAutoCloudSync, setCloudSyncToken, syncPublicFromCloudOnBoot, pullErpFromCloud } from './lib/backupAndSync';
import { LiveNotificationToast } from './components/NotificationCenter';
import { OfflineIndicator } from './components/PWAInstallControls';
import { CredentialVerifierAndEventsPanel } from './components/CredentialVerifierAndEventsPanel';
import { ContactAdminModal } from './components/ContactAdminModal';
import { OnlineAdmissionHubSection } from './components/OnlineAdmissionHubSection';

export default function App() {
  const [currentLang, setCurrentLang] = useState<Language>('om'); // Afaan Oromoo default as requested
  const [activeView, setActiveView] = useState<AppView>('home');
  const [targetStatusCode, setTargetStatusCode] = useState<string>('');
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => getActiveSession());
  const [firebaseIdToken, setFirebaseIdToken] = useState<string | null>(null);
  const [showGlobalTour3D, setShowGlobalTour3D] = useState<boolean>(false);
  const [showGlobalEBook, setShowGlobalEBook] = useState<boolean>(false);
  const [showGuestContactAdmin, setShowGuestContactAdmin] = useState<boolean>(false);

  useEffect(() => {
    setCloudSyncToken(firebaseIdToken);
  }, [firebaseIdToken]);

  useEffect(() => {
    document.documentElement.lang = currentLang;
  }, [currentLang]);

  useEffect(() => {
    const handleDataUpdated = () => {
      scheduleAutoCloudSync(1500);
      if (currentUser && !canUserAccessPortal(currentUser).allowed) {
        setActiveSession(null);
        setCurrentUser(null);
        setActiveView('login');
      }
    };
    window.addEventListener('chilimo:data-updated', handleDataUpdated);
    return () => window.removeEventListener('chilimo:data-updated', handleDataUpdated);
  }, [currentUser]);

  useEffect(() => {
    syncPublicFromCloudOnBoot();
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const token = await fbUser.getIdToken();
          setFirebaseIdToken(token);
          const pulled = await pullErpFromCloud(token).catch(() => ({ restoredModules: 0 }));
          if (pulled.restoredModules > 0) {
            window.dispatchEvent(new Event('chilimo:data-updated'));
          }
        } catch {
          setFirebaseIdToken(null);
        }
      } else {
        setFirebaseIdToken(null);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeView]);

  const handleNavigate = (view: AppView) => {
    setActiveView(view);
  };

  const handleQuickTrack = (code: string) => {
    setTargetStatusCode(code);
    setActiveView('status_check');
  };

  const handleRegistrationSuccess = (code: string) => {
    setTargetStatusCode(code);
    setActiveView('status_check');
  };

  const handleLoginSuccess = (user: UserAccount) => {
    setCurrentUser(user);
    if (user.role === 'admin' || user.role === 'employee') {
      setActiveView('admin_dashboard');
    } else if (user.role === 'teacher') {
      setActiveView('teacher_dashboard');
    } else if (user.role === 'student') {
      setActiveView('student_dashboard');
    } else if (user.role === 'parent') {
      setActiveView('parent_dashboard');
    } else {
      setActiveView('home');
    }
  };

  const handleLogout = () => {
    setActiveSession(null);
    setCurrentUser(null);
    setFirebaseIdToken(null);
    signOut(auth).catch(() => {});
    setActiveView('home');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 font-sans">
      {/* Top Navbar */}
      <Navbar
        currentLang={currentLang}
        onLanguageChange={setCurrentLang}
        activeView={activeView}
        onNavigate={handleNavigate}
        onQuickTrack={handleQuickTrack}
        currentUser={currentUser}
        onLogout={handleLogout}
        onOpenTour3D={() => setShowGlobalTour3D(true)}
        onOpenEBook={() => setShowGlobalEBook(true)}
      />

      {/* Main View Router */}
      <main className="flex-1">
        {activeView === 'home' && (
          <>
            <HeroSection
              currentLang={currentLang}
              onNavigate={handleNavigate}
              onQuickTrack={handleQuickTrack}
              onOpenContactAdmin={() => setShowGuestContactAdmin(true)}
            />
            <PortalCards
              currentLang={currentLang}
              onNavigate={handleNavigate}
            />
            <section className="py-14 sm:py-18 bg-slate-50 border-b border-slate-200">
              <div className="max-w-7xl mx-auto px-4 sm:px-6">
                <OnlineAdmissionHubSection
                  currentLang={currentLang}
                  mode="public"
                  onTrackCode={handleQuickTrack}
                />
              </div>
            </section>
            <HeritageTributeSection
              currentLang={currentLang}
              onNavigate={handleNavigate}
            />
            <AboutSection
              currentLang={currentLang}
              onNavigate={handleNavigate}
            />
            <PublicNoticeBoardSection
              currentLang={currentLang}
              onNavigate={handleNavigate}
              onOpenContactAdmin={() => setShowGuestContactAdmin(true)}
            />
          </>
        )}

        {activeView === 'status_check' && (
          <ApplicationStatusView
            currentLang={currentLang}
            onBack={() => setActiveView('home')}
            initialCode={targetStatusCode}
          />
        )}

        {activeView === 'register_admission' && (
          <AdmissionRegistrationView
            currentLang={currentLang}
            onBack={() => setActiveView('home')}
            onSuccess={handleRegistrationSuccess}
          />
        )}

        {activeView === 'login' && (
          <LoginView
            currentLang={currentLang}
            onBack={() => setActiveView('home')}
            onSuccess={handleLoginSuccess}
            onFirebaseToken={setFirebaseIdToken}
          />
        )}

        {activeView === 'admin_dashboard' && currentUser && (
          <AdminDashboard
            currentLang={currentLang}
            currentAdmin={currentUser}
            firebaseIdToken={firebaseIdToken}
            onFirebaseToken={setFirebaseIdToken}
            onLogout={handleLogout}
            onBackToHome={() => setActiveView('home')}
          />
        )}

        {activeView === 'teacher_dashboard' && currentUser && (
          <TeacherPortalView
            currentLang={currentLang}
            currentTeacher={currentUser}
            firebaseIdToken={firebaseIdToken}
            onLogout={handleLogout}
            onBackToHome={() => setActiveView('home')}
          />
        )}

        {activeView === 'student_dashboard' && currentUser && (
          <StudentPortalView
            currentLang={currentLang}
            currentStudent={currentUser}
            firebaseIdToken={firebaseIdToken}
            onLogout={handleLogout}
            onBackToHome={() => setActiveView('home')}
          />
        )}

        {activeView === 'parent_dashboard' && currentUser && (
          <ParentPortalView
            currentLang={currentLang}
            currentParent={currentUser}
            firebaseIdToken={firebaseIdToken}
            onLogout={handleLogout}
            onBackToHome={() => setActiveView('home')}
          />
        )}

        {activeView === 'about' && (
          <>
            <AboutSection
              currentLang={currentLang}
              onNavigate={handleNavigate}
            />
            <HeritageTributeSection
              currentLang={currentLang}
              onNavigate={handleNavigate}
            />
          </>
        )}

        {activeView === 'kg_hub' && (
          <KgLearningHub
            currentLang={currentLang}
            onBack={() => setActiveView('home')}
          />
        )}

        {activeView === 'public_verifier' && (
          <section className="py-10 bg-slate-50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-2xl font-bold text-[#0b172a]">
                    Chilimo Academy Public Verification Portal
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Verify authentic student/teacher ID cards, payment receipts, admission tracking codes, and campus events.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveView('home')}
                  className="px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-800 cursor-pointer"
                >
                  ← Back to Home
                </button>
              </div>
              <CredentialVerifierAndEventsPanel
                currentLang={currentLang}
                viewerRole="guest"
                viewerId="guest"
                viewerName="Public Visitor"
                initialSubTab="verifier"
              />
            </div>
          </section>
        )}
      </main>

      {/* Footer */}
      <Footer
        currentLang={currentLang}
        onNavigate={handleNavigate}
      />

      {/* Global 3D Virtual Campus Tour Modal */}
      {showGlobalTour3D && (
        <Campus3DTourModal onClose={() => setShowGlobalTour3D(false)} />
      )}

      {/* Global Digital E-Books Reader Modal */}
      {showGlobalEBook && (
        <DigitalEBookReaderModal onClose={() => setShowGlobalEBook(false)} />
      )}

      {/* Live Admission & Notice Board Notification Toast */}
      <LiveNotificationToast
        currentLang={currentLang}
        currentUser={currentUser}
        onNavigate={handleNavigate}
        onTrackApplication={handleQuickTrack}
      />

      {/* Global Contact Admin Modal for Home / Guest Visitors */}
      <ContactAdminModal
        isOpen={showGuestContactAdmin}
        onClose={() => setShowGuestContactAdmin(false)}
        currentLang={currentLang}
        senderRole={currentUser?.role || 'guest'}
        currentUser={currentUser}
        firebaseIdToken={firebaseIdToken}
      />

      {/* PWA Offline Connectivity Indicator */}
      <OfflineIndicator currentLang={currentLang} />
    </div>
  );
}
