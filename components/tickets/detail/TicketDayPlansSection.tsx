import React from 'react';
import { StatusBadge } from '../../common/StatusBadge';

export interface TicketRunSheetAppearance {
  run_sheet_id: number;
  run_date: string | null;
  sheet_title: string;
  block_id: number;
  block_title: string;
  block_status: string;
  block_notes: string | null;
  wo_number: string | null;
  sort_order: number;
}

interface TicketDayPlansSectionProps {
  appearances: TicketRunSheetAppearance[];
}

const BLOCK_STATUS_CLASSES: Record<string, string> = {
  completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  in_progress: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  skipped: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  unknown: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
};

export const TicketDayPlansSection: React.FC<TicketDayPlansSectionProps> = ({ appearances }) => {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="material-symbols-outlined text-primary text-xl">calendar_today</span>
          <h2 className="text-sm font-bold text-brand-black dark:text-white uppercase tracking-wider">
            Day Plans
          </h2>
          <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-bold">
            {appearances.length}
          </span>
        </div>
      </div>

      {appearances.length === 0 ? (
        <div className="p-4 text-center rounded-2xl border border-dashed border-gray-200 dark:border-gray-800 text-xs text-gray-400">
          Not on any day plan yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {appearances.map((item) => (
            <div
              key={`${item.run_sheet_id}-${item.block_id}`}
              className="bg-white dark:bg-card-dark rounded-2xl p-3.5 border border-gray-100 dark:border-gray-800 shadow-xs space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  <span className="text-xs font-mono font-bold text-primary">
                    {item.run_date || 'No date'}
                  </span>
                  <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 truncate">
                    {item.sheet_title}
                  </span>
                </div>
                <StatusBadge
                  status={item.block_status}
                  classMap={BLOCK_STATUS_CLASSES}
                  className="text-xs px-2 py-0.5 rounded-full font-semibold capitalize"
                />
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-sm font-semibold text-brand-black dark:text-white">
                  {item.block_title}
                </p>
                {item.wo_number && (
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-gray-100 dark:bg-neutral-800 text-gray-700 dark:text-gray-300">
                    WO {item.wo_number}
                  </span>
                )}
              </div>

              {item.block_notes && (
                <p className="text-xs text-gray-600 dark:text-gray-300 whitespace-pre-wrap">
                  {item.block_notes}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
