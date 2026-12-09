
import React from 'react';
import { ViewType } from '../../types';
import BottomNav from './BottomNav';
import OfflineStatusBadge from '../common/OfflineStatusBadge';
import PWAInstallBanner from '../common/PWAInstallBanner';
import { UpdateBanner } from '../common/UpdateBanner';

interface LayoutWrapperProps {
  activeView: ViewType;
  onNavigate: (view: ViewType) => void;
  isManagement?: boolean;
  children: React.ReactNode;
}

const LayoutWrapper: React.FC<LayoutWrapperProps> = ({ activeView, onNavigate, isManagement = false, children }) => {
  
  // Views where BottomNav should be hidden
  const hiddenViews = [
    ViewType.ADD_PROPERTY,
    ViewType.EDIT_PROPERTY,
    ViewType.ADD_APPLIANCE
  ];

  const showBottomNav = !hiddenViews.includes(activeView);

  // Logic to determine which tab is active based on current view context
  // This maps sub-views back to their parent tab for the navigation bar state
  const getActiveNavTab = () => {
    switch (activeView) {
      case ViewType.PROPERTY_LANDING:
      case ViewType.PROPERTY_DETAIL:
      case ViewType.APPLIANCE_DETAIL:
        return ViewType.PROPERTIES;
      default:
        return activeView;
    }
  };

  return (
    <div className="pt-safe min-h-screen">
      <OfflineStatusBadge />
      <PWAInstallBanner />
      <UpdateBanner />
      <div className={showBottomNav ? 'pb-tab-bar' : ''}>
        {children}
      </div>
      {showBottomNav && (
        <BottomNav 
          activeView={getActiveNavTab()} 
          onNavigate={onNavigate}
          isManagement={isManagement}
        />
      )}
    </div>
  );
};

export default LayoutWrapper;
