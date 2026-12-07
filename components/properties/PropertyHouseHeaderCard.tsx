import React from 'react';
import { Property } from '../../types';
import { resolveBuildingStockpile } from '../../utils/stockpileMatching';

interface PropertyHouseHeaderCardProps {
  property: Property;
  isEditMode: boolean;
  isPrincessTrio: boolean;
  resolution: ReturnType<typeof resolveBuildingStockpile>;
  onOpenStockpileInventory?: (stockpileId: number | string) => void;
  onEditImage: () => void;
  onOpenMoveSheet: () => void;
  onOpenMcKayMenu: () => void;
}

export const PropertyHouseHeaderCard: React.FC<PropertyHouseHeaderCardProps> = ({
  property,
  isEditMode,
  isPrincessTrio,
  resolution,
  onOpenStockpileInventory,
  onEditImage,
  onOpenMoveSheet,
  onOpenMcKayMenu,
}) => {
  return (
    <>
      {/* House Header Card */}
      <div className="bg-white dark:bg-card-dark rounded-2xl p-4 flex items-center gap-4 shadow-sm border border-gray-100 dark:border-gray-800 relative group">
        <div
          className="w-16 h-16 rounded-xl bg-gray-100 dark:bg-gray-700 flex items-center justify-center shrink-0 overflow-hidden relative cursor-pointer"
          onClick={() => isEditMode && onEditImage()}
        >
          {property.imageUrl ? (
            <img src={property.imageUrl} alt={property.name} className="w-full h-full object-cover" />
          ) : (
            <span aria-hidden="true" className="material-symbols-outlined text-4xl text-gray-400">home</span>
          )}
          {isEditMode && (
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white">
              <span aria-hidden="true" className="material-symbols-outlined text-sm">edit</span>
            </div>
          )}
        </div>
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-bold text-brand-black dark:text-white">{property.name}</h2>
              {isPrincessTrio && (
                <button
                  type="button"
                  onClick={() => onOpenMoveSheet()}
                  className="min-h-[30px] px-2 py-0.5 rounded-lg bg-gray-100 dark:bg-neutral-800 hover:bg-gray-200 dark:hover:bg-neutral-700 text-primary hover:text-primary-hover text-xs font-bold flex items-center gap-1 transition-colors border border-gray-200/80 dark:border-gray-700 active:scale-95 shadow-2xs"
                  title="Why here? (Location reference)"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[14px]">help</span>
                  <span>Why here?</span>
                </button>
              )}
            </div>
            {isEditMode && (
              <button
                onClick={() => onEditImage()}
                className="text-primary hover:text-primary/80 transition-colors"
               aria-label="Edit">
                <span aria-hidden="true" className="material-symbols-outlined text-[18px]">edit</span>
              </button>
            )}
          </div>
          <p className="text-sm text-text-sub-light dark:text-text-sub-dark">{property.address}</p>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <span className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300 text-xs font-bold uppercase">Residential</span>
            <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-300 text-xs font-bold uppercase">{property.applianceCount} Units</span>
            {property.role && property.role !== 'standard' && (() => {
              const badgeLabel = property.role === 'storage'
                ? (property.id === 'prop-days-511' || property.id === '15' || property.name?.includes('511 Days') ? 'Storage Node (Central)' : 'Storage Node')
                : property.role === 'mechanical'
                ? 'Mechanical Hub'
                : property.role === 'office'
                ? 'Office'
                : property.role;

              const canOpenStorage = (resolution.isMcKay && resolution.mckayStockpiles.length > 0) || Boolean(resolution.targetStockpileId && onOpenStockpileInventory);

              if (canOpenStorage) {
                return (
                  <button
                    type="button"
                    data-testid="property-detail-storage-button"
                    onClick={() => {
                      if (resolution.isMcKay) {
                        onOpenMcKayMenu();
                      } else if (resolution.targetStockpileId && onOpenStockpileInventory) {
                        onOpenStockpileInventory(resolution.targetStockpileId);
                      }
                    }}
                    className="min-h-[44px] px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 active:scale-[0.98] text-amber-800 dark:text-amber-200 border border-amber-500/40 text-xs font-bold uppercase flex items-center gap-1.5 transition-all cursor-pointer"
                   aria-label="Icon">
                    <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-amber-700 dark:text-amber-300">
                      {resolution.isMcKay ? 'warehouse' : 'inventory_2'}
                    </span>
                    <span>{badgeLabel}</span>
                  </button>
                );
              }

              return (
                <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-xs font-bold uppercase">
                  {badgeLabel}
                </span>
              );
            })()}
            {property.responsibility === 'external' && (
              <span className="px-2 py-0.5 rounded bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-xs font-bold uppercase">
                External Super (Not Jose)
              </span>
            )}
          </div>
        </div>
      </div>
    </>
  );
};
