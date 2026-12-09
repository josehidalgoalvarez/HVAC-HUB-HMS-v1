
import React from 'react';
import {
  ViewType,
  Building,
  Unit,
  Ticket,
  RunSheet,
  Notice,
  Watch,
  Stockpile,
  Part,
  Correction
} from '../types';
import type { RunSheetBlock } from '../types/domain';
import ViewLoadingSkeleton from './common/ViewLoadingSkeleton';

// Route-level code splitting with React.lazy
const PropertyListView = React.lazy(() => import('./properties/PropertyListView'));
const AddPropertyView = React.lazy(() => import('./properties/AddPropertyView'));
const PropertyLandingView = React.lazy(() => import('./properties/PropertyLandingView'));
const PropertyDetailView = React.lazy(() => import('./properties/PropertyDetailView'));
const ApplianceModule = React.lazy(() => import('./appliances/ApplianceModule'));
const ProfileView = React.lazy(() => import('./profile/ProfileView'));
const TicketListView = React.lazy(() => import('./tickets/TicketListView').then(m => ({ default: m.TicketListView })));

const DayPlanView = React.lazy(() => import('./runsheets/DayPlanView').then(m => ({ default: m.DayPlanView })));
const QuickLogWidget = React.lazy(() => import('./jobs/QuickLogWidget'));
const PartsView = React.lazy(() => import('./parts/PartsView'));
const WatchesView = React.lazy(() => import('./watches/WatchesView'));
const SOPListView = React.lazy(() => import('./sops/SOPListView').then(m => ({ default: m.SOPListView })));
const SOPRunView = React.lazy(() => import('./sops/SOPRunView').then(m => ({ default: m.SOPRunView })));
const InsightsView = React.lazy(() => import('./insights/InsightsView').then(m => ({ default: m.InsightsView })));
const FieldNotesView = React.lazy(() => import('./sops/FieldNotesView').then(m => ({ default: m.FieldNotesView })));
const StockpileInventoryView = React.lazy(() => import('./parts/StockpileInventoryView'));
const BuyListView = React.lazy(() => import('./parts/BuyListView').then(m => ({ default: m.BuyListView })));
const ResetPasswordView = React.lazy(() => import('./auth/ResetPasswordView').then(m => ({ default: m.ResetPasswordView })));
const UsersAdminView = React.lazy(() => import('./admin/UsersAdminView'));

// Note: Ensure PropertyDetailView is the correct new component. 
// Since we have a duplicate file issue, we are importing from './properties/PropertyDetailView' explicitly.
// But in the file tree, PropertyDetailView was in 'components/properties/'.

interface RouterProps {
  activeView: ViewType;
  selectedPropertyId: string | null;
  selectedApplianceId: string | null;
  isEditMode: boolean;
  readOnly?: boolean;
  onStockpileChange?: (id: string | number | null) => void;

  // Navigation Setters
  setActiveView: (view: ViewType) => void;
  setPreviousView: (view: ViewType | null) => void;
  setSelectedPropertyId: (id: string | null) => void;
  setSelectedApplianceId: (id: string | null) => void;
  setIsEditMode: (mode: boolean) => void;

  // Navigation State
  previousView: ViewType | null;
  toggleDarkMode: () => void;
  isDarkMode: boolean;
  isManagement?: boolean;
  onBackToSignIn?: () => void;
  onRequestNewResetLink?: () => void;
}

export interface PropertiesNavState {
  navLevel: 'root' | 'complex' | 'building' | 'unit' | 'defaults';
  selectedComplexId: string | null;
  selectedBuildingId: string | null;
  selectedUnitId: string | null;
  defaultsSectionFilter?: string;
}

const PROPERTIES_NAV_STORAGE_KEY = 'hvachome-properties-nav';

