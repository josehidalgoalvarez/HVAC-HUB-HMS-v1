import React from 'react';
import { Property, Unit } from '../../types';
import type { Complex } from '../../types/domain';

export type ComplexCard = Complex & { buildings: Property[] };

interface PropertyRootLevelProps {
  propertiesCount: number;
  complexCards: ComplexCard[];
  ungroupedProperties: Property[];
  units: Unit[];
  isEditMode: boolean;
  onAddProperty: () => void;
  onNavComplex: (complexId: string) => void;
  onNavDefaults: () => void;
}

export const PropertyRootLevel: React.FC<PropertyRootLevelProps> = ({
  propertiesCount,
  complexCards,
  ungroupedProperties,
  units,
  isEditMode,
  onAddProperty,
  onNavComplex,
  onNavDefaults,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800">
        <div className="flex items-center gap-2 border-l-4 border-primary pl-2.5 py-0.5">
          <span aria-hidden="true" className="material-symbols-outlined text-primary text-xl">domain</span>
          <h1 className="text-sm font-bold uppercase tracking-wider text-text-sub-light dark:text-text-sub-dark">
            Portfolio ({propertiesCount} Total Buildings)
          </h1>
        </div>
        <button
          onClick={() => onNavDefaults()}
          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-white dark:bg-card-dark border border-gray-200 dark:border-gray-800 text-text-main-light dark:text-white hover:border-primary/40 hover:text-primary shadow-xs transition-colors"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[16px]">tune</span>
          Default Sets
        </button>
      </div>

      {/* 8 Defined Complexes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {complexCards.map(c => {
          const isBD = c.slug === 'bd';
          const isElm = c.slug === 'elm-colborne';

          return (
            <div
              key={c.id}
              onClick={() => onNavComplex(c.id)}
              className="group rounded-2xl bg-white dark:bg-card-dark border border-gray-100 dark:border-gray-800 p-5 shadow-sm hover:shadow-md hover:border-primary/40 transition-all cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <span aria-hidden="true" className="material-symbols-outlined text-[22px]">apartment</span>
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-brand-black dark:text-white group-hover:text-primary transition-colors">
                        {c.name}
                      </h2>
                      <p className="text-xs text-text-sub-light dark:text-text-sub-dark line-clamp-1">
                        {c.notes || `${c.buildings.length} Buildings`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                      {c.buildings.length} Buildings
                    </span>
                    <span aria-hidden="true" className="material-symbols-outlined text-gray-400 group-hover:text-primary group-hover:translate-x-0.5 transition-all text-xl">
                      chevron_right
                    </span>
                  </div>
                </div>

                {/* Preserved Note Callouts */}
                {isBD && (
                  <div className="mt-3 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-xs flex items-center gap-2">
                    <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-amber-600 shrink-0">inventory_2</span>
                    <span className="font-medium">511 Days Rd: Central Storage Building</span>
                  </div>
                )}

                {isElm && (
                  <div className="mt-3 p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-700 dark:text-blue-300 text-xs flex items-center gap-2">
                    <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-blue-600 shrink-0">tag</span>
                    <span className="font-medium">18 Elm base units 101–414 (standard numbering)</span>
                  </div>
                )}
              </div>

              <div className="pt-3 mt-4 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs text-text-sub-light dark:text-text-sub-dark">
                <span>
                  {c.buildings.reduce((acc, b) => acc + units.filter(u => u.buildingId === b.id).length, 0)} Configured Units
                </span>
                <span className="text-primary font-semibold flex items-center gap-0.5 text-xs">
                  View Complex <span aria-hidden="true" className="material-symbols-outlined text-[14px]">arrow_forward</span>
                </span>
              </div>
            </div>
          );
        })}

        {/* UNGROUPED CARD (Singles & Office Only) */}
        <div
          onClick={() => onNavComplex('ungrouped')}
          className="group rounded-2xl bg-white dark:bg-card-dark border border-gray-100 dark:border-gray-800 p-5 shadow-sm hover:shadow-md hover:border-primary/40 transition-all cursor-pointer flex flex-col justify-between md:col-span-2"
        >
          <div>
            <div className="flex items-start justify-between gap-3 mb-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 flex items-center justify-center shrink-0">
                  <span aria-hidden="true" className="material-symbols-outlined text-[22px]">home_work</span>
                </div>
                <div>
                  <h2 className="text-base font-bold text-brand-black dark:text-white group-hover:text-primary transition-colors">
                    Ungrouped
                  </h2>
                  <p className="text-xs text-text-sub-light dark:text-text-sub-dark">
                    Single rental homes, commercial storefronts, and office
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                  {ungroupedProperties.length} Properties
                </span>
                <span aria-hidden="true" className="material-symbols-outlined text-gray-400 group-hover:text-primary group-hover:translate-x-0.5 transition-all text-xl">
                  chevron_right
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 mt-4 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs text-text-sub-light dark:text-text-sub-dark">
            <span>{ungroupedProperties.length} Properties</span>
            <span className="text-primary font-semibold flex items-center gap-0.5 text-xs">
              Browse Ungrouped <span aria-hidden="true" className="material-symbols-outlined text-[14px]">arrow_forward</span>
            </span>
          </div>
        </div>
      </div>

      {/* Add Property Button (Edit Mode Only) */}
      {isEditMode && (
        <div
          onClick={onAddProperty}
          className="p-5 rounded-2xl border border-dashed border-gray-200 dark:border-gray-800 text-center hover:border-primary cursor-pointer transition-colors"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-2xl text-primary mb-1">add_location_alt</span>
          <p className="text-xs font-bold uppercase text-primary">Add New Property to Portfolio</p>
        </div>
      )}
    </div>
  );
};
