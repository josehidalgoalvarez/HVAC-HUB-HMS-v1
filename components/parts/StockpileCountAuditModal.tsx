import React from 'react';
import type { StockpilePartItem } from '../../types/domain';

interface StockpileCountAuditModalProps {
  isOpen: boolean;
  stockpileName: string | undefined;
  items: StockpilePartItem[];
  countEntries: Record<number, { counted: string; notes: string }>;
  onCountEntriesChange: React.Dispatch<React.SetStateAction<Record<number, { counted: string; notes: string }>>>;
  isSubmitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export const StockpileCountAuditModal: React.FC<StockpileCountAuditModalProps> = ({
  isOpen,
  stockpileName,
  items,
  countEntries,
  onCountEntriesChange,
  isSubmitting,
  onSubmit,
  onClose,
}) => {
  return (
    <>
      {/* Physical Count Audit Session Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-lg bg-white dark:bg-card-dark rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 flex flex-col max-h-[90vh] animate-scaleUp">
            {/* Modal Header */}
            <div className="p-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="material-symbols-outlined text-indigo-600 dark:text-indigo-400 text-xl">fact_check</span>
                  <h3 className="text-base font-bold text-brand-black dark:text-white truncate">
                    Physical Inventory Count
                  </h3>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                  {stockpileName} • TBD placeholders prioritized first
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-gray-100 dark:hover:bg-neutral-800 text-gray-500 shrink-0"
               aria-label="Close">
                <span aria-hidden="true" className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            {/* Instruction Banner */}
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200/80 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200 shrink-0">
              <strong>Rules:</strong> Enter the quantity counted on the shelf. Empty rows remain uncounted/TBD. A count on a TBD row verifies it into available inventory.
            </div>

            {/* Scrollable Rows List */}
            <form onSubmit={onSubmit} className="flex-1 overflow-y-auto p-4 space-y-4">
              {(() => {
                // Sort TBD rows first
                const sorted = [...items].sort((a, b) => {
                  if (a.status === 'placeholder' && b.status !== 'placeholder') return -1;
                  if (a.status !== 'placeholder' && b.status === 'placeholder') return 1;
                  return a.part_name.localeCompare(b.part_name);
                });

                return sorted.map(item => {
                  const isTbd = item.status === 'placeholder';
                  const entry = countEntries[item.allocation_id] || { counted: '', notes: '' };
                  const countedStr = entry.counted.trim();
                  const hasCount = countedStr !== '';
                  const countedNum = hasCount ? Number(countedStr) : null;

                  // Variance calculation
                  let varianceDisplay: React.ReactNode = null;
                  if (!hasCount) {
                    varianceDisplay = (
                      <span className="text-gray-400 text-xs font-medium italic">
                        {isTbd ? 'Still to count (TBD)' : 'Unchanged (uncounted)'}
                      </span>
                    );
                  } else if (isTbd) {
                    varianceDisplay = (
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold text-xs bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800">
                        First count verified: {countedNum} (was TBD)
                      </span>
                    );
                  } else {
                    const diff = (countedNum || 0) - item.quantity;
                    const diffSign = diff > 0 ? `+${diff}` : `${diff}`;
                    const colorClass = diff === 0
                      ? 'text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-neutral-800'
                      : diff > 0
                      ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 font-bold'
                      : 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 font-bold';
                    varianceDisplay = (
                      <span className={`text-xs px-2 py-0.5 rounded-md ${colorClass}`}>
                        Variance: {diffSign} ({item.quantity} → {countedNum})
                      </span>
                    );
                  }

                  return (
                    <div
                      key={`count-row-${item.allocation_id}`}
                      className="p-3.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-neutral-800/40 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`px-1.5 py-0.5 rounded text-xs font-black uppercase tracking-wider ${
                                isTbd
                                  ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
                                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              }`}
                            >
                              {isTbd ? 'TBD Placeholder' : 'Recorded'}
                            </span>
                            {item.part_number && (
                              <span className="text-xs text-gray-500 font-mono">
                                #{item.part_number}
                              </span>
                            )}
                          </div>
                          <h4 className="text-xs font-bold text-brand-black dark:text-white mt-1 truncate">
                            {item.part_name}
                          </h4>
                          <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            Recorded on system: <strong>{isTbd ? 'TBD (placeholder)' : `${item.quantity} units`}</strong>
                          </div>
                        </div>

                        {/* Count input */}
                        <div className="shrink-0 w-28">
                          <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-0.5 text-right">
                            Counted Qty
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            placeholder={isTbd ? 'e.g. 5' : String(item.quantity)}
                            value={entry.counted}
                            onChange={e => {
                              const val = e.target.value;
                              onCountEntriesChange(prev => ({
                                ...prev,
                                [item.allocation_id]: { ...entry, counted: val },
                              }));
                            }}
                            className="w-full text-right px-2.5 py-1.5 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-neutral-800 text-xs font-black text-brand-black dark:text-white focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>
                      </div>

                      {/* Variance & Note Row */}
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-gray-200/50 dark:border-gray-800/50">
                        <div className="min-w-0 flex-1">{varianceDisplay}</div>
                        <input
                          type="text"
                          placeholder="Note (optional)"
                          value={entry.notes}
                          onChange={e => {
                            const val = e.target.value;
                            onCountEntriesChange(prev => ({
                              ...prev,
                              [item.allocation_id]: { ...entry, notes: val },
                            }));
                          }}
                          className="w-36 text-right px-2 py-1 rounded border border-gray-200 dark:border-gray-700 bg-white/70 dark:bg-neutral-800 text-xs text-gray-700 dark:text-gray-300"
                        />
                      </div>
                    </div>
                  );
                });
              })()}

              {/* Form Action Buttons Footer */}
              <div className="pt-3 border-t border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2 sticky bottom-0 bg-white dark:bg-card-dark py-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-neutral-800 text-xs font-bold text-gray-700 dark:text-gray-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-xs font-bold text-white shadow-xs disabled:opacity-40"
                >
                  {isSubmitting ? 'Recording...' : 'Confirm Count & Record Audit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
