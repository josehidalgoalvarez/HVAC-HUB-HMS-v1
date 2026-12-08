import React from 'react';
import { EquipmentMovementSection } from './EquipmentMovementSection';
import type { EquipmentItem } from '../../types/domain';

interface StockpileEquipmentDetailModalProps {
  equipment: EquipmentItem | null;
  stockpileName: string | undefined;
  auditEvents: any[];
  onClose: () => void;
}

export const StockpileEquipmentDetailModal: React.FC<StockpileEquipmentDetailModalProps> = ({
  equipment,
  stockpileName,
  auditEvents,
  onClose,
}) => {
  return (
    <>
      {/* Read-Only Equipment Detail & Movement History Modal (v1) */}
      {equipment && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          data-testid="equipment-movement-modal"
        >
          <div className="w-full max-w-lg bg-white dark:bg-card-dark rounded-2xl shadow-xl border border-gray-200 dark:border-gray-800 p-5 space-y-4 max-h-[85vh] flex flex-col animate-scaleUp">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-gray-100 dark:border-gray-800 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="material-symbols-outlined text-primary text-xl">build</span>
                  <h3 className="text-base font-bold text-brand-black dark:text-white truncate">
                    {equipment.name}
                  </h3>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
                  Equipment Detail &amp; Movement History
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-gray-100 dark:hover:bg-neutral-800 text-gray-500 shrink-0"
                aria-label="Close equipment movement history"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto pr-1">
              <EquipmentMovementSection
                equipment={equipment}
                currentLocationName={stockpileName}
                auditEvents={auditEvents}
              />
            </div>

            <div className="pt-2 border-t border-gray-200 dark:border-gray-800 flex justify-end shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-neutral-800 text-xs font-bold text-gray-700 dark:text-gray-300"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
