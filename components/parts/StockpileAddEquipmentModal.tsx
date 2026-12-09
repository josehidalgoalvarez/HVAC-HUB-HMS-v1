import React from 'react';
import type { EquipmentStatus } from '../../types/domain';

interface StockpileAddEquipmentModalProps {
  isOpen: boolean;
  stockpileName: string | undefined;
  equipmentError: string | null;
  equipmentName: string;
  equipmentCategory: string;
  equipmentStatus: EquipmentStatus;
  equipmentNotes: string;
  isSubmittingEquipment: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onEquipmentNameChange: (value: string) => void;
  onEquipmentCategoryChange: (value: string) => void;
  onEquipmentStatusChange: (value: EquipmentStatus) => void;
  onEquipmentNotesChange: (value: string) => void;
}

export const StockpileAddEquipmentModal: React.FC<StockpileAddEquipmentModalProps> = ({
  isOpen,
  stockpileName,
  equipmentError,
  equipmentName,
  equipmentCategory,
  equipmentStatus,
  equipmentNotes,
  isSubmittingEquipment,
  onClose,
  onSubmit,
  onEquipmentNameChange,
  onEquipmentCategoryChange,
  onEquipmentStatusChange,
  onEquipmentNotesChange,
}) => {
  return (
    <>
      {isOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-lg bg-white dark:bg-card-dark rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 flex flex-col max-h-[90vh] animate-scaleUp">
            {/* Modal Header */}
            <div className="p-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="material-symbols-outlined text-amber-600 text-xl">home_repair_service</span>
                  <h3 className="text-base font-bold text-brand-black dark:text-white truncate">
                    Add Equipment / Tool
                  </h3>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
                  Register tool or equipment at {stockpileName || 'this location'}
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
              {equipmentError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 font-medium">
                  {equipmentError}
                </div>
              )}

              {/* Fixed Storage Location */}
              <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-neutral-800/60 border border-gray-200/80 dark:border-gray-700/80 flex items-center gap-2">
                <span aria-hidden="true" className="material-symbols-outlined text-amber-600 text-base">location_on</span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-gray-400 uppercase tracking-wider">Storage Location</div>
                  <div className="text-xs font-bold text-brand-black dark:text-white truncate">
                    {stockpileName || 'Current Location'}
                  </div>
                </div>
                <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                  Fixed
                </span>
              </div>

              {/* Equipment Name (Required) */}
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Equipment / Tool Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={equipmentName}
                  onChange={e => onEquipmentNameChange(e.target.value)}
                  placeholder="e.g. Miter saw, Shop vac, Zoom Boom telehandler"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-card-dark text-xs text-brand-black dark:text-white focus:outline-hidden focus:ring-2 focus:ring-primary"
                />
                <p className="text-xs text-gray-400 mt-1">
                  Required tool name or equipment title.
                </p>
              </div>

              {/* Category (Optional) */}
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Category <span className="text-xs font-normal text-gray-400">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={equipmentCategory}
                  onChange={e => onEquipmentCategoryChange(e.target.value)}
                  placeholder="e.g. Power Tools, Heavy Equipment, Cleanup, Hand Tools"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-card-dark text-xs text-brand-black dark:text-white focus:outline-hidden focus:ring-2 focus:ring-primary"
                />
              </div>

              {/* Condition / Status */}
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Condition / Status <span className="text-red-500">*</span>
                </label>
                <select
                  value={equipmentStatus}
                  onChange={e => onEquipmentStatusChange(e.target.value as EquipmentStatus)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-card-dark text-xs font-semibold text-brand-black dark:text-white focus:outline-hidden focus:ring-2 focus:ring-primary"
                >
                  <option value="unknown">Unknown (Condition unverified — never guessed)</option>
                  <option value="available">Available (Tested ready for use)</option>
                  <option value="needs_service">Needs Service (Pending inspection/repair)</option>
                  <option value="out_of_service">Out of Service (Decommissioned or broken)</option>
                </select>
              </div>

              {/* Notes / Specs TBD */}
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Notes / Provenance <span className="text-xs font-normal text-gray-400">(Optional, e.g. specs TBD text)</span>
                </label>
                <textarea
                  value={equipmentNotes}
                  onChange={e => onEquipmentNotesChange(e.target.value)}
                  rows={2}
                  placeholder="e.g. Needs second person, specs TBD — never guessed..."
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
                  disabled={isSubmittingEquipment}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-xs font-bold text-white shadow-xs transition-all active:scale-95 disabled:opacity-50"
                >
                  {isSubmittingEquipment ? 'Registering...' : 'Add Equipment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
