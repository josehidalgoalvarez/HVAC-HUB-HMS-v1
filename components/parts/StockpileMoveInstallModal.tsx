import React from 'react';
import { TextInput, Select, Textarea } from '../common/FormFields';

interface StockpileMoveInstallModalProps {
  movingAppliance: any | null;
  moveDisposition: 'installed' | 'harvested' | 'disposed' | 'stored';
  moveUnitId: string;
  moveNotes: string;
  isSubmittingMove: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onMoveDispositionChange: (value: 'installed' | 'harvested' | 'disposed' | 'stored') => void;
  onMoveUnitIdChange: (value: string) => void;
  onMoveNotesChange: (value: string) => void;
}

export const StockpileMoveInstallModal: React.FC<StockpileMoveInstallModalProps> = ({
  movingAppliance,
  moveDisposition,
  moveUnitId,
  moveNotes,
  isSubmittingMove,
  onClose,
  onSubmit,
  onMoveDispositionChange,
  onMoveUnitIdChange,
  onMoveNotesChange,
}) => {
  return (
    <>
      {movingAppliance && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-card-dark rounded-2xl shadow-xl border border-gray-200 dark:border-gray-800 p-5 space-y-4 animate-scaleUp">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-brand-black dark:text-white truncate">
                  Move / Install Appliance
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                  {movingAppliance.name} (ID #{movingAppliance.id})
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

            <form onSubmit={onSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Target Disposition / Action
                </label>
                <Select
                  value={moveDisposition}
                  onChange={e => onMoveDispositionChange(e.target.value as any)}
                  className="py-2.5 bg-gray-50 font-semibold text-brand-black dark:text-white"
                >
                  <option value="installed">Install into Unit (Operational)</option>
                  <option value="stored">Keep Stored / Relocate</option>
                  <option value="harvested">Mark as Donor / Harvested</option>
                  <option value="disposed">Scrap / Disposed</option>
                </Select>
              </div>

              {moveDisposition === 'installed' && (
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                    Destination Unit ID
                  </label>
                  <TextInput
                    type="number"
                    value={moveUnitId}
                    onChange={e => onMoveUnitIdChange(e.target.value)}
                    required
                    placeholder="e.g. 137"
                    className="py-2.5 bg-gray-50 text-brand-black dark:text-white"
                  />
                  <p className="text-xs text-gray-400 mt-1">
                    Enter the unit database ID to assign and mark as operational.
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Movement Notes / Work Order
                </label>
                <Textarea
                  value={moveNotes}
                  onChange={e => onMoveNotesChange(e.target.value)}
                  rows={2}
                  placeholder="Reason for movement, tech notes, or work order reference..."
                  className="bg-gray-50 text-brand-black dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => onClose()}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-neutral-800 text-xs font-bold text-gray-700 dark:text-gray-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingMove}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-primary hover:bg-blue-600 text-xs font-bold text-white shadow-xs"
                >
                  {isSubmittingMove ? 'Saving...' : 'Record Movement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
