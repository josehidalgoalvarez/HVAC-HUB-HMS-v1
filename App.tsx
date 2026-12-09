
import React, { useState, useEffect } from 'react';
import { ViewType } from './types';
import { useTheme } from './hooks/useTheme';
import { DataProvider, ActionContext, InventoryContext } from './context/DataContext';
import LayoutWrapper from './components/layout/LayoutWrapper';
import Router from './components/Router';
import ErrorBoundary from './components/common/ErrorBoundary';
import { TutorialOverlay } from './components/tutorial/TutorialOverlay';
import { TUTORIAL_STEPS } from './tutorial';
import AuthGate, { isPublicView } from './components/auth/AuthGate';
import { apiClient } from './src/api/client';

const VIEW_PARAM_MAP: Record<string, ViewType> = {
  parts: ViewType.PARTS,
  stockpile: ViewType.STOCKPILE_INVENTORY,
  properties: ViewType.PROPERTIES,
  'reset-password': ViewType.RESET_PASSWORD,
  users: ViewType.USERS,
};

const getInitialView = (): ViewType => {
  try {
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    if (viewParam) {
      const normalized = viewParam.trim().toLowerCase();
      if (VIEW_PARAM_MAP[normalized]) return VIEW_PARAM_MAP[normalized];
      const allViews = Object.values(ViewType) as string[];
      if (allViews.includes(normalized)) return normalized as ViewType;
    }
  } catch {}
  return getSession('pt_activeView', ViewType.PROPERTIES, (val) => Object.values(ViewType).includes(val));
};

// Helper to get session data safely with optional validation
const getSession = <T,>(key: string, fallback: T, validator?: (val: any) => boolean): T => {
  try {
    const saved = sessionStorage.getItem(key);
    if (!saved) return fallback;
    const parsed = JSON.parse(saved);
    if (validator && !validator(parsed)) {
      sessionStorage.removeItem(key);
      return fallback;
    }
    return parsed;
  } catch (e) {
    return fallback;
  }
};

