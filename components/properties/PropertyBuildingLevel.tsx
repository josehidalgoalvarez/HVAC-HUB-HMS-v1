import React from 'react';
import { Property, Unit, ApplianceDefaultSet, Appliance } from '../../types';
import type { Stockpile } from '../../types/domain';
import { McKayStorageMenuView } from '../parts/McKayStorageMenuView';
import {
  MOVED_BUILDING_REFERENCES,
  BuildingMoveReference,
} from '../../residential_constants';
import { normalizeMatchString, resolveBuildingStockpile } from '../../utils/stockpileMatching';
import { getUnitContextChips } from '../../utils/unitContextUtils';

interface PropertyBuildingLevelProps {
  activeBuilding: Property;
  activeBuildingUnits: Unit[];
  isTrioMergedGroup: boolean;
  showMcKayMenu: boolean;
  stockpilesList: Stockpile[];
  defaultSets: ApplianceDefaultSet[];
  onOpenStockpileInventory?: (stockpileId: number | string) => void;
  onPropertyClick: (buildingId: string) => void;
  onNavBackToComplex: () => void;
  onNavUnit: (unitId: string) => void;
  onOpenMoveSheet: (entries: BuildingMoveReference[]) => void;
  onShowMcKayMenu: () => void;
  onHideMcKayMenu: () => void;
  getPrincessOriginPrefix: (bId?: string | number | null, unitNum?: string | number) => string;
  getUnitAppliances: (unit: Unit) => Appliance[];
}

