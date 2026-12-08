import React from 'react';
import { StatusBadge } from '../common/StatusBadge';
import type { EquipmentItem, EquipmentStatus } from '../../types/domain';

interface StockpileEquipmentSectionProps {
  equipmentList: EquipmentItem[];
  readOnly: boolean;
  onAddEquipment: () => void;
  onSelectEquipmentForMovement: (eq: EquipmentItem) => void;
  onUpdateEquipmentStatus: (eq: EquipmentItem, newStatus: EquipmentStatus) => void;
  onDeleteEquipment: (eq: EquipmentItem) => void;
}

const equipmentStatusColors: Record<EquipmentStatus, string> = {
  available: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
  needs_service: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20',
  out_of_service: 'bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/20',
  unknown: 'bg-gray-500/10 text-gray-700 dark:text-gray-300 border-gray-500/20',
};

export const StockpileEquipmentSection: React.FC<StockpileEquipmentSectionProps> = ({
  equipmentList,
  readOnly,
  onAddEquipment,
  onSelectEquipmentForMovement,
  onUpdateEquipmentStatus,
  onDeleteEquipment,
}) => {
  return (
    <>
      {/* Equipment / Tools Section (distinct from parts and appliances) */}
      <div className="space-y-3 pt-4 border-t border-gray-200/80 dark:border-gray-800">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="material-symbols-outlined text-amber-600 dark:text-amber-400 text-xl">home_repair_service</span>
            <h2 className="text-base font-bold text-brand-black dark:text-white">
              Tools & Equipment
            </h2>
            <span className="px-2 py-0.5 rounded-full text-xs font-extrabold uppercase tracking-wide bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
              EQUIPMENT ({equipmentList.length})
            </span>
          </div>
          {!readOnly && (
            <button
              onClick={onAddEquipment}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-300 font-bold text-xs flex items-center justify-center gap-1.5 border border-amber-200/80 dark:border-amber-800/80 transition-all active:scale-95 shadow-xs"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[16px]">add_circle</span>
              <span>Add Equipment</span>
            </button>
          )}
        </div>

        {equipmentList.length === 0 ? (
          <div className="p-4 rounded-xl border border-dashed border-gray-200 dark:border-gray-800 text-center text-xs text-gray-400 bg-gray-50/50 dark:bg-card-dark/40">
            No tools or physical equipment currently registered at this location.
          </div>
        ) : (
          <div className="space-y-3">
            {equipmentList.map((eq: EquipmentItem) => {
              return (
                <div
                  key={`equipment-${eq.id}`}
                  onClick={() => onSelectEquipmentForMovement(eq)}
                  className="p-4 rounded-2xl bg-white dark:bg-card-dark border border-gray-200/80 dark:border-gray-800 hover:border-primary/40 shadow-xs space-y-3 cursor-pointer transition-all"
                  data-testid={`equipment-row-${eq.id}`}
                >
                  {/* Header: Full-width Chips & Title Row */}
                  <div className="space-y-1.5 w-full">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md text-xs font-black uppercase tracking-wider bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                        EQUIPMENT
                      </span>
                      {eq.category && (
                        <span className="px-2 py-0.5 rounded-md text-xs font-bold uppercase tracking-wider bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20">
                          {eq.category}
                        </span>
                      )}
                      <StatusBadge
                        status={eq.status}
                        classMap={equipmentStatusColors}
                        className="px-2 py-0.5 rounded-md text-xs font-bold uppercase tracking-wider border"
                      />
                    </div>
                    <h3 className="text-sm font-bold text-brand-black dark:text-white leading-snug break-words">
                      {eq.name}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {eq.brand || '–'} / {eq.modelNumber || '–'} / {eq.serialNumber || '–'}
                    </p>
                  </div>

                  {/* Actions Row: History, Quick Status Selector & Delete with clean wrapping */}
                  <div
                    className="flex items-center justify-between gap-2 pt-2 border-t border-gray-100 dark:border-gray-800/60 flex-wrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectEquipmentForMovement(eq)}
                      className="min-h-[44px] px-3 py-1.5 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95"
                      title="View Equipment Detail & Movement History"
                      aria-label={`View movement history for ${eq.name}`}
                      data-testid={`equipment-movement-btn-${eq.id}`}
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[16px]">swap_horiz</span>
                      <span>History</span>
                    </button>

                    {!readOnly && (
                      <div className="flex items-center gap-1.5 ml-auto">
                        <select
                          value={eq.status}
                          onChange={(e) => onUpdateEquipmentStatus(eq, e.target.value as EquipmentStatus)}
                          className="min-h-[44px] px-2.5 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-neutral-800 text-xs font-semibold text-brand-black dark:text-white focus:outline-hidden focus:ring-2 focus:ring-primary cursor-pointer"
                          title="Change Equipment Status"
                          aria-label={`Change status for ${eq.name}`}
                        >
                          <option value="available">Available</option>
                          <option value="needs_service">Needs Service</option>
                          <option value="out_of_service">Out of Service</option>
                          <option value="unknown">Unknown</option>
                        </select>

                        <button
                          onClick={() => onDeleteEquipment(eq)}
                          className="w-11 h-11 rounded-xl bg-gray-100 hover:bg-red-50 dark:bg-neutral-800 dark:hover:bg-red-950/40 text-gray-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400 flex items-center justify-center transition-all active:scale-95"
                          title="Delete Equipment"
                          aria-label={`Delete ${eq.name}`}
                        >
                          <span aria-hidden="true" className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {eq.notes && (
                    <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-neutral-800/60 border border-gray-100 dark:border-gray-800 text-xs text-gray-600 dark:text-gray-300">
                      <span className="font-semibold text-brand-black dark:text-white">Note: </span>
                      {eq.notes}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
};
