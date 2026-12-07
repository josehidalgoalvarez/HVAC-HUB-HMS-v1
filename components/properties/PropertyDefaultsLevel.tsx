import React from 'react';
import { ApplianceDefaultSet } from '../../types';
import type { Complex } from '../../types/domain';
import { getVisibleSpecFields } from '../../utils/applianceDefaultsUtils';

interface PropertyDefaultsLevelProps {
  selectedComplexId: string | null;
  complexes: Complex[];
  defaultSets: ApplianceDefaultSet[];
  groupedDefaultSets: { id: string; title: string; subtitle: string; icon: string; sets: ApplianceDefaultSet[] }[];
  defaultsSectionFilter: string;
  expandedSetIds: Set<string>;
  expandedApplianceKeys: Set<string>;
  setDefaultsSectionFilter: (filter: string) => void;
  onNavComplex: (complexId: string) => void;
  onNavRoot: () => void;
  onExpandAllSets: () => void;
  onCollapseAllSets: () => void;
  onToggleSetExpanded: (setId: string) => void;
  onToggleApplianceExpanded: (key: string) => void;
  onStartAddAppliance: (set: ApplianceDefaultSet) => void;
  onStartEditSet: (set: ApplianceDefaultSet) => void;
  onStartApplyDefaultSet: (set: ApplianceDefaultSet) => void;
  onStartEditApplianceSpec: (set: ApplianceDefaultSet, applianceIndex: number) => void;
  onRemoveApplianceFromSet: (set: ApplianceDefaultSet, applianceIndex: number) => void;
  getApplianceIcon: (type: string) => string;
}

