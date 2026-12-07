import React from 'react';
import { Property } from '../../types';
import { normalizeMatchString, resolveBuildingStockpile } from '../../utils/stockpileMatching';

interface PropertyStorageCardProps {
  property: Property;
  resolution: ReturnType<typeof resolveBuildingStockpile>;
  onOpenStockpileInventory?: (stockpileId: number | string) => void;
  onOpenMcKayMenu: () => void;
}

export const PropertyStorageCard: React.FC<PropertyStorageCardProps> = ({
  property,
  resolution,
  onOpenStockpileInventory,
  onOpenMcKayMenu,
}) => {
  return (
    <>
      {/* Storage Location Inventory Whole-Box Navigation Card, McKay Storage Depot, or Informational Box */}
      {(() => {
        const normPropName = normalizeMatchString(property.name);
        const isCentral = normPropName.includes('511 days');
        const isSpecialRole = property.role === 'storage' || property.role === 'mechanical' || property.role === 'office';

        if (resolution.isMcKay && resolution.mckayStockpiles.length > 0) {
          return (
            <div
              data-testid="property-detail-mckay-storage-card"
              onClick={() => onOpenMcKayMenu()}
              className="p-4 rounded-2xl bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/25 text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition-all group shadow-xs min-h-[44px]"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenMcKayMenu();
                }
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center shrink-0 text-amber-700 dark:text-amber-300">
                  <span aria-hidden="true" className="material-symbols-outlined text-2xl group-hover:scale-105 transition-transform">
                    warehouse
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-sm flex items-center gap-1.5 flex-wrap">
                    <span>McKay Storage Depot</span>
                    <span className="px-2 py-0.2 rounded-md bg-amber-500 text-brand-black text-xs font-black uppercase tracking-wider">
                      {resolution.mckayStockpiles.length} {resolution.mckayStockpiles.length === 1 ? 'Location' : 'Locations'}
                    </span>
                  </div>
                  <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5 truncate">
                    Warehouse & Sea Containers · Tap to view storage facilities
                  </p>
                </div>
              </div>
              <span aria-hidden="true" className="material-symbols-outlined text-amber-600 text-2xl shrink-0 group-hover:translate-x-0.5 transition-transform">
                chevron_right
              </span>
            </div>
          );
        }

        const matchedStockpile = resolution.matchedStockpile;
        const targetStockpileId = resolution.targetStockpileId;

        if (targetStockpileId && onOpenStockpileInventory) {
          const cardBg = isSpecialRole
            ? 'bg-amber-500/10 hover:bg-amber-500/15 border-amber-500/25 text-amber-900 dark:text-amber-200'
            : 'bg-primary/10 hover:bg-primary/15 border-primary/25 text-primary dark:text-primary-light';
          const iconBg = isSpecialRole
            ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
            : 'bg-primary/20 text-primary dark:text-primary-light';
          const badgeBg = isSpecialRole
            ? 'bg-amber-500 text-brand-black'
            : 'bg-primary text-white';
          const chevronColor = isSpecialRole ? 'text-amber-600' : 'text-primary';
          const subTextColor = isSpecialRole
            ? 'text-amber-800 dark:text-amber-300'
            : 'text-gray-600 dark:text-gray-300';

          return (
            <div
              data-testid="property-detail-storage-inventory-card"
              onClick={() => onOpenStockpileInventory(targetStockpileId)}
              className={`p-4 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition-all group shadow-xs min-h-[44px] ${cardBg}`}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenStockpileInventory(targetStockpileId);
                }
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
                  <span aria-hidden="true" className="material-symbols-outlined text-2xl group-hover:scale-105 transition-transform">
                    inventory_2
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-sm flex items-center gap-1.5 flex-wrap">
                    <span>{isCentral ? 'Central Storage Depot Stock' : 'Location Stock & Inventory'}</span>
                    <span className={`px-2 py-0.2 rounded-md text-xs font-black uppercase tracking-wider ${badgeBg}`}>
                      Stock Menu
                    </span>
                  </div>
                  <p className={`text-xs mt-0.5 truncate ${subTextColor}`}>
                    {matchedStockpile ? `${matchedStockpile.name} · Tap to see parts & equipment on hand` : 'Tap to see inventory stored here'}
                  </p>
                </div>
              </div>
              <span aria-hidden="true" className={`material-symbols-outlined text-2xl shrink-0 group-hover:translate-x-0.5 transition-transform ${chevronColor}`}>
                chevron_right
              </span>
            </div>
          );
        }

        // Informational-only box ONLY when role is storage or mechanical AND no stockpile matches
        if (property.role === 'storage' || property.role === 'mechanical') {
          return (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-900 dark:text-amber-200 text-xs flex items-center gap-3 min-h-[44px]">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center shrink-0 text-amber-700 dark:text-amber-300">
                <span aria-hidden="true" className="material-symbols-outlined text-2xl">
                  {property.role === 'mechanical' ? 'settings_suggest' : 'inventory_2'}
                </span>
              </div>
              <div>
                {isCentral ? (
                  <><strong>Central Storage Building:</strong> 511 Days Rd basement houses primary replacement inventory for BD complex.</>
                ) : property.role === 'mechanical' ? (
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
    </>
  );
};
