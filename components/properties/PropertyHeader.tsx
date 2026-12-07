import React from 'react';
import { Property, Unit } from '../../types';
import type { Complex } from '../../types/domain';
import { SyncStatusIndicator } from '../common/SyncStatusIndicator';
import type { ViewNavLevel } from './PropertyListView';

interface PropertyHeaderProps {
  navLevel: ViewNavLevel;
  activeComplex: Complex | { id: string; name: string; slug: string; notes: string } | null;
  activeBuilding: Property | null;
  activeUnit: Unit | null;
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onNavRoot: () => void;
  onNavComplex: (complexId: string) => void;
  onNavBuilding: (buildingId: string) => void;
  isPrincessTrioBuildingId: (bId?: string | number | null) => boolean;
  getPrincessOriginPrefix: (bId?: string | number | null, unitNum?: string | number) => string;
}

export const PropertyHeader: React.FC<PropertyHeaderProps> = ({
  navLevel,
  activeComplex,
  activeBuilding,
  activeUnit,
  searchQuery,
  onSearchQueryChange,
  searchInputRef,
  onNavRoot,
  onNavComplex,
  onNavBuilding,
  isPrincessTrioBuildingId,
  getPrincessOriginPrefix,
}) => {
  return (
    <>
    {/* 1. TOP HEADER & BREADCRUMBS */}
    <div className="sticky top-0 z-30 bg-white/95 dark:bg-card-dark/95 backdrop-blur-md border-b border-gray-100 dark:border-gray-800 px-4 py-3 shadow-xs">
      {/* Breadcrumb Bar + Sync Indicator */}
      <div className="flex items-center justify-between gap-2">
        <nav className="flex items-center gap-1.5 text-xs overflow-x-auto whitespace-nowrap py-1 flex-1 min-w-0">
          <button
            onClick={onNavRoot}
            className={`font-semibold px-2.5 py-1 rounded-lg transition-colors ${
              navLevel === 'root'
                ? 'bg-primary/10 text-primary dark:bg-primary/20 font-bold'
                : 'text-text-sub-light dark:text-text-sub-dark hover:bg-gray-100 dark:hover:bg-neutral-800'
            }`}
          >
            All Complexes
          </button>

          {activeComplex && navLevel !== 'root' && (
            <>
              <span className="text-gray-300 dark:text-gray-600">/</span>
              <button
                onClick={() => onNavComplex(activeComplex.id)}
                className={`font-semibold px-2.5 py-1 rounded-lg transition-colors ${
                  navLevel === 'complex'
                    ? 'bg-primary/10 text-primary dark:bg-primary/20 font-bold'
                    : 'text-text-sub-light dark:text-text-sub-dark hover:bg-gray-100 dark:hover:bg-neutral-800'
                }`}
              >
                {activeComplex.name}
              </button>
            </>
          )}

          {activeBuilding && (navLevel === 'building' || navLevel === 'unit') && (
            <>
              <span className="text-gray-300 dark:text-gray-600">/</span>
              <button
                onClick={() => onNavBuilding(activeBuilding.id)}
                className={`font-semibold px-2.5 py-1 rounded-lg transition-colors ${
                  navLevel === 'building'
                    ? 'bg-primary/10 text-primary dark:bg-primary/20 font-bold'
                    : 'text-text-sub-light dark:text-text-sub-dark hover:bg-gray-100 dark:hover:bg-neutral-800'
                }`}
              >
                {activeBuilding.name}
              </button>
            </>
          )}

          {activeUnit && navLevel === 'unit' && (
            <>
              <span className="text-gray-300 dark:text-gray-600">/</span>
              <span className="font-bold px-2.5 py-1 rounded-lg bg-primary/10 text-primary dark:bg-primary/20">
                Unit {isPrincessTrioBuildingId(activeUnit.buildingId) ? `${getPrincessOriginPrefix(activeUnit.buildingId, activeUnit.unitNumber)}${activeUnit.unitNumber}` : activeUnit.unitNumber}
              </span>
            </>
          )}

          {navLevel === 'defaults' && (
            <>
              <span className="text-gray-300 dark:text-gray-600">/</span>
              <span className="font-bold px-2.5 py-1 rounded-lg bg-primary text-white">
                Appliance Defaults
              </span>
            </>
          )}
        </nav>
        <div className="shrink-0">
          <SyncStatusIndicator />
        </div>
      </div>

      {/* Direct Global Inventory Search Bar */}
      <div className="mt-2.5 relative">
        <div className="flex items-center rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-card-dark px-3 shadow-xs focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition-all">
          <span aria-hidden="true" className="material-symbols-outlined text-gray-400 text-[20px]">
            search
          </span>
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Search units, buildings, appliances, models, parts, or storages (e.g. Midea, FFCD2418US3A, 1723, McKay)..."
            className="w-full py-2.5 px-2.5 text-sm bg-transparent outline-none text-text-main-light dark:text-white placeholder:text-gray-400"
            data-testid="inventory-search-input"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchQueryChange('')}
              className="p-1 text-gray-400 hover:text-text-main-light dark:hover:text-white"
              aria-label="Clear search"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">close</span>
            </button>
          )}
        </div>
      </div>
    </div>
    </>
  );
};
