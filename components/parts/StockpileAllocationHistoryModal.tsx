import React from 'react';
import type { StockpilePartItem } from '../../types/domain';

interface StockpileAllocationHistoryModalProps {
  allocation: StockpilePartItem | null;
  auditHistory: any[];
  onClose: () => void;
}

export const StockpileAllocationHistoryModal: React.FC<StockpileAllocationHistoryModalProps> = ({
  allocation,
  auditHistory,
  onClose,
}) => {
  return (
    <>
      {/* Allocation Count Audit History Modal */}
      {allocation && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-card-dark rounded-2xl shadow-xl border border-gray-200 dark:border-gray-800 p-5 space-y-4 max-h-[85vh] flex flex-col animate-scaleUp">
            <div className="flex items-center justify-between shrink-0">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-brand-black dark:text-white truncate">
                  Count Audit History
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                  {allocation.part_name}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-gray-100 dark:hover:bg-neutral-800 text-gray-500"
               aria-label="Close">
                <span aria-hidden="true" className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5">
              {(() => {
                const allocHistory = auditHistory.filter(
                  h => Number(h.entity_id) === allocation.allocation_id
                );

                if (allocHistory.length === 0) {
                  return (
                    <div className="text-center py-8 text-xs text-gray-400 border border-dashed border-gray-200 dark:border-gray-800 rounded-xl">
                      No count audit records logged for this allocation yet.
                    </div>
                  );
                }

                return allocHistory.map(entry => (
                  <div
                    key={`hist-${entry.id}`}
                    className="p-3 rounded-xl bg-gray-50 dark:bg-neutral-800/50 border border-gray-200/70 dark:border-gray-800 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                      <span>{entry.created_at}</span>
                      <span className="font-semibold">{entry.changed_by_name || 'Tech'}</span>
                    </div>
                    <div className="font-bold text-brand-black dark:text-white">
                      <span>Quantity: </span>
                      <span className="text-gray-400 font-normal">{entry.old_value ?? '0'}</span>
                      <span className="mx-1.5">→</span>
                      <span className="text-indigo-600 dark:text-indigo-400 font-black">{entry.new_value}</span>
                    </div>
                    {entry.reason && (
                      <div className="text-xs text-gray-600 dark:text-gray-300 pt-0.5 border-t border-gray-200/40 dark:border-gray-800/40">
                        {entry.reason}
                      </div>
                    )}
                  </div>
                ));
              })()}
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