export const PropertyDefaultsLevel: React.FC<PropertyDefaultsLevelProps> = ({
  selectedComplexId,
  complexes,
  defaultSets,
  groupedDefaultSets,
  defaultsSectionFilter,
  expandedSetIds,
  expandedApplianceKeys,
  setDefaultsSectionFilter,
  onNavComplex,
  onNavRoot,
  onExpandAllSets,
  onCollapseAllSets,
  onToggleSetExpanded,
  onToggleApplianceExpanded,
  onStartAddAppliance,
  onStartEditSet,
  onStartApplyDefaultSet,
  onStartEditApplianceSpec,
  onRemoveApplianceFromSet,
  getApplianceIcon,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 pb-4 border-b border-gray-100 dark:border-gray-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => (selectedComplexId ? onNavComplex(selectedComplexId) : onNavRoot())}
              className="p-2 rounded-xl border border-gray-200 dark:border-gray-800 hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors"
              title="Back to navigation"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">arrow_back</span>
            </button>
            <div>
              <h2 className="text-lg font-bold text-brand-black dark:text-white flex items-center gap-2">
                <span>{selectedComplexId && selectedComplexId !== 'ungrouped' ? `${complexes.find(c => c.id === selectedComplexId)?.name || 'Complex'} Appliances` : 'Appliance Defaults Library'}</span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                  {defaultsSectionFilter === 'all' ? defaultSets.length : (groupedDefaultSets.find(g => g.id === defaultsSectionFilter)?.sets.length ?? defaultSets.length)} Sets
                </span>
              </h2>
              <p className="text-xs text-text-sub-light dark:text-text-sub-dark mt-0.5">
                Standard specifications inherited by reference across all units. Edits propagate automatically.
              </p>
            </div>
          </div>

          {/* Accordion Expand / Collapse All Controls */}
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              onClick={onExpandAllSets}
              className="px-2.5 py-1.5 text-xs font-semibold rounded-xl border border-gray-200 dark:border-gray-800 hover:bg-gray-100 dark:hover:bg-neutral-800 text-text-sub-light dark:text-text-sub-dark hover:text-primary transition-colors flex items-center gap-1.5"
              title="Expand all specification sets and appliances"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[15px]">unfold_more</span>
              <span>Expand All</span>
            </button>
            <button
              onClick={onCollapseAllSets}
              className="px-2.5 py-1.5 text-xs font-semibold rounded-xl border border-gray-200 dark:border-gray-800 hover:bg-gray-100 dark:hover:bg-neutral-800 text-text-sub-light dark:text-text-sub-dark hover:text-primary transition-colors flex items-center gap-1.5"
              title="Collapse all specification sets"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[15px]">unfold_less</span>
              <span>Collapse All</span>
            </button>
          </div>
        </div>

        {/* Section Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          <button
            onClick={() => setDefaultsSectionFilter('all')}
            className={`px-3 py-1.5 rounded-xl font-semibold whitespace-nowrap transition-colors ${
              defaultsSectionFilter === 'all'
                ? 'bg-primary text-white shadow-xs'
                : 'bg-white dark:bg-card-dark border border-gray-200 dark:border-gray-800 text-text-sub-light dark:text-text-sub-dark hover:text-primary'
            }`}
          >
            All Sections ({defaultSets.length})
          </button>
          {groupedDefaultSets.map(group => (
            <button
              key={group.id}
              onClick={() => setDefaultsSectionFilter(group.id)}
              className={`px-3 py-1.5 rounded-xl font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                defaultsSectionFilter === group.id
                  ? 'bg-primary text-white shadow-xs'
                  : 'bg-white dark:bg-card-dark border border-gray-200 dark:border-gray-800 text-text-sub-light dark:text-text-sub-dark hover:text-primary'
              }`}
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[15px]">{group.icon}</span>
              <span>{group.title.split(' (')[0]}</span>
              <span className="text-xs opacity-75">({group.sets.length})</span>
            </button>
          ))}
        </div>
      </div>

      {/* Grouped Default Sets */}
      <div className="space-y-8">
        {groupedDefaultSets
          .filter(group => defaultsSectionFilter === 'all' || group.id === defaultsSectionFilter)
          .map(group => (
            <div key={group.id} className="space-y-4">
              <div className="flex items-center justify-between pb-1 border-b border-gray-200/60 dark:border-gray-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <span aria-hidden="true" className="material-symbols-outlined text-[18px]">{group.icon}</span>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-brand-black dark:text-white">
                      {group.title}
                    </h3>
                    <p className="text-xs text-text-sub-light dark:text-text-sub-dark">
                      {group.subtitle}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
                  {group.sets.length} {group.sets.length === 1 ? 'Specification Set' : 'Specification Sets'}
                </span>
              </div>

              <div className="space-y-4">
                {group.sets.map(set => {
                  const isSetExpanded = expandedSetIds.has(set.id);
                  return (
                    <div
                      key={set.id}
                      className={`rounded-2xl bg-white dark:bg-card-dark border transition-all ${
                        isSetExpanded
                          ? 'border-primary/50 dark:border-primary/40 shadow-sm'
                          : 'border-gray-200/80 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700'
                      }`}
                    >
                      {/* Set Header - Accordion Toggle */}
                      <div
                        onClick={() => onToggleSetExpanded(set.id)}
                        className="p-4 sm:p-5 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 select-none"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <button
                            type="button"
                            className="mt-0.5 w-7 h-7 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-primary/10 hover:text-primary text-gray-500 flex items-center justify-center shrink-0 transition-transform duration-200"
                            aria-label={isSetExpanded ? 'Collapse set' : 'Expand set'}
                          >
                            <span aria-hidden="true" className={`material-symbols-outlined text-[20px] transition-transform duration-200 ${
                                isSetExpanded ? 'rotate-180' : ''
                              }`}
                            >
                              expand_more
                            </span>
                          </button>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-base font-bold text-brand-black dark:text-white truncate">
                                {set.name}
                              </h4>
                              {set.isDefault && (
                                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary shrink-0">
                                  Primary Default
                                </span>
                              )}
                              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 capitalize shrink-0">
                                {set.unitType}
                              </span>
                              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-300 shrink-0">
                                {set.appliances.length} {set.appliances.length === 1 ? 'Appliance' : 'Appliances'}
                              </span>
                            </div>

                            {/* Scannable layout summary row */}
                            <p className="text-xs text-text-sub-light dark:text-text-sub-dark mt-1 flex flex-wrap items-center gap-1.5">
                              <span>{set.bedrooms ?? 2} Bed</span>
                              <span>·</span>
                              <span>{set.washrooms ?? set.bathrooms ?? 1} Washroom</span>
                              <span>·</span>
                              <span>{set.storeys ?? set.stories ?? 1} Storey{((set.storeys ?? set.stories ?? 1) > 1) ? 's' : ''}</span>
                              <span>·</span>
                              <span className="font-medium text-brand-black dark:text-white">
                                {set.hasUnitWaterHeater ? 'Dedicated Tank' : 'Building Mechanical Room'}
                              </span>
                            </p>

                            {/* Quick preview badges when collapsed so user can scan appliances without scrolling */}
                            {!isSetExpanded && (
                              <div className="flex flex-wrap items-center gap-1.5 mt-2.5 pt-2 border-t border-gray-100 dark:border-gray-800/60">
                                {set.appliances.map((app, aIdx) => (
                                  <span
                                    key={aIdx}
                                    className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-md bg-gray-50 dark:bg-gray-800/80 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700/60"
                                  >
                                    <span aria-hidden="true" className="material-symbols-outlined text-[13px] text-primary">
                                      {getApplianceIcon(app.type || app.name)}
                                    </span>
                                    <span>{app.label || app.name.replace(' (default)', '')}</span>
                                    {(app.model || app.specs?.model) && (
                                      <span className="text-xs text-emerald-600 dark:text-emerald-400 font-mono">
                                        ({app.model || app.specs?.model})
                                      </span>
                                    )}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Action Buttons in Set Header */}
                        <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              onStartAddAppliance(set);
                            }}
                            className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-primary/10 text-primary hover:bg-primary hover:text-white transition-colors flex items-center gap-1"
                            title="Add an appliance to this default set"
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[15px]">add</span>
                            <span>Add Appliance</span>
                          </button>
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              onStartEditSet(set);
                            }}
                            className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-white dark:bg-card-dark border border-gray-200 dark:border-gray-800 hover:border-primary transition-colors flex items-center gap-1.5"
                            title="Edit set layout metadata"
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[15px]">edit</span>
                            <span className="hidden md:inline">Edit Set</span>
                          </button>
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              onStartApplyDefaultSet(set);
                            }}
                            className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-primary text-white hover:bg-primary-hover transition-colors shadow-xs flex items-center gap-1.5"
                            title="Apply this default template to a unit"
                          >
                            <span aria-hidden="true" className="material-symbols-outlined text-[15px]">input</span>
                            <span className="hidden md:inline">Apply to Unit</span>
                          </button>
                        </div>
                      </div>

                      {/* Expanded Set Content */}
                      {isSetExpanded && (
                        <div className="px-4 pb-5 sm:px-5 sm:pb-5 pt-0 space-y-4 border-t border-gray-100 dark:border-gray-800">
                          {/* Layout Summary Grid */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs p-3 rounded-xl bg-gray-50/70 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800 mt-4">
                            <div>
                              <span className="text-gray-400 block text-xs uppercase font-semibold">Bedrooms</span>
                              <span className="font-semibold">{set.bedrooms ?? 2} <span className="text-xs text-gray-400 font-normal">(overridable per unit)</span></span>
                            </div>
                            <div>
                              <span className="text-gray-400 block text-xs uppercase font-semibold">Washrooms</span>
                              <span className="font-semibold">{set.washrooms ?? set.bathrooms ?? 1}</span>
                            </div>
                            <div>
                              <span className="text-gray-400 block text-xs uppercase font-semibold">Storeys (Floors)</span>
                              <span className="font-semibold">{set.storeys ?? set.stories ?? 1}</span>
                            </div>
                            <div>
                              <span className="text-gray-400 block text-xs uppercase font-semibold">Water Heater Node</span>
                              <span className="font-semibold">{set.hasUnitWaterHeater ? 'In-Unit Tank' : 'Shared / Central'}</span>
                            </div>
                          </div>

                          {set.notes && (
                            <p className="text-xs italic text-gray-500 bg-gray-50/50 dark:bg-gray-900/30 p-2.5 rounded-lg border border-gray-100 dark:border-gray-800">
                              Set Notes: {set.notes}
                            </p>
                          )}

                          {/* Appliances Accordion Section */}
                          <div className="space-y-3 pt-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-brand-black dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                                <span aria-hidden="true" className="material-symbols-outlined text-primary text-[16px]">tune</span>
                                <span>Standard Appliances &amp; Specifications ({set.appliances.length})</span>
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => onStartAddAppliance(set)}
                                  className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-primary/10 text-primary hover:bg-primary hover:text-white transition-colors flex items-center gap-1"
                                >
                                  <span aria-hidden="true" className="material-symbols-outlined text-[14px]">add</span>
                                  <span>Add Appliance</span>
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 gap-2.5">
                              {set.appliances.map((appItem, idx) => {
                                const appKey = `${set.id}_${idx}`;
                                const isAppExpanded = expandedApplianceKeys.has(appKey);
                                const appModel = appItem.model || appItem.specs?.model;
                                const manualUrl = appItem.manualUrl || appItem.specs?.manualUrl;
                                const iconName = getApplianceIcon(appItem.type || appItem.name);
                                const visibleSpecs = getVisibleSpecFields(appItem);

                                return (
                                  <div
                                    key={idx}
                                    className={`rounded-xl border transition-all ${
                                      isAppExpanded
                                        ? 'border-primary/40 dark:border-primary/40 bg-white dark:bg-gray-900/60 shadow-xs'
                                        : 'border-gray-200/70 dark:border-gray-800 bg-white dark:bg-gray-900/30 hover:border-gray-300 dark:hover:border-gray-700'
                                    }`}
                                  >
                                    {/* Appliance Accordion Row / Header */}
                                    <div
                                      onClick={() => onToggleApplianceExpanded(appKey)}
                                      className="p-3 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2 select-none"
                                    >
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <button
                                          type="button"
                                          className="w-6 h-6 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-500 flex items-center justify-center shrink-0"
                                          aria-label={isAppExpanded ? 'Collapse specs' : 'Expand specs'}
                                        >
                                          <span aria-hidden="true" className={`material-symbols-outlined text-[16px] transition-transform duration-200 ${
                                              isAppExpanded ? 'rotate-180' : ''
                                            }`}
                                          >
                                            expand_more
                                          </span>
                                        </button>
                                        <div className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-gray-800 text-primary flex items-center justify-center shrink-0">
                                          <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
                                            {iconName}
                                          </span>
                                        </div>
                                        <div className="min-w-0">
                                          <div className="flex items-center gap-2 flex-wrap">
                                            <h5 className="font-bold text-xs sm:text-sm text-brand-black dark:text-white truncate">
                                              {appItem.label || appItem.name}
                                            </h5>
                                            <span className="text-xs font-semibold px-1.5 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500 uppercase shrink-0">
                                              {appItem.category}
                                            </span>
                                            <span className="text-xs text-text-sub-light dark:text-text-sub-dark shrink-0">
                                              ({appItem.type || 'Standard'})
                                            </span>
                                          </div>
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                                        {/* Model Badge */}
                                        {appModel ? (
                                          <span className="px-2 py-0.5 text-xs font-mono font-bold rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-1">
                                            <span aria-hidden="true" className="material-symbols-outlined text-[12px]">verified</span>
                                            <span>{appModel}</span>
                                          </span>
                                        ) : (
                                          <span className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800/60 font-medium">
                                            Specs Pending
                                          </span>
                                        )}

                                        {/* Manual Link in View Mode */}
                                        {manualUrl && (
                                          <a
                                            href={manualUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            onClick={e => e.stopPropagation()}
                                            className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 hover:underline"
                                            title="Open manufacturer manual"
                                          >
                                            <span aria-hidden="true" className="material-symbols-outlined text-[12px]">menu_book</span>
                                            <span>Manual</span>
                                            <span aria-hidden="true" className="material-symbols-outlined text-xs">open_in_new</span>
                                          </a>
                                        )}

                                        {/* Edit Spec Button */}
                                        <button
                                          type="button"
                                          onClick={e => {
                                            e.stopPropagation();
                                            onStartEditApplianceSpec(set, idx);
                                          }}
                                          className="px-2 py-1 text-xs font-semibold rounded-lg bg-gray-50 hover:bg-primary/10 hover:text-primary dark:bg-gray-800 dark:hover:bg-primary/20 border border-gray-200 dark:border-gray-700 transition-colors flex items-center gap-1"
                                          title="Edit specification for this default set"
                                        >
                                          <span aria-hidden="true" className="material-symbols-outlined text-[13px]">edit</span>
                                          <span>Edit</span>
                                        </button>

                                        {/* Remove from set button */}
                                        <button
                                          type="button"
                                          onClick={e => {
                                            e.stopPropagation();
                                            onRemoveApplianceFromSet(set, idx);
                                          }}
                                          className="p-1 rounded-lg hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 text-gray-400 transition-colors"
                                          title="Remove appliance from set"
                                        >
                                          <span aria-hidden="true" className="material-symbols-outlined text-[15px]">delete</span>
                                        </button>
                                      </div>
                                    </div>

                                    {/* EXPANDED SPECIFICATION VIEW */}
                                    {isAppExpanded && (
                                      <div className="px-3 pb-3 pt-2 border-t border-gray-100 dark:border-gray-800/80">
                                        {visibleSpecs.length === 0 ? (
                                          <div className="py-2 text-center text-xs text-gray-400 italic">
                                            No specifications entered yet (TODO). Click &quot;Edit&quot; to define model and specs.
                                          </div>
                                        ) : (
                                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                                            {visibleSpecs.map(field => (
                                              <div
                                                key={field.key}
                                                className={field.key === 'notes' ? 'col-span-2 sm:col-span-4' : ''}
                                              >
                                                <span className="text-gray-400 block text-xs uppercase font-semibold">
                                                  {field.label}
                                                </span>
                                                {field.isUrl ? (
                                                  <a
                                                    href={field.value}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1 font-semibold text-primary hover:underline mt-0.5"
                                                  >
                                                    <span aria-hidden="true" className="material-symbols-outlined text-[13px]">menu_book</span>
                                                    <span>Manual Reference</span>
                                                    <span aria-hidden="true" className="material-symbols-outlined text-xs">open_in_new</span>
                                                  </a>
                                                ) : (
                                                  <span className="font-medium text-brand-black dark:text-white block mt-0.5">
                                                    {field.value}
                                                  </span>
                                                )}
                                              </div>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
      </div>
    </div>
  );
};