function loadStoredPropertiesNav(): PropertiesNavState {
  try {
    const raw = sessionStorage.getItem(PROPERTIES_NAV_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.navLevel === 'string') {
        return {
          navLevel: parsed.navLevel || 'root',
          selectedComplexId: parsed.selectedComplexId ?? null,
          selectedBuildingId: parsed.selectedBuildingId ?? null,
          selectedUnitId: parsed.selectedUnitId ?? null,
          defaultsSectionFilter: parsed.defaultsSectionFilter ?? 'all'
        };
      }
    }
  } catch (err) {
    // sessionStorage unavailable or private mode
  }
  return {
    navLevel: 'root',
    selectedComplexId: null,
    selectedBuildingId: null,
    selectedUnitId: null,
    defaultsSectionFilter: 'all'
  };
}

function savePropertiesNav(state: PropertiesNavState) {
  try {
    sessionStorage.setItem(PROPERTIES_NAV_STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    // sessionStorage full or private mode
  }
}

const Router: React.FC<RouterProps> = ({
  activeView,
  selectedPropertyId,
  selectedApplianceId,
  isEditMode,
  readOnly = false,
  onStockpileChange,
  setActiveView,
  setPreviousView,
  setSelectedPropertyId,
  setSelectedApplianceId,
  setIsEditMode,
  previousView,
  toggleDarkMode,
  isDarkMode,
  isManagement = false,
  onBackToSignIn,
  onRequestNewResetLink
}) => {
  const [selectedTicketId, setSelectedTicketId] = React.useState<string | null>(null);
  const [selectedSopId, setSelectedSopId] = React.useState<string>('sop-gas-furnace-service');
  const [selectedBlockForQuickLog, setSelectedBlockForQuickLog] = React.useState<RunSheetBlock | null>(null);
  
  // Lifted Properties navigation state (sticky within session)
  const [propertiesNav, setPropertiesNav] = React.useState<PropertiesNavState>(() => loadStoredPropertiesNav());
  const [selectedStockpileId, setSelectedStockpileId] = React.useState<string | number | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const id = params.get('id');
      return id ? id : null;
    } catch {
      return null;
    }
  });

  React.useEffect(() => {
    onStockpileChange?.(selectedStockpileId);
  }, [selectedStockpileId, onStockpileChange]);

  const handleUpdatePropertiesNav = React.useCallback((updates: Partial<PropertiesNavState>) => {
    setPropertiesNav(prev => {
      const next: PropertiesNavState = { ...prev, ...updates };
      savePropertiesNav(next);
      return next;
    });
  }, []);

  // --- Navigation Handlers ---

  const handleOpenStockpileInventory = (stockpileId: number | string) => {
    setSelectedStockpileId(stockpileId);
    setPreviousView(activeView);
    setActiveView(ViewType.STOCKPILE_INVENTORY);
    window.scrollTo(0, 0);
  };

  const handlePropertyClick = (id: string) => {
    setSelectedPropertyId(id);
    setPreviousView(ViewType.PROPERTIES);
    setActiveView(ViewType.PROPERTY_DETAIL);
    window.scrollTo(0, 0);
  };

  const handleOpenPropertyDetail = () => {
    setPreviousView(ViewType.PROPERTIES);
    setActiveView(ViewType.PROPERTY_DETAIL);
    window.scrollTo(0, 0);
  };

  const handleApplianceClick = (id: string) => {
    setSelectedApplianceId(id);
    if ([ViewType.PROPERTY_DETAIL, ViewType.PROPERTY_LANDING].includes(activeView)) {
      setPreviousView(activeView);
    } else {
      setPreviousView(ViewType.APPLIANCES);
    }
    setActiveView(ViewType.APPLIANCE_DETAIL);
    window.scrollTo(0, 0);
  };

  // --- Route Rendering ---

  const renderActiveView = () => {
    switch (activeView) {
    case ViewType.PROPERTIES:
      return (
        <PropertyListView
          onPropertyClick={handlePropertyClick}
          onAddProperty={() => setActiveView(ViewType.ADD_PROPERTY)}
          isEditMode={readOnly ? false : isEditMode}
          readOnly={readOnly}
          initialNavLevel={propertiesNav.navLevel}
          initialComplexId={propertiesNav.selectedComplexId}
          initialBuildingId={propertiesNav.selectedBuildingId}
          initialUnitId={propertiesNav.selectedUnitId}
          initialDefaultsFilter={propertiesNav.defaultsSectionFilter}
          onPropertiesNavChange={handleUpdatePropertiesNav}
          onOpenStockpileInventory={handleOpenStockpileInventory}
          onApplianceClick={handleApplianceClick}
        />
      );

    case ViewType.ADD_PROPERTY:
      return (
        <AddPropertyView
          onCancel={() => setActiveView(ViewType.PROPERTIES)}
          onSave={() => setActiveView(ViewType.PROPERTIES)} // Data saving handled inside via useActions
        />
      );

    case ViewType.PROPERTY_LANDING:
      if (!selectedPropertyId) return <div>Property not selected</div>;
      return (
        <PropertyLandingView
          propertyId={selectedPropertyId}
          onBack={() => setActiveView(ViewType.PROPERTIES)}
          onOpenDetail={handleOpenPropertyDetail}
          onEditProperty={() => setActiveView(ViewType.EDIT_PROPERTY)}
          onApplianceClick={handleApplianceClick}
          onAddAppliance={() => {
            setPreviousView(ViewType.PROPERTY_LANDING);
            setActiveView(ViewType.ADD_APPLIANCE);
          }}
          isEditMode={readOnly ? false : isEditMode}
        />
      );

    case ViewType.EDIT_PROPERTY:
      if (!selectedPropertyId) return <div>Property not selected</div>;
      return (
        <AddPropertyView
          initialPropertyId={selectedPropertyId}
          onCancel={() => setActiveView(ViewType.PROPERTY_LANDING)}
          onSave={() => setActiveView(ViewType.PROPERTY_LANDING)}
        />
      );

    case ViewType.PROPERTY_DETAIL:
      if (!selectedPropertyId) return <div>Property not selected</div>;
      return (
        <PropertyDetailView
          propertyId={selectedPropertyId}
          onBack={() => setActiveView(ViewType.PROPERTIES)}
          onApplianceClick={handleApplianceClick}
          isEditMode={readOnly ? false : isEditMode}
          readOnly={readOnly}
          onOpenStockpileInventory={handleOpenStockpileInventory}
          onOpenTicket={(ticketId) => {
            setSelectedTicketId(ticketId);
            setActiveView(ViewType.TICKETS);
          }}
          onNavigateComplex={(complexId) => {
            handleUpdatePropertiesNav({
              navLevel: 'complex',
              selectedComplexId: complexId,
              selectedBuildingId: null,
              selectedUnitId: null,
            });
            setActiveView(ViewType.PROPERTIES);
          }}
        />
      );

    case ViewType.APPLIANCES:
    case ViewType.APPLIANCE_DETAIL:
    case ViewType.ADD_APPLIANCE:
      return (
        <ApplianceModule
          activeView={activeView}
          selectedApplianceId={selectedApplianceId}
          selectedPropertyId={selectedPropertyId}
          onNavigate={(view, id) => {
            if (view === ViewType.APPLIANCES && previousView) {
              if ([ViewType.PROPERTY_LANDING, ViewType.PROPERTY_DETAIL].includes(previousView)) {
                setActiveView(previousView);
              } else {
                setActiveView(ViewType.APPLIANCES);
              }
            } else {
              setActiveView(view);
            }
            if (id) setSelectedApplianceId(id);
          }}
          isEditMode={readOnly ? false : isEditMode}
          onViewProperty={(pid) => {
            setSelectedPropertyId(pid);
            setActiveView(ViewType.PROPERTY_DETAIL);
          }}
          onOpenTicket={(ticketId) => {
            setSelectedTicketId(ticketId);
            setPreviousView(activeView);
            setActiveView(ViewType.TICKETS);
            window.scrollTo(0, 0);
          }}
        />
      );

    case ViewType.PROFILE:
      return (
        <ProfileView
          isDarkMode={isDarkMode}
          onToggleDarkMode={toggleDarkMode}
          isEditMode={isEditMode}
          onToggleEditMode={setIsEditMode}
          onOpenParts={() => setActiveView(ViewType.PARTS)}
          onOpenBuyList={() => {
            setPreviousView(ViewType.PROFILE);
            setActiveView(ViewType.BUY_LIST);
          }}
          onOpenWatches={() => setActiveView(ViewType.WATCHES)}
          onOpenSops={() => setActiveView(ViewType.SOPS)}
          onOpenDefaults={() => {
            handleUpdatePropertiesNav({
              navLevel: 'defaults',
              selectedComplexId: null,
              selectedBuildingId: null,
              selectedUnitId: null,
              defaultsSectionFilter: 'all'
            });
            setActiveView(ViewType.PROPERTIES);
          }}
        />
      );

    case ViewType.TICKETS:
      return (
        <TicketListView
          onBack={() => setActiveView(ViewType.PROPERTIES)}
          initialSelectedTicketId={selectedTicketId}
          onOpenWatches={() => setActiveView(ViewType.WATCHES)}
          onOpenInsights={() => {
            setPreviousView(ViewType.TICKETS);
            setActiveView(ViewType.INSIGHTS);
          }}
          onRunSop={(ticketId, sopId) => {
            setSelectedTicketId(ticketId);
            if (sopId) setSelectedSopId(sopId);
            setPreviousView(ViewType.TICKETS);
            setActiveView(ViewType.SOP_RUN);
          }}
        />
      );

    case ViewType.RUN_SHEET:
      return (
        <DayPlanView
          onBack={() => setActiveView(ViewType.PROPERTIES)}
          onOpenTicket={(ticketId) => {
            setSelectedTicketId(ticketId);
            setActiveView(ViewType.TICKETS);
          }}
          onOpenQuickLog={(block) => {
            setSelectedBlockForQuickLog(block);
            setActiveView(ViewType.QUICK_LOG);
          }}
        />
      );

    case ViewType.QUICK_LOG:
      return (
        <QuickLogWidget
          block={selectedBlockForQuickLog}
          onBack={() => {
            if (previousView) {
              setActiveView(previousView);
            } else {
              setActiveView(ViewType.RUN_SHEET);
            }
          }}
        />
      );

    case ViewType.PARTS:
      return (
        <PartsView
          readOnly={readOnly}
          onBack={() => setActiveView(ViewType.PROPERTIES)}
          onOpenTicket={(ticketId) => {
            setSelectedTicketId(ticketId);
            setActiveView(ViewType.TICKETS);
          }}
          onOpenStockpileInventory={handleOpenStockpileInventory}
          onOpenBuyList={readOnly ? undefined : () => {
            setPreviousView(ViewType.PARTS);
            setActiveView(ViewType.BUY_LIST);
          }}
        />
      );

    case ViewType.BUY_LIST:
      return (
        <BuyListView
          onBack={() => {
            if (previousView) {
              setActiveView(previousView);
            } else {
              setActiveView(ViewType.PARTS);
            }
          }}
          onOpenTicket={(ticketId) => {
            setSelectedTicketId(ticketId);
            setActiveView(ViewType.TICKETS);
          }}
        />
      );

    case ViewType.STOCKPILE_INVENTORY:
      if (!selectedStockpileId) {
        return (
          <div className="p-8 text-center text-sm text-gray-500">
            No stockpile location selected.
            <button
              onClick={() => setActiveView(ViewType.PARTS)}
              className="mt-3 block mx-auto px-4 py-2 bg-primary text-white rounded-xl font-bold text-xs"
            >
              Go to Parts
            </button>
          </div>
        );
      }
      return (
        <StockpileInventoryView
          readOnly={readOnly}
          stockpileId={selectedStockpileId}
          onBack={() => {
            if (previousView) {
              setActiveView(previousView);
            } else {
              setActiveView(ViewType.PARTS);
            }
          }}
          onOpenTicket={(ticketId) => {
            setSelectedTicketId(ticketId);
            setActiveView(ViewType.TICKETS);
          }}
          onOpenProperty={(buildingId) => {
            setSelectedPropertyId(buildingId);
            setPreviousView(ViewType.PROPERTIES);
            setActiveView(ViewType.PROPERTY_DETAIL);
            window.scrollTo(0, 0);
          }}
        />
      );

    case ViewType.NOTICES:
      // Notice Pipeline retired per Batch A-revised: redirected to Tickets
      return (
        <TicketListView
          onBack={() => setActiveView(ViewType.PROPERTIES)}
          initialSelectedTicketId={selectedTicketId}
          onOpenWatches={() => setActiveView(ViewType.WATCHES)}
        />
      );

    case ViewType.WATCHES:
      return (
        <WatchesView
          onBack={() => setActiveView(ViewType.PROPERTIES)}
        />
      );

    case ViewType.INSIGHTS:
      return (
        <InsightsView
          onBack={() => {
            if (previousView) {
              setActiveView(previousView);
            } else {
              setActiveView(ViewType.TICKETS);
            }
          }}
        />
      );

    case ViewType.SOPS:
      return (
        <SOPListView
          onBack={() => {
            if (previousView) {
              setActiveView(previousView);
            } else {
              setActiveView(ViewType.PROFILE);
            }
          }}
          onOpenFieldNotes={() => {
            setPreviousView(ViewType.SOPS);
            setActiveView(ViewType.FIELD_NOTES);
          }}
          onStartRun={(sopId) => {
            setSelectedSopId(sopId);
            setPreviousView(ViewType.SOPS);
            setActiveView(ViewType.SOP_RUN);
          }}
        />
      );

    case ViewType.FIELD_NOTES:
      return (
        <FieldNotesView
          onBack={() => {
            if (previousView) {
              setActiveView(previousView);
            } else {
              setActiveView(ViewType.SOPS);
            }
          }}
        />
      );

    case ViewType.SOP_RUN:
      return (
        <SOPRunView
          sopId={selectedSopId}
          ticketId={selectedTicketId}
          onBack={() => {
            if (previousView) {
              setActiveView(previousView);
            } else {
              setActiveView(ViewType.SOPS);
            }
          }}
          onRunFinished={(run) => {
            if (run.ticket_id) {
              setSelectedTicketId(String(run.ticket_id));
              setActiveView(ViewType.TICKETS);
            } else {
              setActiveView(ViewType.SOPS);
            }
          }}
        />
      );

      case ViewType.USERS:
        if (!isManagement) {
          return (
            <div className="max-w-md mx-auto p-6 text-center space-y-3">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Management access required</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Only management accounts can view and manage team users.
              </p>
              <button
                type="button"
                onClick={() => setActiveView(ViewType.PROPERTIES)}
                className="h-10 px-4 rounded-lg bg-[#0077b6] text-white text-sm font-semibold"
              >
                Return to Properties
              </button>
            </div>
          );
        }
        return <UsersAdminView />;

      case ViewType.RESET_PASSWORD:
        return (
          <ResetPasswordView
            onBackToSignIn={() => {
              if (onBackToSignIn) {
                onBackToSignIn();
              } else {
                setActiveView(ViewType.PROPERTIES);
              }
            }}
            onRequestNewLink={() => {
              if (onRequestNewResetLink) {
                onRequestNewResetLink();
              } else {
                setActiveView(ViewType.PROPERTIES);
              }
            }}
          />
        );

      default:
        return (
          <div className="flex flex-col items-center justify-center p-8 text-center min-h-[40vh]">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-3">
              <span aria-hidden="true" className="material-symbols-outlined text-2xl">explore_off</span>
            </div>
            <h3 className="text-lg font-bold text-brand-black dark:text-white">View Not Found</h3>
            <p className="text-sm text-text-sub-light dark:text-text-sub-dark mt-1 max-w-xs">
              The requested view ({String(activeView)}) does not exist or has been retired.
            </p>
            <button
              onClick={() => setActiveView(ViewType.PROPERTIES)}
              className="mt-4 px-4 py-2 bg-primary text-white rounded-xl font-bold text-xs shadow-md hover:opacity-90 transition"
            >
              Return to Properties
            </button>
          </div>
        );
    }
  };

  return (
    <React.Suspense fallback={<ViewLoadingSkeleton />}>
      {renderActiveView()}
    </React.Suspense>
  );
};

export default Router;
