import React from 'react';
import { Property, Unit, ApplianceDefaultSet, Appliance } from '../../types';
import type { UnitFailedVisitsSummary } from '../../types/domain';
import { getUnitContextDetail, getUnitContextChips } from '../../utils/unitContextUtils';
import { formatDate } from '../../utils/dateUtils';

interface PropertyUnitLevelProps {
  activeUnit: Unit;
  activeBuilding: Property | null;
  activeDefaultSet: ApplianceDefaultSet | null;
  activeUnitAppliances: Appliance[];
  unitVisitsSummary: UnitFailedVisitsSummary | null;
  unitTickets: any[];
  defaultSets: ApplianceDefaultSet[];
  onApplianceClick?: (applianceId: string) => void;
  onNavBuilding: (buildingId: string) => void;
  onResetUnitToDefault: (unitId: string) => void;
  onUpdateUnitAttribute: (field: keyof Unit, value: any) => void;
  onOpenHistory: (app: Appliance) => void;
  onOpenOverride: (app: Appliance) => void;
  isPrincessTrioBuildingId: (bId?: string | number | null) => boolean;
  getPrincessOriginPrefix: (bId?: string | number | null, unitNum?: string | number) => string;
}

export const PropertyUnitLevel: React.FC<PropertyUnitLevelProps> = ({
  activeUnit,
  activeBuilding,
  activeDefaultSet,
  activeUnitAppliances,
  unitVisitsSummary,
  unitTickets,
  defaultSets,
  onApplianceClick,
  onNavBuilding,
  onResetUnitToDefault,
  onUpdateUnitAttribute,
  onOpenHistory,
  onOpenOverride,
  isPrincessTrioBuildingId,
  getPrincessOriginPrefix,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavBuilding(activeUnit.buildingId)}
            className="p-2 rounded-xl border border-gray-200 dark:border-gray-800 hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors"
           aria-label="Back">
            <span aria-hidden="true" className="material-symbols-outlined text-[18px]">arrow_back</span>
          </button>
          <div>
            <h2 className="text-base font-bold text-brand-black dark:text-white">
              Unit {isPrincessTrioBuildingId(activeUnit.buildingId) ? `${getPrincessOriginPrefix(activeUnit.buildingId, activeUnit.unitNumber)}${activeUnit.unitNumber}` : activeUnit.unitNumber}
            </h2>
            <p className="text-xs text-text-sub-light dark:text-text-sub-dark">
              {activeBuilding?.name} · {activeUnit.bedrooms ?? activeDefaultSet?.bedrooms ?? 2} Bed / {activeUnit.washrooms ?? activeUnit.bathrooms ?? activeDefaultSet?.bathrooms ?? 1} Bath{activeUnit.storeys || activeUnit.stories ? ` · ${activeUnit.storeys || activeUnit.stories} Storey${(activeUnit.storeys || activeUnit.stories) > 1 ? 's' : ''}` : ''}
            </p>
          </div>
        </div>

        {Object.keys(activeUnit.applianceOverrides || {}).length > 0 && (
          <button
            onClick={() => onResetUnitToDefault(activeUnit.id)}
            className="text-xs font-semibold px-3 py-1.5 rounded-xl border border-red-200 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors flex items-center gap-1"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[15px]">restart_alt</span>
            Reset to Default
          </button>
        )}
      </div>

      {/* Unit Context Block (Renovated, Move-In, Occupancy Signals) */}
      {(() => {
        const contextDetail = getUnitContextDetail(activeUnit);
        const contextChips = getUnitContextChips(activeUnit);
        return (
          <div className="p-4 rounded-2xl bg-white dark:bg-card-dark border border-gray-100 dark:border-gray-800 shadow-sm space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-2">
                <span aria-hidden="true" className="material-symbols-outlined text-primary text-[18px]">verified_user</span>
                <h3 className="text-xs font-bold uppercase tracking-wider text-text-sub-light dark:text-text-sub-dark">
                  Unit Context
                </h3>
              </div>
              {contextChips.length > 0 ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {contextChips.map(chip => (
                    <span key={chip.key} className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-bold rounded-md ${chip.className}`}>
                      <span aria-hidden="true" className="material-symbols-outlined text-[12px] leading-none">{chip.icon}</span>
                      {chip.label}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-xs font-semibold text-gray-400">
                  Management Signals
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Renovated Signal */}
              <div className="p-3 rounded-xl bg-gray-50/70 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-800/80">
                <div className="flex items-center gap-1.5 mb-1 text-text-sub-light dark:text-text-sub-dark">
                  <span aria-hidden="true" className="material-symbols-outlined text-[15px] text-amber-500">construction</span>
                  <span className="text-xs font-bold uppercase tracking-wider">Renovated</span>
                </div>
                <p className="text-xs font-semibold text-brand-black dark:text-white">
                  {contextDetail.renovatedDisplay}
                </p>
              </div>

              {/* Move-In Signal */}
              <div className="p-3 rounded-xl bg-gray-50/70 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-800/80">
                <div className="flex items-center gap-1.5 mb-1 text-text-sub-light dark:text-text-sub-dark">
                  <span aria-hidden="true" className="material-symbols-outlined text-[15px] text-emerald-500">person_add</span>
                  <span className="text-xs font-bold uppercase tracking-wider">Move-In</span>
                </div>
                <p className="text-xs font-semibold text-brand-black dark:text-white">
                  {contextDetail.moveInDisplay}
                </p>
              </div>

              {/* Occupancy Signal */}
              <div className="p-3 rounded-xl bg-gray-50/70 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-800/80">
                <div className="flex items-center gap-1.5 mb-1 text-text-sub-light dark:text-text-sub-dark">
                  <span aria-hidden="true" className="material-symbols-outlined text-[15px] text-purple-500">door_open</span>
                  <span className="text-xs font-bold uppercase tracking-wider">Occupancy</span>
                </div>
                <p className="text-xs font-semibold text-brand-black dark:text-white">
                  {contextDetail.occupancyDisplay}
                </p>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Unit Access History & Failed Visits Block */}
      <div className="p-4 rounded-2xl bg-white dark:bg-card-dark border border-gray-100 dark:border-gray-800 shadow-sm space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="material-symbols-outlined text-amber-600 text-[18px]">door_front</span>
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-sub-light dark:text-text-sub-dark">
              Access History & Failed Visits
            </h3>
          </div>
          {Boolean(
            activeUnit.has_repeat_access_problem ||
            activeUnit.repeat_access_problem ||
            unitVisitsSummary?.repeat_access_problem ||
            ((activeUnit.failedVisitsCount ?? 0) >= 2) ||
            ((activeUnit.failed_visits_count ?? 0) >= 2)
          ) ? (
            <span
              data-testid="repeat-access-problem-flag"
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-xl bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/80 dark:text-amber-200 dark:border-amber-700"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[13px] leading-none text-amber-600 dark:text-amber-400">warning</span>
              Repeat access problem
            </span>
          ) : (
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <span aria-hidden="true" className="material-symbols-outlined text-[14px]">check_circle</span>
              Normal Access
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3 rounded-xl bg-gray-50/70 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-800/80">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-500 block mb-0.5">Total Failed Visits</span>
            <span className="text-lg font-extrabold text-brand-black dark:text-white font-mono">
              {unitVisitsSummary ? unitVisitsSummary.total_failed_visits : (activeUnit.failedVisitsCount ?? 0)}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-gray-50/70 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-800/80">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-500 block mb-0.5">Last 90 Days</span>
            <span className="text-lg font-extrabold text-brand-black dark:text-white font-mono">
              {unitVisitsSummary ? unitVisitsSummary.last_90_days_failed_visits : (activeUnit.last90DaysFailedVisits ?? 0)}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-gray-50/70 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-800/80">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-500 block mb-0.5">Last Failure</span>
            {unitVisitsSummary?.last_failure || activeUnit.lastFailure ? (
              <div className="text-xs">
                <span className="font-semibold text-brand-black dark:text-white block">
                  {formatDate((unitVisitsSummary?.last_failure || activeUnit.lastFailure)!.visited_at)}
                </span>
                <span className="text-xs text-gray-500 block">
                  {(unitVisitsSummary?.last_failure || activeUnit.lastFailure)!.failure_reason}
                  {(unitVisitsSummary?.last_failure || activeUnit.lastFailure)!.is_our_miss && (
                    <strong className="text-rose-600 dark:text-rose-400 ml-1">[OUR MISS]</strong>
                  )}
                </span>
              </div>
            ) : (
              <span className="text-xs text-gray-400 italic">None on record</span>
            )}
          </div>
        </div>

        {/* Attempt History List */}
        {unitVisitsSummary && unitVisitsSummary.visits && unitVisitsSummary.visits.length > 0 && (
          <div className="pt-2 border-t border-gray-100 dark:border-gray-800 space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400">
              Visit Attempt History ({unitVisitsSummary.visits.length})
            </h4>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {unitVisitsSummary.visits.map(v => (
                <div
                  key={v.id}
                  className="p-2.5 rounded-xl bg-gray-50 dark:bg-neutral-800/60 border border-gray-100 dark:border-gray-800 text-xs flex items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className={`px-1.5 py-0.5 rounded text-xs font-bold uppercase tracking-wider ${
                        v.outcome === 'failed_access'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          : v.outcome === 'partial'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      }`}>
                        {v.outcome}
                      </span>
                      {v.failure_reason && (
                        <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
                          {v.failure_reason}
                        </span>
                      )}
                      {v.is_our_miss && (
                        <span className="px-1.5 py-0.2 text-xs font-bold bg-rose-600 text-white rounded">
                          OUR MISS
                        </span>
                      )}
                    </div>
                    {v.notes && <p className="text-xs text-gray-400 italic">{v.notes}</p>}
                  </div>
                  <div className="text-right shrink-0 text-xs text-gray-400 font-mono">
                    <div>{formatDate(v.visited_at)}</div>
                    <div>{v.tech_name}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        {/* Pruned Work Orders / Archived Unit History */}
        {unitTickets.some(t => t.status === 'archived-blocked' || t.state === 'archived-blocked') && (
          <div className="pt-2 border-t border-gray-100 dark:border-gray-800 space-y-2">
            <div className="flex items-center gap-1.5">
              <span aria-hidden="true" className="material-symbols-outlined text-[15px] text-gray-500">history_edu</span>
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Pruned Blocked History ({unitTickets.filter(t => t.status === 'archived-blocked' || t.state === 'archived-blocked').length})
              </h4>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {unitTickets.filter(t => t.status === 'archived-blocked' || t.state === 'archived-blocked').map(t => (
                <div
                  key={t.id}
                  className="p-2.5 rounded-xl bg-gray-50 dark:bg-neutral-800/60 border border-gray-200 dark:border-gray-700 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-brand-black dark:text-white">
                      {t.wo_number ? `WO ${t.wo_number}` : `Ticket #${t.id}`} · {t.title}
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-xs font-bold bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-200 uppercase">
                      Archived
                    </span>
                  </div>
                  <p className="text-xs text-rose-700 dark:text-rose-400 font-medium">
                    Blocked Reason: {t.blocked_reason || t.blocker_reason}
                  </p>
                  {t.blocked_at && (
                    <p className="text-xs text-gray-400 font-mono">
                      Blocked since: {formatDate(t.blocked_at)}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Unit Attributes & Context Edit Card */}
      <div className="p-4 rounded-2xl bg-white dark:bg-card-dark border border-gray-100 dark:border-gray-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="material-symbols-outlined text-primary text-[18px]">tune</span>
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-sub-light dark:text-text-sub-dark">
              Unit Attributes & Context
            </h3>
          </div>
          <span className="text-xs font-semibold text-gray-400">
            Editable · Append-Only Audit
          </span>
        </div>

        {/* Context Signals Edit Row */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400">
            Management Context Signals
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {/* Renovated Status */}
            <div>
              <label className="block text-xs font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">
                Renovated
              </label>
              <select
                aria-label="Renovated"
                value={activeUnit.renovated === true ? 'yes' : activeUnit.renovated === false ? 'no' : ''}
                onChange={e => onUpdateUnitAttribute('renovated', e.target.value === 'yes' ? true : e.target.value === 'no' ? false : null)}
                className="w-full p-2 text-xs rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900 text-brand-black dark:text-white font-medium outline-none focus:border-primary"
              >
                <option value="">Unknown</option>
                <option value="yes">Renovated (Yes)</option>
                <option value="no">Not Renovated (No)</option>
              </select>
            </div>

            {/* Renovated Date */}
            <div>
              <label className="block text-xs font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">
                Renovated Date (Approx.)
              </label>
              <input
                type="text"
                aria-label="Renovated Date"
                placeholder="e.g. 2024 or 2024-05"
                value={activeUnit.renovated_date || activeUnit.renovatedDate || ''}
                onChange={e => onUpdateUnitAttribute('renovated_date', e.target.value.trim() || null)}
                className="w-full p-2 text-xs rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900 text-brand-black dark:text-white font-medium outline-none focus:border-primary"
              />
            </div>

            {/* Occupancy Status */}
            <div>
              <label className="block text-xs font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">
                Occupancy Status
              </label>
              <select
                aria-label="Occupancy Status"
                value={activeUnit.occupancy_status || activeUnit.occupancyStatus || 'unknown'}
                onChange={e => onUpdateUnitAttribute('occupancy_status', e.target.value)}
                className="w-full p-2 text-xs rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900 text-brand-black dark:text-white font-medium outline-none focus:border-primary"
              >
                <option value="unknown">Unknown</option>
                <option value="occupied">Occupied</option>
                <option value="vacant">Vacant</option>
              </select>
            </div>

            {/* Vacant Since Date */}
            <div>
              <label className="block text-xs font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">
                Vacant Since (Approx.)
              </label>
              <input
                type="text"
                aria-label="Vacant Since Date"
                placeholder="e.g. 2026-05-01"
                value={activeUnit.vacant_since || activeUnit.vacantSince || ''}
                onChange={e => onUpdateUnitAttribute('vacant_since', e.target.value.trim() || null)}
                className="w-full p-2 text-xs rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900 text-brand-black dark:text-white font-medium outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Move-in Date Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-1">
            <div>
              <label className="block text-xs font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">
                Move-in Date (Approx.)
              </label>
              <input
                type="text"
                aria-label="Move-in Date"
                placeholder="e.g. 2024-05-01"
                value={activeUnit.move_in_date || activeUnit.moveInDate || ''}
                onChange={e => onUpdateUnitAttribute('move_in_date', e.target.value.trim() || null)}
                className="w-full p-2 text-xs rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900 text-brand-black dark:text-white font-medium outline-none focus:border-primary"
              />
            </div>
          </div>
        </div>

        {/* Layout Attributes Row */}
        <div className="space-y-3 pt-3 border-t border-gray-100 dark:border-gray-800">
          <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400">
            Physical Layout
          </h4>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {/* Bedrooms Dropdown */}
            <div>
              <label className="block text-xs font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">
                Bedrooms
              </label>
              <select
                aria-label="Bedrooms"
                value={activeUnit.bedrooms !== undefined && activeUnit.bedrooms !== null ? String(activeUnit.bedrooms) : ''}
                onChange={e => onUpdateUnitAttribute('bedrooms', e.target.value === '' ? null : Number(e.target.value))}
                className="w-full p-2 text-xs rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900 text-brand-black dark:text-white font-medium outline-none focus:border-primary"
              >
                <option value="">Default ({activeDefaultSet?.bedrooms ?? 2})</option>
                <option value="1">1 Bedroom</option>
                <option value="2">2 Bedrooms</option>
                <option value="3">3 Bedrooms</option>
                <option value="4">4 Bedrooms</option>
                <option value="5">5 Bedrooms</option>
              </select>
            </div>

            {/* Washrooms Dropdown */}
            <div>
              <label className="block text-xs font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">
                Washrooms
              </label>
              <select
                aria-label="Washrooms"
                value={activeUnit.washrooms !== undefined && activeUnit.washrooms !== null ? String(activeUnit.washrooms) : (activeUnit.bathrooms !== undefined && activeUnit.bathrooms !== null ? String(activeUnit.bathrooms) : '')}
                onChange={e => onUpdateUnitAttribute('washrooms', e.target.value === '' ? null : Number(e.target.value))}
                className="w-full p-2 text-xs rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900 text-brand-black dark:text-white font-medium outline-none focus:border-primary"
              >
                <option value="">Default ({activeDefaultSet?.bathrooms ?? 1})</option>
                <option value="1">1 Washroom</option>
                <option value="1.5">1.5 Washrooms</option>
                <option value="2">2 Washrooms</option>
                <option value="2.5">2.5 Washrooms</option>
                <option value="3">3 Washrooms</option>
              </select>
            </div>

            {/* Storeys Dropdown */}
            <div>
              <label className="block text-xs font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">
                Storeys
              </label>
              <select
                aria-label="Storeys"
                value={activeUnit.storeys !== undefined && activeUnit.storeys !== null ? String(activeUnit.storeys) : (activeUnit.stories !== undefined && activeUnit.stories !== null ? String(activeUnit.stories) : '')}
                onChange={e => onUpdateUnitAttribute('storeys', e.target.value === '' ? null : Number(e.target.value))}
                className="w-full p-2 text-xs rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900 text-brand-black dark:text-white font-medium outline-none focus:border-primary"
              >
                <option value="">Default ({activeDefaultSet?.stories ?? 1})</option>
                <option value="1">1 Storey</option>
                <option value="2">2 Storeys</option>
                <option value="3">3 Storeys</option>
              </select>
            </div>

            {/* Washer / Dryer Dropdown */}
            <div>
              <label className="block text-xs font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">
                Washer / Dryer
              </label>
              <select
                aria-label="Washer / Dryer"
                value={activeUnit.washerDryerState || ''}
                onChange={e => onUpdateUnitAttribute('washerDryerState', e.target.value === '' ? null : e.target.value)}
                className="w-full p-2 text-xs rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900 text-brand-black dark:text-white font-medium outline-none focus:border-primary"
              >
                <option value="">Unknown / None</option>
                <option value="building_installed">Building-Installed</option>
                <option value="tenant_owned">Tenant-Owned</option>
                <option value="none">Shared Laundry / None</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs pt-2 border-t border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-1.5 text-text-sub-light dark:text-text-sub-dark">
            <span>Default Set:</span>
            <span className="font-bold text-primary">
              {activeDefaultSet?.name || activeUnit.defaultSetId || 'Inherited from Complex'}
            </span>
          </div>
          <span className="text-xs text-gray-400">
            Changes persist immediately with append-only audit trail.
          </span>
        </div>
      </div>

      {/* Default Set Status Card */}
      <div className="p-4 rounded-2xl bg-white dark:bg-card-dark border border-gray-100 dark:border-gray-800 shadow-sm">
        <div className="flex items-center justify-between text-xs">
          <span className="text-text-sub-light dark:text-text-sub-dark font-medium">Applied Default Set:</span>
          <span className="font-bold text-primary">
            {activeUnit.defaultSetId
              ? defaultSets.find(s => s.id === activeUnit.defaultSetId)?.name || activeUnit.defaultSetId
              : 'Inherited from Complex'}
          </span>
        </div>
        {activeUnit.washerDryerState && (
          <div className="mt-2 text-xs flex items-center justify-between border-t border-gray-100 dark:border-gray-800 pt-2">
            <span className="text-text-sub-light dark:text-text-sub-dark font-medium">Washer / Dryer Status:</span>
            <span className={`font-semibold px-2 py-0.5 rounded-full text-xs border ${
              activeUnit.washerDryerState === 'building_installed'
                ? 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20'
                : activeUnit.washerDryerState === 'tenant_owned'
                ? 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700'
            }`}>
              {activeUnit.washerDryerState === 'building_installed'
                ? 'Building-Installed W/D'
                : activeUnit.washerDryerState === 'tenant_owned'
                ? 'Tenant-Owned W/D'
                : 'No In-Unit W/D'}
            </span>
          </div>
        )}
        <div className="mt-2 text-xs text-text-sub-light dark:text-text-sub-dark flex items-center justify-between border-t border-gray-100 dark:border-gray-800 pt-2">
          <span>{Object.keys(activeUnit.applianceOverrides || {}).length} Unit Override(s)</span>
          <span>{activeUnitAppliances.filter(a => a.isDefault).length} Inherited from Default Set</span>
        </div>
      </div>

      {/* Appliances List */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-text-sub-light dark:text-text-sub-dark">
          Appliances in Unit ({activeUnitAppliances.length})
        </h3>

        <div className="space-y-3">
          {activeUnitAppliances.map(app => (
            <div
              key={app.id || app.type}
              className={`p-4 rounded-2xl bg-white dark:bg-card-dark border shadow-sm ${
                app.isOverride
                  ? 'border-primary/50'
                  : 'border-gray-100 dark:border-gray-800'
              }`}
            >
              <div 
                className="flex items-start justify-between gap-2 mb-2 cursor-pointer group"
                onClick={() => onApplianceClick && onApplianceClick(app.id)}
                role="button"
                tabIndex={0}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 flex items-center justify-center shrink-0 group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                    <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
                      {app.type.includes('FRIDGE')
                        ? 'kitchen'
                        : app.type.includes('STOVE') || app.type.includes('RANGE')
                        ? 'cooking'
                        : app.type.includes('DISHWASHER')
                        ? 'dishwasher_gen'
                        : app.type.includes('WATER_HEATER')
                        ? 'water_heater'
                        : 'home_repair_service'}
                    </span>
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-brand-black dark:text-white group-hover:text-primary transition-colors flex items-center gap-1.5">
                      <span>{app.name || app.type}</span>
                      <span aria-hidden="true" className="material-symbols-outlined text-[15px] opacity-0 group-hover:opacity-100 transition-opacity text-primary">arrow_forward</span>
                    </h4>
                    <p className="text-xs text-text-sub-light dark:text-text-sub-dark">
                      {app.category || 'Appliance'} · {app.type}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {app.status === 'staged' && (
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 flex items-center gap-1">
                      <span aria-hidden="true" className="material-symbols-outlined text-[13px]">pending_actions</span>
                      <span>Staged</span>
                    </span>
                  )}
                  {app.isOverride ? (
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                      Override
                    </span>
                  ) : (
                    <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                      Default
                    </span>
                  )}
                </div>
              </div>

              {/* Specs & Info */}
              <div className="grid grid-cols-2 gap-2 text-xs text-text-sub-light dark:text-text-sub-dark bg-gray-50/80 dark:bg-gray-800/50 p-2.5 rounded-xl border border-gray-100 dark:border-gray-800 mb-3">
                <div>
                  <span className="text-gray-400">Brand:</span> {app.brand || 'Standard / Default'}
                </div>
                <div>
                  <span className="text-gray-400">Model:</span> {app.modelNumber || 'Standard Spec'}
                </div>
                {app.manualUrl && (
                  <div className="col-span-2 flex items-center gap-1.5 pt-1 border-t border-gray-100 dark:border-gray-800">
                    <a
                      href={app.manualUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-primary hover:underline text-xs"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[13px]">menu_book</span>
                      <span>Manufacturer Manual</span>
                      <span aria-hidden="true" className="material-symbols-outlined text-xs">open_in_new</span>
                    </a>
                  </div>
                )}
                {app.notes && (
                  <div className="col-span-2 text-xs italic text-gray-500">
                    {app.notes}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenHistory(app)}
                    className="min-h-[44px] px-3 py-2 text-xs font-semibold rounded-xl bg-primary/10 hover:bg-primary/20 text-primary transition-colors flex items-center gap-1.5"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[16px]">history</span>
                    <span>History</span>
                  </button>
                  {onApplianceClick && (
                    <button
                      type="button"
                      onClick={() => onApplianceClick(app.id)}
                      className="min-h-[44px] px-3 py-2 text-xs font-semibold rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-brand-black dark:text-white transition-colors flex items-center gap-1.5"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">description</span>
                      <span>Specs &amp; Rating Plate</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onOpenOverride(app);
                  }}
                  className="min-h-[44px] px-3 py-2 text-xs font-semibold rounded-xl bg-white dark:bg-card-dark border border-gray-200 dark:border-gray-800 hover:border-primary text-text-main-light dark:text-white transition-colors flex items-center gap-1 shadow-xs"
                 aria-label="Edit">
                  <span aria-hidden="true" className="material-symbols-outlined text-[14px]">edit</span>
                  {app.isOverride ? 'Edit Override' : 'Override'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
