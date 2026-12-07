import React from 'react';
import { Property, Appliance } from '../../types';

interface PropertyInventoryListProps {
  property: Property;
  propertyAppliances: Appliance[];
  onApplianceClick: (id: string) => void;
}

export const PropertyInventoryList: React.FC<PropertyInventoryListProps> = ({
  property,
  propertyAppliances,
  onApplianceClick,
}) => {
  return (
    <>
      {/* Inventory List */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xs font-bold text-text-sub-light dark:text-text-sub-dark uppercase tracking-wider">Equipment Inventory</h3>
        </div>

        <div className="space-y-4">
          {propertyAppliances.map(app => (
            <div
              key={app.id}
              className="bg-white dark:bg-card-dark rounded-xl overflow-hidden shadow-sm border-2 border-transparent hover:border-primary/20 transition-all"
            >
              {/* Collapsible Header */}
              <div
                className="p-4 flex items-center gap-4 cursor-pointer border-b border-gray-50 dark:border-gray-800"
                onClick={() => onApplianceClick(app.id)}
              >
                <div className="w-12 h-12 rounded-lg bg-gray-50 dark:bg-gray-700/50 flex items-center justify-center text-primary">
                  <span aria-hidden="true" className="material-symbols-outlined">{
                    app.type === 'Furnace' ? 'local_fire_department' :
                      app.type === 'Heater' ? 'water_drop' :
                        app.type === 'AC' ? 'ac_unit' : 'smart_toy'
                  }</span>
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-bold text-brand-black dark:text-white text-base truncate">{app.name}</h4>
                  <p className="text-xs text-text-sub-light dark:text-text-sub-dark truncate">
                    {[
                      property?.address,
                      app.unitNumber ? `Unit ${app.unitNumber}` : null,
                      app.room || app.specs?.room || app.specs?.location || 'Mech Room'
                    ].filter(Boolean).join(' · ')}
                    {' • '}
                    <span className="capitalize">{(app.status || 'operational').replace('_', ' ')}</span>
                  </p>
                </div>
                <span aria-hidden="true" className="material-symbols-outlined text-gray-400">expand_less</span>
              </div>

              {/* Expanded Details Preview */}
              <div className="p-4 bg-gray-50/50 dark:bg-gray-800/30">
                <div className="grid grid-cols-2 gap-y-4 gap-x-2 mb-4">
                  <div>
                    <p className="text-xs text-gray-400 uppercase font-bold">Model Number</p>
                    <p className="text-sm font-bold text-brand-black dark:text-white truncate">{app.modelNumber || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 uppercase font-bold">Serial Number</p>
                    <p className="text-sm font-bold text-brand-black dark:text-white truncate">{app.serialNumber || 'N/A'}</p>
                  </div>
                    <p className="text-xs text-gray-400 uppercase font-bold">Location</p>
                    <p className="text-sm font-bold text-brand-black dark:text-white truncate">
                      {[
                        property?.address,
                        app.unitNumber ? `Unit ${app.unitNumber}` : null,
                        app.room || app.specs?.room || app.specs?.location || 'Basement'
                      ].filter(Boolean).join(' · ')}
                    </p>
                  <div>
                    <p className="text-xs text-gray-400 uppercase font-bold">Install Date</p>
                    <p className="text-sm font-bold text-brand-black dark:text-white truncate">{app.specs?.installDate || 'N/A'}</p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => onApplianceClick(app.id)}
                    className="w-full py-2.5 bg-white dark:bg-card-dark border border-gray-200 dark:border-gray-600 rounded-lg text-xs font-bold text-brand-black dark:text-white flex items-center justify-center gap-2 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[16px]">photo_camera</span>
                    Rating Plate &amp; Specs
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
};
