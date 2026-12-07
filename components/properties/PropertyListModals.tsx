import React from 'react';
import { Unit, Property, ApplianceDefaultSet, Appliance } from '../../types';
import {
  TRADE_APPLIANCE_TYPES,
  getEditFormFieldsForType,
} from '../../utils/applianceDefaultsUtils';
import { ApplianceHistorySection } from '../appliances/detail/components/ApplianceHistorySection';

interface PropertyListModalsProps {
  overrideModalAppliance: Appliance | null;
  overrideForm: { brand: string; model: string; serial: string; notes: string };
  applySetModalSet: ApplianceDefaultSet | null;
  applyTargetUnitId: string;
  showOverrideWarningModal: boolean;
  pendingApplyData: { unitId: string; defaultSetId: string; overrideCount: number } | null;
  editSetModalSet: ApplianceDefaultSet | null;
  editSetForm: { name: string; bedrooms: number; bathrooms: number; stories: number; notes: string };
  editSpecModalData: { set: ApplianceDefaultSet; applianceIndex: number } | null;
  editSpecForm: { type: string; label: string; model: string; manualUrl: string; fuelType: string; volts: string; capacity: string; btuInput: string; btuOutput: string; filterSize: string; refrigerantType: string; efficiency: string; notes: string; showAllFields: boolean };
  addApplianceModalSet: ApplianceDefaultSet | null;
  selectedAddTradeType: string;
  customAddApplianceLabel: string;
  historyModalAppliance: Appliance | null;
  setOverrideModalAppliance: React.Dispatch<React.SetStateAction<Appliance | null>>;
  setOverrideForm: React.Dispatch<React.SetStateAction<{ brand: string; model: string; serial: string; notes: string }>>;
  setApplySetModalSet: React.Dispatch<React.SetStateAction<ApplianceDefaultSet | null>>;
  setApplyTargetUnitId: React.Dispatch<React.SetStateAction<string>>;
  setShowOverrideWarningModal: React.Dispatch<React.SetStateAction<boolean>>;
  setPendingApplyData: React.Dispatch<React.SetStateAction<{ unitId: string; defaultSetId: string; overrideCount: number } | null>>;
  setEditSetModalSet: React.Dispatch<React.SetStateAction<ApplianceDefaultSet | null>>;
  setEditSetForm: React.Dispatch<React.SetStateAction<{ name: string; bedrooms: number; bathrooms: number; stories: number; notes: string }>>;
  setEditSpecModalData: React.Dispatch<React.SetStateAction<{ set: ApplianceDefaultSet; applianceIndex: number } | null>>;
  setEditSpecForm: React.Dispatch<React.SetStateAction<{ type: string; label: string; model: string; manualUrl: string; fuelType: string; volts: string; capacity: string; btuInput: string; btuOutput: string; filterSize: string; refrigerantType: string; efficiency: string; notes: string; showAllFields: boolean }>>;
  setAddApplianceModalSet: React.Dispatch<React.SetStateAction<ApplianceDefaultSet | null>>;
  setSelectedAddTradeType: React.Dispatch<React.SetStateAction<string>>;
  setCustomAddApplianceLabel: React.Dispatch<React.SetStateAction<string>>;
  setHistoryModalAppliance: React.Dispatch<React.SetStateAction<Appliance | null>>;
  onSaveApplianceOverride: () => void;
  onExecuteApplyDefaultSet: (force?: boolean) => void;
  onConfirmOverwriteApply: () => void;
  onSaveEditSet: () => void;
  onSaveApplianceSpec: () => void;
  onConfirmAddAppliance: () => void;
  units: Unit[];
  properties: Property[];
  activeBuilding: Property | null;
  activeUnit: Unit | null;
  onApplianceClick?: (applianceId: string) => void;
}