export const PropertyBuildingLevel: React.FC<PropertyBuildingLevelProps> = ({
  activeBuilding,
  activeBuildingUnits,
  isTrioMergedGroup,
  showMcKayMenu,
  stockpilesList,
  defaultSets,
  onOpenStockpileInventory,
  onPropertyClick,
  onNavBackToComplex,
  onNavUnit,
  onOpenMoveSheet,
  onShowMcKayMenu,
  onHideMcKayMenu,
  getPrincessOriginPrefix,
  getUnitAppliances,
}) => {
const bNumericId = activeBuilding ? String(activeBuilding.id).replace(/\D/g, '') : '';
const mckayStockpiles = stockpilesList.filter(sp => {
  const spBuildingNumeric = sp.building_id ? String(sp.building_id).replace(/\D/g, '') : '';
  const spBuildingIdStr = sp.buildingId ? String(sp.buildingId).replace(/\D/g, '') : '';
  if (spBuildingNumeric === '89' || (bNumericId && spBuildingNumeric === bNumericId)) return true;
  if (spBuildingIdStr === '89' || (bNumericId && spBuildingIdStr === bNumericId)) return true;
  if (normalizeMatchString(sp.name).includes('mckay')) return true;
  if (normalizeMatchString(sp.location).includes('mckay')) return true;
  return false;
});

  return (
    <>
      {showMcKayMenu ? (
    <McKayStorageMenuView
      stockpiles={mckayStockpiles}
      onSelectStockpile={(spId) => {
        onOpenStockpileInventory?.(spId);
      }}
      onBack={onHideMcKayMenu}
    />
      ) : (
    <div className="space-y-6">
      {/* Reorganized Building Header */}
      <div className="pb-3 border-b border-gray-100 dark:border-gray-800 space-y-2.5">
        {/* Top Row: "Why here?" moved to the very top */}
        {(isTrioMergedGroup || String(activeBuilding.id) === 'prop-princess-630' || String(activeBuilding.id) === '62' || activeBuilding.name?.includes('630 Princess')) && (
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => {
                const targetRefs = (String(activeBuilding.id) === 'prop-princess-630' || String(activeBuilding.id) === '62' || activeBuilding.name?.includes('630 Princess'))
                  ? MOVED_BUILDING_REFERENCES.filter(r => r.id === '630-princess-ungrouped')
                  : MOVED_BUILDING_REFERENCES.filter(r => r.targetId === 'prop-princess-565');
                onOpenMoveSheet(targetRefs);
              }}
              className="min-h-[44px] text-xs font-semibold px-3 py-2 rounded-xl bg-gray-100 dark:bg-neutral-800 text-primary hover:text-primary-hover hover:bg-gray-200 dark:hover:bg-neutral-700 transition-colors flex items-center gap-1.5 border border-gray-200/80 dark:border-gray-700 shadow-2xs"
              title="Why here? (Location reference)"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[16px]">help</span>
              <span>Why here?</span>
            </button>
          </div>
        )}

        {/* Main Title Row with Back Navigation and Tappable Title Opening Building Profile */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavBackToComplex()}
            className="p-2 rounded-xl border border-gray-200 dark:border-gray-800 hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors shrink-0"
            title="Back to Complex"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[18px]">arrow_back</span>
          </button>
          <button
            type="button"
            onClick={() => onPropertyClick(String(activeBuilding.id))}
            className="flex-1 flex items-center justify-between text-left group p-1 -m-1 rounded-xl hover:bg-gray-50 dark:hover:bg-neutral-800/50 transition-colors"
            title="View Building Profile & Details"
          >
            <div className="min-w-0 pr-2">
              <h2 className="text-base font-bold text-brand-black dark:text-white truncate">
                {activeBuilding.name}
              </h2>
              <p className="text-xs text-text-sub-light dark:text-text-sub-dark truncate">{activeBuilding.address}</p>
            </div>
            <span aria-hidden="true" className="material-symbols-outlined text-gray-400 group-hover:text-primary transition-colors text-xl shrink-0">
              chevron_right
            </span>
          </button>
        </div>
      </div>

      {/* Building Failed Visits Callout */}
      {activeBuilding.failedVisitsCount !== undefined && activeBuilding.failedVisitsCount > 0 && (
        <div
          data-testid="building-failed-visits-banner"
          className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between shadow-2xs"
        >
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="material-symbols-outlined text-amber-600 text-lg">door_front</span>
            <span>
              <strong>Building Access History:</strong> Failed entry attempts recorded on units in this building.
            </span>
          </div>
          <span className="px-2.5 py-1 rounded-xl bg-amber-200 text-amber-900 dark:bg-amber-900 dark:text-amber-100 font-extrabold font-mono text-xs">
            {activeBuilding.failedVisitsCount} Failed Visit{activeBuilding.failedVisitsCount > 1 ? 's' : ''}
          </span>
        </div>
      )}

      {/* Storage Location Inventory Whole-Box Navigation Card, McKay Storage Depot, or Informational Box */}
      {(() => {
        const normBName = normalizeMatchString(activeBuilding.name);
        const isCentral = normBName.includes('511 days');
        const isSpecialRole = activeBuilding.role === 'storage' || activeBuilding.role === 'mechanical' || activeBuilding.role === 'office';
        const bRes = resolveBuildingStockpile(activeBuilding, stockpilesList);

        if (bRes.isMcKay && bRes.mckayStockpiles.length > 0) {
          return (
            <div
              data-testid="mckay-storage-menu-card"
              onClick={() => onShowMcKayMenu()}
              className="p-3.5 rounded-2xl bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/25 text-amber-900 dark:text-amber-200 text-xs flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.99] transition-all group shadow-2xs min-h-[44px]"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onShowMcKayMenu();
                }
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span aria-hidden="true" className="material-symbols-outlined text-amber-600 text-2xl shrink-0 group-hover:scale-105 transition-transform">
                  warehouse
                </span>
                <div className="min-w-0">
                  <div className="font-bold flex items-center gap-1.5 flex-wrap">
                    <span>McKay Storage Depot</span>
                    <span className="px-2 py-0.2 rounded-md bg-amber-500 text-brand-black text-xs font-black uppercase tracking-wider">
                      {bRes.mckayStockpiles.length} {bRes.mckayStockpiles.length === 1 ? 'Location' : 'Locations'}
                    </span>
                  </div>
                  <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5 truncate">
                    Warehouse & Sea Containers · Tap to view storage facilities
                  </p>
                </div>
              </div>
              <span aria-hidden="true" className="material-symbols-outlined text-amber-600 text-xl shrink-0 group-hover:translate-x-0.5 transition-transform">
                chevron_right
              </span>
            </div>
          );
        }
        
        const matchedStockpile = bRes.matchedStockpile;
        const targetStockpileId = bRes.targetStockpileId;

        if (targetStockpileId && onOpenStockpileInventory) {
          const cardBg = isSpecialRole
            ? 'bg-amber-500/10 hover:bg-amber-500/15 border-amber-500/25 text-amber-900 dark:text-amber-200'
            : 'bg-primary/10 hover:bg-primary/15 border-primary/25 text-primary dark:text-primary-light';
          const iconBg = isSpecialRole ? 'text-amber-600' : 'text-primary';
          const badgeBg = isSpecialRole
            ? 'bg-amber-500 text-brand-black'
            : 'bg-primary text-white';
          const chevronColor = isSpecialRole ? 'text-amber-600' : 'text-primary';
          const subTextColor = isSpecialRole
            ? 'text-amber-800 dark:text-amber-300'
            : 'text-gray-600 dark:text-gray-300';

          return (
            <div
              data-testid="storage-node-inventory-card"
              onClick={() => onOpenStockpileInventory(targetStockpileId)}
              className={`p-3.5 rounded-2xl border text-xs flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.99] transition-all group shadow-2xs min-h-[44px] ${cardBg}`}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenStockpileInventory(targetStockpileId);
                }
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span aria-hidden="true" className={`material-symbols-outlined text-2xl shrink-0 group-hover:scale-105 transition-transform ${iconBg}`}>
                  inventory_2
                </span>
                <div className="min-w-0">
                  <div className="font-bold flex items-center gap-1.5 flex-wrap">
                    <span>{isCentral ? 'Central Storage Depot' : 'Storage Node Inventory'}</span>
                    <span className={`px-2 py-0.2 rounded-md text-xs font-black uppercase tracking-wider ${badgeBg}`}>
                      View Stock
                    </span>
                  </div>
                  <p className={`text-xs mt-0.5 truncate ${subTextColor}`}>
                    {matchedStockpile ? `${matchedStockpile.name} · Tap to see parts & stock on hand` : 'Tap to see inventory stored here'}
                  </p>
                </div>
              </div>
              <span aria-hidden="true" className={`material-symbols-outlined text-xl shrink-0 group-hover:translate-x-0.5 transition-transform ${chevronColor}`}>
                chevron_right
              </span>
            </div>
          );
        }

        // Informational-only box ONLY when role is storage or mechanical AND no stockpile matches
        if (activeBuilding.role === 'storage' || activeBuilding.role === 'mechanical') {
          return (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-900 dark:text-amber-200 text-xs flex items-center gap-2.5 min-h-[44px]">
              <span aria-hidden="true" className="material-symbols-outlined text-amber-600 text-xl">
                {activeBuilding.role === 'mechanical' ? 'settings_suggest' : 'inventory_2'}
              </span>
              <div>
                {isCentral ? (
                  <><strong>Central Storage Building:</strong> 511 Days Rd basement houses primary replacement inventory for BD complex.</>
                ) : activeBuilding.role === 'mechanical' ? (
                  <><strong>Mechanical Hub:</strong> Houses central mechanical equipment, boilers, and shared plant infrastructure.</>
                ) : (
                  <><strong>Storage Node:</strong> Key storage depot for parts, spare equipment, and replacement inventory.</>
                )}
              </div>
            </div>
          );
        }

        return null;
      })()}

      {/* External Responsibility Callout */}
      {activeBuilding.responsibility === 'external' && (
        <div className="p-3.5 rounded-2xl bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 text-xs flex items-center gap-2.5">
          <span aria-hidden="true" className="material-symbols-outlined text-gray-500 text-xl">engineering</span>
          <div>
            <strong>External Superintendent:</strong> Routine maintenance is handled by an external superintendent (not Jose).
          </div>
        </div>
      )}

      {/* Address Aliases Callout */}
      {activeBuilding.addressAliases && activeBuilding.addressAliases.length > 0 && (
        <div className="p-3 rounded-2xl bg-blue-500/5 border border-blue-500/15 text-blue-900 dark:text-blue-200 text-xs flex items-center gap-2">
          <span aria-hidden="true" className="material-symbols-outlined text-blue-600 text-lg">alternate_email</span>
          <div>
            <span className="font-semibold">Known Address Aliases: </span>
            <span className="text-text-sub-light dark:text-text-sub-dark">
              {activeBuilding.addressAliases.join(', ')}
            </span>
          </div>
        </div>
      )}

      {/* Building Spaces Callout (103 Amherst UTILITY room) */}
      {activeBuilding.id === 'prop-amherst-103' && (
        <div className="p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-900 dark:text-blue-200 text-xs flex items-center gap-2.5">
          <span aria-hidden="true" className="material-symbols-outlined text-blue-600 text-xl">room_preferences</span>
          <div>
            <strong>Building Space:</strong> UTILITY space (utility room — building space, not a rentable unit).
          </div>
        </div>
      )}


      {/* Whole-Box Unit Cards */}
      <div className="space-y-6">
        {isTrioMergedGroup ? (
          // Sectioned display for merged 565 Princess St Trio
          (() => {
            const isComm = (u: Unit) => {
              const b = String(u.buildingId);
              return (b === 'prop-princess-563' || b === '59') && String(u.unitNumber) === '1';
            };

            const aptUnits = activeBuildingUnits.filter(u => !isComm(u));
            const commUnits = activeBuildingUnits.filter(u => isComm(u));

            const renderUnitCard = (unit: Unit, isCommercialSub = false) => {
              const unitApps = getUnitAppliances(unit);
              const overrideCount = Object.keys(unit.applianceOverrides || {}).length;
              const isExternal = unit.ownership === 'external';
              const wdState = unit.washerDryerState;
              const originPrefix = getPrincessOriginPrefix(unit.buildingId, unit.unitNumber);
              const unitLabel = `${originPrefix}${unit.unitNumber}`;

              return (
                <div
                  key={unit.id}
                  onClick={() => onNavUnit(unit.id)}
                  className={`group rounded-2xl p-4 shadow-sm hover:shadow-md transition-all cursor-pointer ${
                    isExternal
                      ? 'opacity-65 bg-gray-50/80 dark:bg-card-dark/40 border border-dashed border-gray-300 dark:border-gray-700'
                      : isCommercialSub
                      ? 'bg-amber-500/5 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-700/60 hover:border-amber-500'
                      : 'bg-white dark:bg-card-dark border border-gray-100 dark:border-gray-800 hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
                    <span className="text-base font-bold text-brand-black dark:text-white group-hover:text-primary transition-colors flex items-center gap-2">
                      <span>Unit {unitLabel}</span>
                      {isCommercialSub && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-900 dark:text-amber-200 border border-amber-500/40 uppercase tracking-wider">
                          Commercial Unit
                        </span>
                      )}
                      {isExternal && (
                        <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300">
                          External
                        </span>
                      )}
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {Boolean(unit.has_repeat_access_problem || unit.repeat_access_problem || ((unit.failedVisitsCount ?? 0) >= 2) || ((unit.failed_visits_count ?? 0) >= 2)) && (
                        <span data-testid="unit-repeat-access-problem-flag" className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-bold rounded-full bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/80 dark:text-amber-200 dark:border-amber-700">
                          <span aria-hidden="true" className="material-symbols-outlined text-xs leading-none text-amber-600 dark:text-amber-400">warning</span>
                          Repeat access problem
                        </span>
                      )}
                      {wdState && (
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${
                          wdState === 'building_installed'
                            ? 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20'
                            : wdState === 'tenant_owned'
                            ? 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20'
                            : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700'
                        }`}>
                          {wdState === 'building_installed' ? 'W/D: Installed' : wdState === 'tenant_owned' ? 'W/D: Tenant' : 'W/D: None'}
                        </span>
                      )}
                      {overrideCount > 0 ? (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                          {overrideCount} Override{overrideCount > 1 ? 's' : ''}
                        </span>
                      ) : (
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                          Default Set
                        </span>
                      )}
                    </div>
                  </div>

                  {(() => {
                    const unitDs = defaultSets.find(s => s.id === unit.defaultSetId);
                    const bedCount = unit.bedrooms ?? unitDs?.bedrooms ?? 2;
                    const bathCount = unit.washrooms ?? unit.bathrooms ?? unitDs?.bathrooms ?? 1;
                    const storeyCount = unit.storeys ?? unit.stories ?? unitDs?.stories;
                    return (
                      <>
                        <p className="text-xs text-text-sub-light dark:text-text-sub-dark mb-2">
                          {isCommercialSub ? 'COMMERCIAL STOREFRONT' : (unit.unitType?.toUpperCase() || 'APARTMENT')} · {bedCount} Bed · {bathCount} Bath{storeyCount ? ` · ${storeyCount} Storey${storeyCount > 1 ? 's' : ''}` : ''}
                        </p>
                        {(() => {
                          const ctxChips = getUnitContextChips(unit);
                          if (ctxChips.length === 0) return null;
                          return (
                            <div className="flex items-center gap-1.5 flex-wrap mb-2.5">
                              {ctxChips.map(c => (
                                <span key={c.key} className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-bold rounded-md ${c.className}`}>
                                  <span aria-hidden="true" className="material-symbols-outlined text-[12px] leading-none">{c.icon}</span>
                                  {c.label}
                                </span>
                              ))}
                            </div>
                          );
                        })()}
                      </>
                    );
                  })()}

                  <div className="pt-2 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs text-text-sub-light dark:text-text-sub-dark">
                    <span>{unitApps.length} Appliances</span>
                    <span aria-hidden="true" className="material-symbols-outlined text-gray-400 group-hover:text-primary group-hover:translate-x-0.5 transition-all text-xl">
                      chevron_right
                    </span>
                  </div>
                </div>
              );
            };

            return (
              <div className="space-y-6">
                {/* Apartments Section (565 + 567 + 563 upper units) */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between pb-1 border-b border-gray-100 dark:border-gray-800">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-text-sub-light dark:text-text-sub-dark flex items-center gap-1.5">
                      <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">apartment</span>
                      <span>Apartment Building Units ({aptUnits.length})</span>
                    </h3>
                    <span className="text-xs text-gray-400">565 + 567 + 563 Apartments</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {aptUnits.map(unit => renderUnitCard(unit, false))}
                  </div>
                </div>

                {/* Commercial Section (563 Unit 1) */}
                {commUnits.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between pb-1 border-b border-amber-200 dark:border-amber-800/60">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                        <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-amber-600">storefront</span>
                        <span>Separate Commercial Unit ({commUnits.length})</span>
                      </h3>
                      <span className="text-xs text-amber-700/80 dark:text-amber-300/80">563 Commercial Unit</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {commUnits.map(unit => renderUnitCard(unit, true))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()
        ) : (
          // Standard building unit list
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-text-sub-light dark:text-text-sub-dark">
                Units ({activeBuildingUnits.length})
              </h3>
            </div>

            {activeBuildingUnits.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {activeBuildingUnits.map(unit => {
                  const unitApps = getUnitAppliances(unit);
                  const overrideCount = Object.keys(unit.applianceOverrides || {}).length;

                  const isExternal = unit.ownership === 'external';
                  const wdState = unit.washerDryerState;

                  return (
                    <div
                      key={unit.id}
                      onClick={() => onNavUnit(unit.id)}
                      className={`group rounded-2xl p-4 shadow-sm hover:shadow-md transition-all cursor-pointer ${
                        isExternal
                          ? 'opacity-65 bg-gray-50/80 dark:bg-card-dark/40 border border-dashed border-gray-300 dark:border-gray-700'
                          : 'bg-white dark:bg-card-dark border border-gray-100 dark:border-gray-800 hover:border-primary/40'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
                        <span className="text-base font-bold text-brand-black dark:text-white group-hover:text-primary transition-colors flex items-center gap-2">
                          Unit {unit.unitNumber}
                          {isExternal && (
                            <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300">
                              External
                            </span>
                          )}
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {Boolean(unit.has_repeat_access_problem || unit.repeat_access_problem || ((unit.failedVisitsCount ?? 0) >= 2) || ((unit.failed_visits_count ?? 0) >= 2)) && (
                            <span data-testid="unit-repeat-access-problem-flag" className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-bold rounded-full bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/80 dark:text-amber-200 dark:border-amber-700">
                              <span aria-hidden="true" className="material-symbols-outlined text-xs leading-none text-amber-600 dark:text-amber-400">warning</span>
                              Repeat access problem
                            </span>
                          )}
                          {wdState && (
                            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${
                              wdState === 'building_installed'
                                ? 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20'
                                : wdState === 'tenant_owned'
                                ? 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20'
                                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700'
                            }`}>
                              {wdState === 'building_installed' ? 'W/D: Installed' : wdState === 'tenant_owned' ? 'W/D: Tenant' : 'W/D: None'}
                            </span>
                          )}
                          {overrideCount > 0 ? (
                            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                              {overrideCount} Override{overrideCount > 1 ? 's' : ''}
                            </span>
                          ) : (
                            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                              Default Set
                            </span>
                          )}
                        </div>
                      </div>

                      {(() => {
                        const unitDs = defaultSets.find(s => s.id === unit.defaultSetId);
                        const bedCount = unit.bedrooms ?? unitDs?.bedrooms ?? 2;
                        const bathCount = unit.washrooms ?? unit.bathrooms ?? unitDs?.bathrooms ?? 1;
                        const storeyCount = unit.storeys ?? unit.stories ?? unitDs?.stories;
                        return (
                          <>
                            <p className="text-xs text-text-sub-light dark:text-text-sub-dark mb-2">
                              {unit.unitType?.toUpperCase() || 'APARTMENT'} · {bedCount} Bed · {bathCount} Bath{storeyCount ? ` · ${storeyCount} Storey${storeyCount > 1 ? 's' : ''}` : ''}
                            </p>
                            {(() => {
                              const ctxChips = getUnitContextChips(unit);
                              if (ctxChips.length === 0) return null;
                              return (
                                <div className="flex items-center gap-1.5 flex-wrap mb-2.5">
                                  {ctxChips.map(c => (
                                    <span key={c.key} className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-bold rounded-md ${c.className}`}>
                                      <span aria-hidden="true" className="material-symbols-outlined text-[12px] leading-none">{c.icon}</span>
                                      {c.label}
                                    </span>
                                  ))}
                                </div>
                              );
                            })()}
                          </>
                        );
                      })()}

                      <div className="pt-2 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs text-text-sub-light dark:text-text-sub-dark">
                        <span>{unitApps.length} Appliances</span>
                        <span aria-hidden="true" className="material-symbols-outlined text-gray-400 group-hover:text-primary group-hover:translate-x-0.5 transition-all text-xl">
                          chevron_right
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-12 text-center rounded-2xl border border-dashed border-gray-200 dark:border-gray-800 bg-white/50 dark:bg-card-dark/50">
                <span aria-hidden="true" className="material-symbols-outlined text-3xl text-gray-400 mb-1">door_front</span>
                <p className="text-sm font-bold text-brand-black dark:text-white">No units configured for this building yet.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
      )}
    </>
  );
};
