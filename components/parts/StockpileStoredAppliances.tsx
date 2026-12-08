import React from 'react';
import { ExplainableTerm } from '../common/ExplainableTerm';

interface StockpileStoredAppliancesProps {
  storedAppliances: any[];
  readOnly: boolean;
  onAddAppliance: () => void;
  onMoveAppliance: (app: any) => void;
}

export const StockpileStoredAppliances: React.FC<StockpileStoredAppliancesProps> = ({
  storedAppliances,
  readOnly,
  onAddAppliance,
  onMoveAppliance,
}) => {
  return (
    <>
      {/* Stored Appliances Section (distinct from parts) */}
      <div className="space-y-3 pt-4 border-t border-gray-200/80 dark:border-gray-800">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="material-symbols-outlined text-primary text-xl">kitchen</span>
            <h2 className="text-base font-bold text-brand-black dark:text-white">
              Stored Appliances
            </h2>
            <span className="px-2 py-0.5 rounded-full text-xs font-extrabold uppercase tracking-wide bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
              Appliance ({storedAppliances.length})
            </span>
          </div>
          {!readOnly && (
            <button
              onClick={onAddAppliance}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-primary dark:text-blue-300 font-bold text-xs flex items-center justify-center gap-1.5 border border-blue-200/80 dark:border-blue-800/80 transition-all active:scale-95 shadow-xs"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[16px]">add_circle</span>
              <span>Add Appliance</span>
            </button>
          )}
        </div>

        {storedAppliances.length === 0 ? (
          <div className="p-4 rounded-xl border border-dashed border-gray-200 dark:border-gray-800 text-center text-xs text-gray-400 bg-gray-50/50 dark:bg-card-dark/40">
            No donor or stored appliances currently logged at this location.
          </div>
        ) : (
          <div className="space-y-3">
            {storedAppliances.map((app: any) => {
              const modelDisp = app.model_number && app.model_number.trim() !== '' ? app.model_number : 'TBD (Unknown)';
              const serialDisp = app.serial_number && app.serial_number.trim() !== '' ? app.serial_number : 'TBD (Unknown)';
              return (
                <div
                  key={`appliance-${app.id}`}
                  className="p-4 rounded-2xl bg-white dark:bg-card-dark border border-gray-200/80 dark:border-gray-800 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md text-xs font-black uppercase tracking-wider bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30">
                          APPLIANCE
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-xs font-bold uppercase tracking-wider bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/20">
                          {app.type || 'Appliance'}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-xs font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                          <ExplainableTerm term={app.status || 'stored'}>{app.status || 'stored'}</ExplainableTerm>
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-brand-black dark:text-white truncate">
                        {app.name}
                      </h3>
                      <div className="text-xs text-gray-500 dark:text-gray-400 space-y-0.5">
                        <div>
                          <span className="font-semibold text-gray-600 dark:text-gray-300">Model: </span>
                          <span className={modelDisp.startsWith('TBD') ? 'font-mono text-amber-600 dark:text-amber-400 font-semibold' : ''}>
                            {modelDisp}
                          </span>
                        </div>
                        <div>
                          <span className="font-semibold text-gray-600 dark:text-gray-300">Serial: </span>
                          <span className={serialDisp.startsWith('TBD') ? 'font-mono text-amber-600 dark:text-amber-400 font-semibold' : ''}>
                            {serialDisp}
                          </span>
                        </div>
                      </div>
                    </div>

                    {!readOnly && (
                      <button
                        onClick={() => onMoveAppliance(app)}
                        className="min-h-[44px] px-3 py-2 rounded-xl bg-primary hover:bg-blue-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-xs active:scale-95 shrink-0"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[16px]">outbox</span>
                        <span>Move / Install</span>
                      </button>
                    )}
                  </div>

                  {app.notes && (
                    <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-neutral-800/60 border border-gray-100 dark:border-gray-800 text-xs text-gray-600 dark:text-gray-300">
                      <span className="font-semibold text-brand-black dark:text-white">Note: </span>
                      {app.notes}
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
