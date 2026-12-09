import React from 'react';

interface StockpileAddApplianceModalProps {
  isOpen: boolean;
  stockpileName: string | undefined;
  applianceError: string | null;
  applianceType: string;
  applianceStatus: 'stored' | 'donor' | 'operational' | 'needs_service';
  applianceModel: string;
  applianceSerial: string;
  applianceNotes: string;
  isSubmittingAppliance: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onApplianceTypeChange: (value: string) => void;
  onApplianceStatusChange: (value: 'stored' | 'donor' | 'operational' | 'needs_service') => void;
  onApplianceModelChange: (value: string) => void;
  onApplianceSerialChange: (value: string) => void;
  onApplianceNotesChange: (value: string) => void;
}

export const StockpileAddApplianceModal: React.FC<StockpileAddApplianceModalProps> = ({
  isOpen,
  stockpileName,
  applianceError,
  applianceType,
  applianceStatus,
  applianceModel,
  applianceSerial,
  applianceNotes,
  isSubmittingAppliance,
  onClose,
  onSubmit,
  onApplianceTypeChange,
  onApplianceStatusChange,
  onApplianceModelChange,
  onApplianceSerialChange,
  onApplianceNotesChange,
}) => {
  return (
    <>
      {isOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-md bg-white dark:bg-card-dark rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 flex flex-col max-h-[90vh] animate-scaleUp">
            <div className="p-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="material-symbols-outlined text-primary text-xl">kitchen</span>
                  <h3 className="text-base font-bold text-brand-black dark:text-white truncate">
                    Add Stored Appliance
                  </h3>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
                  Register appliance at {stockpileName || 'this location'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onClose()}
                className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-gray-100 dark:hover:bg-neutral-800 text-gray-500"
               aria-label="Close">
                <span aria-hidden="true" className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <form onSubmit={onSubmit} className="p-4 overflow-y-auto space-y-4">
              {applianceError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 font-medium">
                  {applianceError}
                </div>
              )}

              {/* Fixed Storage Location */}
              <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-neutral-800/60 border border-gray-200/80 dark:border-gray-700/80 flex items-center gap-2">
                <span aria-hidden="true" className="material-symbols-outlined text-primary text-base">location_on</span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-gray-400 uppercase tracking-wider">Storage Location</div>
                  <div className="text-xs font-bold text-brand-black dark:text-white truncate">
                    {stockpileName || 'Current Location'}
                  </div>
                </div>
                <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                  Fixed
                </span>
              </div>

              {/* Type / Label (Required) */}
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Type / Label <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={applianceType}
                  onChange={e => onApplianceTypeChange(e.target.value)}
                  placeholder="e.g. White stove, Dishwasher, Refrigerator"
                  required
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-card-dark text-xs text-brand-black dark:text-white focus:outline-hidden focus:ring-2 focus:ring-primary"
                />
                <p className="text-xs text-gray-400 mt-1">
                  Required free-text description of the appliance.
                </p>
              </div>

              {/* Condition / State */}
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Condition / State
                </label>
                <select
                  value={applianceStatus}
                  onChange={e => onApplianceStatusChange(e.target.value as any)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-card-dark text-xs font-semibold text-brand-black dark:text-white focus:outline-hidden focus:ring-2 focus:ring-primary"
                >
                  <option value="stored">Stored (Held in storage)</option>
                  <option value="donor">Donor (Available for parts harvesting)</option>
                  <option value="operational">Operational (Tested ready)</option>
                  <option value="needs_service">Needs Service (Pending inspection/repair)</option>
                </select>
              </div>

              {/* Model Number (Optional) */}
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Model Number <span className="text-xs font-normal text-gray-400">(Optional — blank stays TBD)</span>
                </label>
                <input
                  type="text"
                  value={applianceModel}
                  onChange={e => onApplianceModelChange(e.target.value)}
                  placeholder="Leave blank if unknown / TBD"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-card-dark text-xs text-brand-black dark:text-white focus:outline-hidden focus:ring-2 focus:ring-primary font-mono placeholder:font-sans"
                />
              </div>

              {/* Serial Number (Optional) */}
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Serial Number <span className="text-xs font-normal text-gray-400">(Optional — blank stays TBD)</span>
                </label>
                <input
                  type="text"
                  value={applianceSerial}
                  onChange={e => onApplianceSerialChange(e.target.value)}
                  placeholder="Leave blank if unknown / TBD"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-card-dark text-xs text-brand-black dark:text-white focus:outline-hidden focus:ring-2 focus:ring-primary font-mono placeholder:font-sans"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Notes / Provenance <span className="text-xs font-normal text-gray-400">(Optional, e.g. TO CONFIRM flags)</span>
                </label>
                <textarea
                  value={applianceNotes}
                  onChange={e => onApplianceNotesChange(e.target.value)}
                  rows={2}
                  placeholder="e.g. Harvest source, TO CONFIRM rating plate, prior repair..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-card-dark text-xs text-brand-black dark:text-white focus:outline-hidden focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => onClose()}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-neutral-800 text-xs font-bold text-gray-700 dark:text-gray-300 transition-all active:scale-95"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAppliance}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-primary hover:bg-blue-600 text-xs font-bold text-white shadow-xs transition-all active:scale-95 disabled:opacity-50"
                >
                  {isSubmittingAppliance ? 'Registering...' : 'Add Appliance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