export const PropertyListModals: React.FC<PropertyListModalsProps> = ({
  overrideModalAppliance,
  overrideForm,
  applySetModalSet,
  applyTargetUnitId,
  showOverrideWarningModal,
  pendingApplyData,
  editSetModalSet,
  editSetForm,
  editSpecModalData,
  editSpecForm,
  addApplianceModalSet,
  selectedAddTradeType,
  customAddApplianceLabel,
  historyModalAppliance,
  setOverrideModalAppliance,
  setOverrideForm,
  setApplySetModalSet,
  setApplyTargetUnitId,
  setShowOverrideWarningModal,
  setPendingApplyData,
  setEditSetModalSet,
  setEditSetForm,
  setEditSpecModalData,
  setEditSpecForm,
  setAddApplianceModalSet,
  setSelectedAddTradeType,
  setCustomAddApplianceLabel,
  setHistoryModalAppliance,
  onSaveApplianceOverride,
  onExecuteApplyDefaultSet,
  onConfirmOverwriteApply,
  onSaveEditSet,
  onSaveApplianceSpec,
  onConfirmAddAppliance,
  units,
  properties,
  activeBuilding,
  activeUnit,
  onApplianceClick,
}) => {
  return (
    <>
    {/* MODAL 1: APPLIANCE OVERRIDE EDITOR */}
    {overrideModalAppliance && (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <div className="bg-white dark:bg-card-dark rounded-2xl border border-gray-200 dark:border-gray-800 p-6 max-w-md w-full shadow-2xl">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-gray-100 dark:border-gray-800">
            <h3 className="text-sm font-bold text-brand-black dark:text-white">
              Override Appliance ({overrideModalAppliance.type})
            </h3>
            <button
              onClick={() => setOverrideModalAppliance(null)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-white"
             aria-label="Close">
              <span aria-hidden="true" className="material-symbols-outlined">close</span>
            </button>
          </div>

          <p className="text-xs text-text-sub-light dark:text-text-sub-dark mb-4">
            Saving an override stores a specific deviation for this unit. All other appliances remain inherited from the complex default set.
          </p>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">Brand</label>
              <input
                type="text"
                value={overrideForm.brand}
                onChange={e => setOverrideForm(prev => ({ ...prev, brand: e.target.value }))}
                placeholder="e.g. Frigidaire / Whirlpool"
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">Model Number</label>
              <input
                type="text"
                value={overrideForm.model}
                onChange={e => setOverrideForm(prev => ({ ...prev, model: e.target.value }))}
                placeholder="e.g. FFCD2418US3A"
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">Serial Number (Optional)</label>
              <input
                type="text"
                value={overrideForm.serial}
                onChange={e => setOverrideForm(prev => ({ ...prev, serial: e.target.value }))}
                placeholder="Verified serial if known"
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">Notes</label>
              <textarea
                value={overrideForm.notes}
                onChange={e => setOverrideForm(prev => ({ ...prev, notes: e.target.value }))}
                placeholder="e.g. Upgraded stainless replacement"
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary"
                rows={2}
              />
            </div>
          </div>

          <div className="mt-6 pt-3 border-t border-gray-100 dark:border-gray-800 flex gap-2">
            <button
              onClick={() => setOverrideModalAppliance(null)}
              className="flex-1 py-2.5 text-xs font-semibold rounded-xl border border-gray-200 dark:border-gray-800 text-text-main-light dark:text-white hover:bg-gray-50 dark:hover:bg-neutral-800"
            >
              Cancel
            </button>
            <button
              onClick={onSaveApplianceOverride}
              className="flex-1 py-2.5 text-xs font-bold rounded-xl bg-primary text-white hover:bg-primary-hover shadow-xs"
            >
              Save Override
            </button>
          </div>
        </div>
      </div>
    )}

    {/* MODAL 2: APPLY DEFAULT SET TO UNIT */}
    {applySetModalSet && !showOverrideWarningModal && (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <div className="bg-white dark:bg-card-dark rounded-2xl border border-gray-200 dark:border-gray-800 p-6 max-w-md w-full shadow-2xl">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-gray-100 dark:border-gray-800">
            <h3 className="text-sm font-bold text-brand-black dark:text-white">
              Apply Set: {applySetModalSet.name}
            </h3>
            <button
              onClick={() => setApplySetModalSet(null)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-white"
             aria-label="Close">
              <span aria-hidden="true" className="material-symbols-outlined">close</span>
            </button>
          </div>

          <p className="text-xs text-text-sub-light dark:text-text-sub-dark mb-4">
            Select a target unit in the complex to inherit this default appliance set:
          </p>

          <div className="space-y-3 text-xs">
            <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark">Target Unit</label>
            <select
              value={applyTargetUnitId}
              onChange={e => setApplyTargetUnitId(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary"
            >
              {units.map(u => {
                const bld = properties.find(p => p.id === u.buildingId);
                return (
                  <option key={u.id} value={u.id}>
                    {bld?.name} — Unit {u.unitNumber} ({u.unitType || 'Apartment'})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="mt-6 pt-3 border-t border-gray-100 dark:border-gray-800 flex gap-2">
            <button
              onClick={() => setApplySetModalSet(null)}
              className="flex-1 py-2.5 text-xs font-semibold rounded-xl border border-gray-200 dark:border-gray-800 text-text-main-light dark:text-white hover:bg-gray-50 dark:hover:bg-neutral-800"
            >
              Cancel
            </button>
            <button
              onClick={() => onExecuteApplyDefaultSet(false)}
              className="flex-1 py-2.5 text-xs font-bold rounded-xl bg-primary text-white hover:bg-primary-hover shadow-xs"
            >
              Apply Set
            </button>
          </div>
        </div>
      </div>
    )}

    {/* MODAL 3: OVERWRITE WARNING MODAL */}
    {showOverrideWarningModal && pendingApplyData && (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
        <div className="bg-white dark:bg-card-dark rounded-2xl border border-red-500/30 p-6 max-w-md w-full shadow-2xl">
          <div className="flex items-center gap-2 mb-3 text-red-600 dark:text-red-400">
            <span aria-hidden="true" className="material-symbols-outlined text-2xl">warning</span>
            <h3 className="text-sm font-bold">
              Existing Overrides Present
            </h3>
          </div>

          <p className="text-xs text-text-main-light dark:text-text-main-dark mb-3">
            This unit has <strong>{pendingApplyData.overrideCount} custom appliance override(s)</strong>.
            Applying a new default set will overwrite them.
          </p>

          <p className="text-xs text-text-sub-light dark:text-text-sub-dark mb-4">
            Do you want to discard existing overrides and reset the unit completely to this default set?
          </p>

          <div className="flex gap-2 pt-3 border-t border-gray-100 dark:border-gray-800 text-xs">
            <button
              onClick={() => {
                setShowOverrideWarningModal(false);
                setPendingApplyData(null);
              }}
              className="flex-1 py-2.5 font-semibold rounded-xl border border-gray-200 dark:border-gray-800 text-text-main-light dark:text-white"
            >
              Keep Overrides
            </button>
            <button
              onClick={onConfirmOverwriteApply}
              className="flex-1 py-2.5 font-bold rounded-xl bg-red-600 text-white hover:bg-red-700 shadow-xs"
            >
              Overwrite
            </button>
          </div>
        </div>
      </div>
    )}

    {/* MODAL 4: EDIT DEFAULT SET */}
    {editSetModalSet && (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <div className="bg-white dark:bg-card-dark rounded-2xl border border-gray-200 dark:border-gray-800 p-6 max-w-md w-full shadow-2xl">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-gray-100 dark:border-gray-800">
            <h3 className="text-sm font-bold text-brand-black dark:text-white">
              Edit Set: {editSetModalSet.name}
            </h3>
            <button
              onClick={() => setEditSetModalSet(null)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-white"
             aria-label="Close">
              <span aria-hidden="true" className="material-symbols-outlined">close</span>
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">Set Name</label>
              <input
                type="text"
                value={editSetForm.name}
                onChange={e => setEditSetForm(prev => ({ ...prev, name: e.target.value }))}
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">Beds</label>
                <input
                  type="number"
                  value={editSetForm.bedrooms}
                  onChange={e => setEditSetForm(prev => ({ ...prev, bedrooms: Number(e.target.value) }))}
                  className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">Baths</label>
                <input
                  type="number"
                  value={editSetForm.bathrooms}
                  onChange={e => setEditSetForm(prev => ({ ...prev, bathrooms: Number(e.target.value) }))}
                  className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">Stories</label>
                <input
                  type="number"
                  value={editSetForm.stories}
                  onChange={e => setEditSetForm(prev => ({ ...prev, stories: Number(e.target.value) }))}
                  className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">Notes</label>
              <textarea
                value={editSetForm.notes}
                onChange={e => setEditSetForm(prev => ({ ...prev, notes: e.target.value }))}
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary"
                rows={2}
              />
            </div>
          </div>

          <div className="mt-6 pt-3 border-t border-gray-100 dark:border-gray-800 flex gap-2">
            <button
              onClick={() => setEditSetModalSet(null)}
              className="flex-1 py-2.5 text-xs font-semibold rounded-xl border border-gray-200 dark:border-gray-800 text-text-main-light dark:text-white hover:bg-gray-50 dark:hover:bg-neutral-800"
            >
              Cancel
            </button>
            <button
              onClick={onSaveEditSet}
              className="flex-1 py-2.5 text-xs font-bold rounded-xl bg-primary text-white hover:bg-primary-hover shadow-xs"
            >
              Save Changes
            </button>
          </div>
        </div>
      </div>
    )}

    {/* MODAL 5: EDIT APPLIANCE SPECIFICATION */}
    {editSpecModalData && (() => {
      const typeFields = getEditFormFieldsForType(editSpecForm.type, editSpecForm.fuelType);
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-card-dark rounded-2xl border border-gray-200 dark:border-gray-800 p-6 max-w-lg w-full shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-gray-100 dark:border-gray-800">
              <div>
                <h3 className="text-sm font-bold text-brand-black dark:text-white">
                  Edit Appliance Specification
                </h3>
                <p className="text-xs text-text-sub-light dark:text-text-sub-dark mt-0.5">
                  Set: {editSpecModalData.set.name} · {editSpecModalData.set.appliances[editSpecModalData.applianceIndex]?.label || editSpecModalData.set.appliances[editSpecModalData.applianceIndex]?.name}
                </p>
              </div>
              <button
                onClick={() => setEditSpecModalData(null)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-white p-1"
               aria-label="Close">
                <span aria-hidden="true" className="material-symbols-outlined">close</span>
              </button>
            </div>

            <p className="text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 p-2.5 rounded-xl mb-4">
              <strong>Single Editable Source:</strong> Edits to this specification immediately update this default set and propagate by reference to every unit referencing this set.
            </p>

            <div className="space-y-3 text-xs">
              {/* Appliance Label / Description */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">
                    Appliance Label
                  </label>
                  <input
                    type="text"
                    value={editSpecForm.label}
                    onChange={e => setEditSpecForm(prev => ({ ...prev, label: e.target.value }))}
                    placeholder="e.g. Fridge, Gas Furnace, Dishwasher"
                    className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">
                    Trade Type
                  </label>
                  <select
                    value={editSpecForm.type}
                    onChange={e => setEditSpecForm(prev => ({ ...prev, type: e.target.value }))}
                    className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary text-xs"
                  >
                    {TRADE_APPLIANCE_TYPES.map(t => (
                      <option key={t.type} value={t.type}>
                        {t.label} ({t.category})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Model Number */}
              <div>
                <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">
                  Model Number (Verified models only — serial numbers NEVER in defaults)
                </label>
                <input
                  type="text"
                  value={editSpecForm.model}
                  onChange={e => setEditSpecForm(prev => ({ ...prev, model: e.target.value }))}
                  placeholder="e.g. Frigidaire FFCD2418US3A or Carrier 59TP6B"
                  className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary font-mono text-xs"
                />
              </div>

              {/* Manual Link Input */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-text-sub-light dark:text-text-sub-dark">
                    Manual Reference URL (Manufacturer / Spec Sheet)
                  </label>
                  {editSpecForm.manualUrl && (
                    <a
                      href={editSpecForm.manualUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[13px]">open_in_new</span>
                      <span>Test Link</span>
                    </a>
                  )}
                </div>
                <input
                  type="url"
                  value={editSpecForm.manualUrl}
                  onChange={e => setEditSpecForm(prev => ({ ...prev, manualUrl: e.target.value }))}
                  placeholder="e.g. https://www.carrier.com/residential/en/us/manuals/59TP6B.pdf"
                  className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary font-mono text-xs"
                />
                <p className="text-xs text-text-sub-light dark:text-text-sub-dark mt-1">
                  Renders as a direct clickable &quot;Manual&quot; link in view mode for quick field trade reference.
                </p>
              </div>

              {/* Type-Specific Fields */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                {(typeFields.showFuelType || editSpecForm.showAllFields) && (
                  <div>
                    <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">Fuel Type</label>
                    <input
                      type="text"
                      value={editSpecForm.fuelType}
                      onChange={e => setEditSpecForm(prev => ({ ...prev, fuelType: e.target.value }))}
                      placeholder="e.g. Electric, Natural Gas"
                      className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary"
                    />
                  </div>
                )}

                {(typeFields.showVolts || editSpecForm.showAllFields) && (
                  <div>
                    <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">Voltage (Volts)</label>
                    <input
                      type="text"
                      value={editSpecForm.volts}
                      onChange={e => setEditSpecForm(prev => ({ ...prev, volts: e.target.value }))}
                      placeholder="e.g. 120, 240, 208, 24"
                      className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary"
                    />
                  </div>
                )}

                {(typeFields.showCapacity || editSpecForm.showAllFields) && (
                  <div>
                    <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">
                      {typeFields.capacityLabel}
                    </label>
                    <input
                      type="text"
                      value={editSpecForm.capacity}
                      onChange={e => setEditSpecForm(prev => ({ ...prev, capacity: e.target.value }))}
                      placeholder="e.g. 18 cu. ft., 60 Gallons, 2.5 Ton"
                      className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary"
                    />
                  </div>
                )}

                {(typeFields.showBtuInput || editSpecForm.showAllFields) && (
                  <div>
                    <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">
                      {typeFields.btuInputLabel}
                    </label>
                    <input
                      type="text"
                      value={editSpecForm.btuInput}
                      onChange={e => setEditSpecForm(prev => ({ ...prev, btuInput: e.target.value }))}
                      placeholder="e.g. 60,000 BTU, 4500W"
                      className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary"
                    />
                  </div>
                )}

                {(typeFields.showBtuOutput || editSpecForm.showAllFields) && (
                  <div>
                    <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">BTU Output</label>
                    <input
                      type="text"
                      value={editSpecForm.btuOutput}
                      onChange={e => setEditSpecForm(prev => ({ ...prev, btuOutput: e.target.value }))}
                      placeholder="e.g. 48,000 BTU"
                      className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary"
                    />
                  </div>
                )}

                {(typeFields.showFilterSize || editSpecForm.showAllFields) && (
                  <div>
                    <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">Filter Size</label>
                    <input
                      type="text"
                      value={editSpecForm.filterSize}
                      onChange={e => setEditSpecForm(prev => ({ ...prev, filterSize: e.target.value }))}
                      placeholder="e.g. 16x25x1"
                      className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary"
                    />
                  </div>
                )}

                {(typeFields.showRefrigerantType || editSpecForm.showAllFields) && (
                  <div>
                    <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">Refrigerant</label>
                    <input
                      type="text"
                      value={editSpecForm.refrigerantType}
                      onChange={e => setEditSpecForm(prev => ({ ...prev, refrigerantType: e.target.value }))}
                      placeholder="e.g. R-410A, R-32"
                      className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary"
                    />
                  </div>
                )}

                {(typeFields.showEfficiency || editSpecForm.showAllFields) && (
                  <div>
                    <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">Efficiency Rating</label>
                    <input
                      type="text"
                      value={editSpecForm.efficiency}
                      onChange={e => setEditSpecForm(prev => ({ ...prev, efficiency: e.target.value }))}
                      placeholder="e.g. 96% AFUE, 15 SEER2, UEF 0.93"
                      className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary"
                    />
                  </div>
                )}
              </div>

              {/* Toggle All Fields */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setEditSpecForm(prev => ({ ...prev, showAllFields: !prev.showAllFields }))}
                  className="text-xs text-primary hover:underline flex items-center gap-1 font-semibold"
                 aria-label="Icon">
                  <span aria-hidden="true" className="material-symbols-outlined text-[14px]">
                    {editSpecForm.showAllFields ? 'visibility_off' : 'tune'}
                  </span>
                  <span>
                    {editSpecForm.showAllFields ? 'Show standard fields for this type only' : 'Show all trade fields'}
                  </span>
                </button>
              </div>

              <div>
                <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">Specification Notes</label>
                <textarea
                  value={editSpecForm.notes}
                  onChange={e => setEditSpecForm(prev => ({ ...prev, notes: e.target.value }))}
                  placeholder="e.g. Standard field replacement or installation notes"
                  rows={2}
                  className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="mt-6 pt-3 border-t border-gray-100 dark:border-gray-800 flex gap-2">
              <button
                onClick={() => setEditSpecModalData(null)}
                className="flex-1 py-2.5 text-xs font-semibold rounded-xl border border-gray-200 dark:border-gray-800 text-text-main-light dark:text-white hover:bg-gray-50 dark:hover:bg-neutral-800 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={onSaveApplianceSpec}
                className="flex-1 py-2.5 text-xs font-bold rounded-xl bg-primary text-white hover:bg-primary-hover transition-colors shadow-xs"
              >
                Save Spec Changes
              </button>
            </div>
          </div>
        </div>
      );
    })()}

    {/* MODAL 6: ADD APPLIANCE TO DEFAULT SET */}
    {addApplianceModalSet && (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <div className="bg-white dark:bg-card-dark rounded-2xl border border-gray-200 dark:border-gray-800 p-6 max-w-xl w-full shadow-2xl max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-gray-100 dark:border-gray-800">
            <div>
              <h3 className="text-sm font-bold text-brand-black dark:text-white">
                Add Appliance to Default Set
              </h3>
              <p className="text-xs text-text-sub-light dark:text-text-sub-dark mt-0.5">
                Target Set: <strong className="text-brand-black dark:text-white">{addApplianceModalSet.name}</strong>
              </p>
            </div>
            <button
              onClick={() => setAddApplianceModalSet(null)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-white p-1"
             aria-label="Close">
              <span aria-hidden="true" className="material-symbols-outlined">close</span>
            </button>
          </div>

          <p className="text-xs text-text-sub-light dark:text-text-sub-dark mb-4">
            Choose an appliance template from the full trade range. The newly added appliance starts with blank specifications (TODO) and can be immediately configured.
          </p>

          {/* 10 Trade Types Picker Grid */}
          <div className="mb-4">
            <label className="block text-xs font-bold text-brand-black dark:text-white uppercase tracking-wider mb-2">
              Select Trade Type (10 Categories)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
              {TRADE_APPLIANCE_TYPES.map(trade => {
                const isSelected = selectedAddTradeType === trade.type;
                return (
                  <button
                    key={trade.type}
                    type="button"
                    onClick={() => setSelectedAddTradeType(trade.type)}
                    className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                      isSelected
                        ? 'border-primary bg-primary/10 text-primary dark:bg-primary/20 shadow-xs'
                        : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/40 hover:border-gray-300 dark:hover:border-gray-700'
                    }`}
                   aria-label="Icon">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-primary'
                    }`}>
                      <span aria-hidden="true" className="material-symbols-outlined text-[18px]">{trade.icon}</span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-xs text-brand-black dark:text-white truncate">
                          {trade.label}
                        </span>
                      </div>
                      <span className="text-xs text-gray-500 dark:text-gray-400 block line-clamp-1">
                        {trade.description}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Label / Name Input */}
          <div className="space-y-3 text-xs mb-6">
            <div>
              <label className="block font-semibold text-text-sub-light dark:text-text-sub-dark mb-1">
                Custom Label / Name (Optional, defaults to trade name)
              </label>
              <input
                type="text"
                value={customAddApplianceLabel}
                onChange={e => setCustomAddApplianceLabel(e.target.value)}
                placeholder={`e.g. ${TRADE_APPLIANCE_TYPES.find(t => t.type === selectedAddTradeType)?.label || 'Appliance'}`}
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-brand-black dark:text-white outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex gap-2">
            <button
              onClick={() => setAddApplianceModalSet(null)}
              className="flex-1 py-2.5 text-xs font-semibold rounded-xl border border-gray-200 dark:border-gray-800 text-text-main-light dark:text-white hover:bg-gray-50 dark:hover:bg-neutral-800 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={onConfirmAddAppliance}
              className="flex-1 py-2.5 text-xs font-bold rounded-xl bg-primary text-white hover:bg-primary-hover transition-colors shadow-xs flex items-center justify-center gap-1.5"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[15px]">add</span>
              <span>Add &amp; Configure Specs</span>
            </button>
          </div>
        </div>
      </div>
    )}

    {/* MODAL 7: PER-APPLIANCE HISTORY (READ-ONLY V1) */}
    {historyModalAppliance && (
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm"
        onClick={() => setHistoryModalAppliance(null)}
      >
        <div
          className="bg-white dark:bg-card-dark rounded-t-3xl sm:rounded-2xl border border-gray-200 dark:border-gray-800 p-5 sm:p-6 max-w-lg w-full shadow-2xl max-h-[90vh] overflow-y-auto pb-safe"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-3 mb-4 pb-3 border-b border-gray-100 dark:border-gray-800">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-brand-black dark:text-white truncate">
                  {historyModalAppliance.name || historyModalAppliance.type}
                </h3>
                {historyModalAppliance.isOverride ? (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                    Override
                  </span>
                ) : (
                  <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                    Default
                  </span>
                )}
              </div>
              <p className="text-xs text-text-sub-light dark:text-text-sub-dark mt-0.5">
                {[
                  activeBuilding?.name || activeBuilding?.address,
                  activeUnit?.unitNumber ? `Unit ${activeUnit.unitNumber}` : (historyModalAppliance.unitNumber ? `Unit ${historyModalAppliance.unitNumber}` : null),
                  historyModalAppliance.type,
                  historyModalAppliance.brand && historyModalAppliance.brand !== 'Standard / Default' ? historyModalAppliance.brand : null,
                  historyModalAppliance.modelNumber || null
                ].filter(Boolean).join(' · ')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHistoryModalAppliance(null)}
              className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-gray-400 hover:text-gray-600 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              aria-label="Close history"
            >
              <span aria-hidden="true" className="material-symbols-outlined">close</span>
            </button>
          </div>

          <ApplianceHistorySection
            appliance={historyModalAppliance}
            history={historyModalAppliance.maintenanceHistory}
            isReadOnly={true}
          />

          <div className="mt-6 pt-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between gap-2">
            {onApplianceClick && (
              <button
                type="button"
                onClick={() => {
                  const targetId = historyModalAppliance.id;
                  setHistoryModalAppliance(null);
                  onApplianceClick(targetId);
                }}
                className="min-h-[44px] px-3.5 py-2 text-xs font-semibold rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-brand-black dark:text-white transition-colors flex items-center gap-1.5"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">description</span>
                <span>Specs &amp; Rating Plate</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setHistoryModalAppliance(null)}
              className="min-h-[44px] ml-auto px-5 py-2 text-xs font-bold rounded-xl bg-primary text-white hover:bg-primary-hover transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
};