// Inner component to consume context
const AppContent: React.FC = () => {
  const [token, setToken] = useState<string | null>(() => apiClient.getToken());
  // Initialize state from URL ?view= > Session Storage > PROPERTIES default
  const [activeView, setActiveView] = useState<ViewType>(getInitialView);
  const [currentStockpileId, setCurrentStockpileId] = useState<string | number | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('id');
    } catch {
      return null;
    }
  });
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(() =>
    getSession('pt_selectedPropertyId', null)
  );
  const [selectedApplianceId, setSelectedApplianceId] = useState<string | null>(() =>
    getSession('pt_selectedApplianceId', null)
  );
  const [isEditMode, setIsEditMode] = useState(() =>
    getSession('pt_isEditMode', false)
  );
  const [previousView, setPreviousView] = useState<ViewType | null>(() =>
    getSession('pt_previousView', null)
  );

  const { isDarkMode, toggleDarkMode } = useTheme();

  // Subscribe to auth events from apiClient
  useEffect(() => {
    const onAuthChanged = () => setToken(apiClient.getToken());
    const onUnauthorized = () => setToken(null);
    window.addEventListener('hvachome:auth-changed', onAuthChanged);
    window.addEventListener('hvachome:unauthorized', onUnauthorized);
    return () => {
      window.removeEventListener('hvachome:auth-changed', onAuthChanged);
      window.removeEventListener('hvachome:unauthorized', onUnauthorized);
    };
  }, []);

  // Persist State Changes to Session Storage
  useEffect(() => { sessionStorage.setItem('pt_activeView', JSON.stringify(activeView)); }, [activeView]);
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (activeView === ViewType.STOCKPILE_INVENTORY) {
        url.searchParams.set('view', 'stockpile');
        if (currentStockpileId !== null && String(currentStockpileId) !== '') {
          url.searchParams.set('id', String(currentStockpileId));
        } else {
          url.searchParams.delete('id');
        }
      } else if (activeView === ViewType.RESET_PASSWORD) {
        url.searchParams.set('view', 'reset-password');
        url.searchParams.delete('id');
      } else {
        url.searchParams.set('view', String(activeView).toLowerCase());
        url.searchParams.delete('id');
      }
      window.history.replaceState(null, '', url.toString());
    } catch {}
  }, [activeView, currentStockpileId]);
  useEffect(() => { sessionStorage.setItem('pt_selectedPropertyId', JSON.stringify(selectedPropertyId)); }, [selectedPropertyId]);
  useEffect(() => { sessionStorage.setItem('pt_selectedApplianceId', JSON.stringify(selectedApplianceId)); }, [selectedApplianceId]);
  useEffect(() => { sessionStorage.setItem('pt_isEditMode', JSON.stringify(isEditMode)); }, [isEditMode]);
  useEffect(() => { sessionStorage.setItem('pt_previousView', JSON.stringify(previousView)); }, [previousView]);

  // --- Tutorial State ---
  const { isTutorialActive, tutorialStep } = React.useContext(InventoryContext)!;
  const { endTutorial, setTutorialStep } = React.useContext(ActionContext)!;

  // Helper to handle tutorial navigation
  const navigateToStep = (stepIndex: number) => {
    const step = TUTORIAL_STEPS[stepIndex];
    if (step && step.view) {
      setActiveView(step.view);
    }
  };

  // Execute navigation when step changes
  useEffect(() => {
    if (isTutorialActive) {
      navigateToStep(tutorialStep);
    }
  }, [tutorialStep, isTutorialActive]);

  const handleNextStep = () => {
    if (tutorialStep < TUTORIAL_STEPS.length - 1) {
      setTutorialStep(tutorialStep + 1);
    } else {
      endTutorial();
    }
  };

  const handlePrevStep = () => {
    if (tutorialStep > 0) {
      setTutorialStep(tutorialStep - 1);
    }
  };

  const readOnly = token === null;
  const isManagement = token !== null && apiClient.getUser()?.role === 'management';
  const [authPrompt, setAuthPrompt] = useState<'login' | 'forgot' | null>(null);

  const handleReturnToAuth = (mode: 'login' | 'forgot') => {
    try {
      window.history.replaceState(null, '', window.location.pathname);
    } catch {}
    setActiveView(ViewType.PROPERTIES);
    setAuthPrompt(mode);
  };

  return (
    <div className={`min-h-screen transition-colors duration-300 ${isDarkMode ? 'dark' : ''}`}>
      <AuthGate
        token={token}
        onTokenChange={setToken}
        publicView={isPublicView(activeView)}
        hidePublicBar={activeView === ViewType.RESET_PASSWORD}
        initialPrompt={authPrompt}
        onPromptHandled={() => setAuthPrompt(null)}
        onBrowsePublic={() => {
          setActiveView(ViewType.PROPERTIES);
          setAuthPrompt(null);
        }}
      >
        <LayoutWrapper
          activeView={activeView}
          isManagement={isManagement}
          onNavigate={(view) => {
            setActiveView(view);
            window.scrollTo(0, 0);
          }}
        >
          <ErrorBoundary fallbackTitle="View Rendering Error">
            <Router
              activeView={activeView}
              selectedPropertyId={selectedPropertyId}
              selectedApplianceId={selectedApplianceId}
              isEditMode={isEditMode}
              readOnly={readOnly}
              onStockpileChange={setCurrentStockpileId}
              setActiveView={setActiveView}
              setPreviousView={setPreviousView}
              setSelectedPropertyId={setSelectedPropertyId}
              setSelectedApplianceId={setSelectedApplianceId}
              setIsEditMode={setIsEditMode}
              previousView={previousView}
              toggleDarkMode={toggleDarkMode}
              isDarkMode={isDarkMode}
              isManagement={isManagement}
              onBackToSignIn={() => handleReturnToAuth('login')}
              onRequestNewResetLink={() => handleReturnToAuth('forgot')}
            />
          </ErrorBoundary>
        </LayoutWrapper>
      </AuthGate>

      {isTutorialActive && TUTORIAL_STEPS[tutorialStep] && (
        <TutorialOverlay
          step={TUTORIAL_STEPS[tutorialStep]}
          stepIndex={tutorialStep}
          totalSteps={TUTORIAL_STEPS.length}
          onNext={handleNextStep}
          onPrev={handlePrevStep}
          onExit={endTutorial}
        />
      )}
    </div>
  );
}

const App: React.FC = () => {
  return (
    <DataProvider>
      <AppContent />
    </DataProvider>
  );
};

export default App;
