
import React, { useState, useRef, useCallback } from 'react';
import { useData } from '../../hooks/useData';
import { compressAndUploadImage } from '../../utils/imageUtils';
import { Modal } from '../ui/Modal';
import Button from '../ui/Button';
import { apiClient } from '../../src/api/client';
import { useSWRData } from '../../src/offline/useSWRData';
import type { Stockpile } from '../../types/domain';
import { McKayStorageMenuView } from '../parts/McKayStorageMenuView';
import { resolveBuildingStockpile } from '../../utils/stockpileMatching';
import {
  MOVED_BUILDING_REFERENCES,
  BuildingMoveReference
} from '../../residential_constants';
import { BuildingMoveReferenceSheet } from './BuildingMoveReferenceSheet';
import { PropertyBuildingDetails } from './PropertyBuildingDetails';
import { PropertyInventoryList } from './PropertyInventoryList';
import { PropertyUnitHistory } from './PropertyUnitHistory';
import { PropertyStorageCard } from './PropertyStorageCard';
import { PropertyHouseHeaderCard } from './PropertyHouseHeaderCard';

interface PropertyDetailViewProps {
  propertyId: string;
  onBack: () => void;
  onApplianceClick: (id: string) => void;
  isEditMode: boolean;
  onOpenStockpileInventory?: (stockpileId: number | string) => void;
  onNavigateComplex?: (complexId: string) => void;
  onOpenTicket?: (ticketId: string) => void;
}

const PropertyDetailView: React.FC<PropertyDetailViewProps> = ({
  propertyId,
  onBack,
  onApplianceClick,
  isEditMode,
  onOpenStockpileInventory,
  onNavigateComplex,
  onOpenTicket,
}) => {
  const { getProperty, appliances, updateProperty, units } = useData();
  const [selectedHistoryUnitId, setSelectedHistoryUnitId] = useState<string>('');
  const property = getProperty(propertyId);
  const propertyAppliances = appliances.filter(a => a.propertyId === propertyId);

  const [isEditingImage, setIsEditingImage] = useState(false);
  const [newImageUrl, setNewImageUrl] = useState(property?.imageUrl || '');
  const [isProcessing, setIsProcessing] = useState(false);
  const fetchStockpiles = useCallback(() => apiClient.getStockpiles(), []);
  const { data: cachedStockpiles } = useSWRData<Stockpile[]>('stockpiles', fetchStockpiles);
  const stockpilesList = cachedStockpiles ?? [];
  const [showMcKayMenu, setShowMcKayMenu] = useState(false);
  const [isMoveSheetOpen, setIsMoveSheetOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isPrincessTrio = React.useMemo(() => {
    const pId = String(property?.id || '');
    return pId === 'prop-princess-563' || pId === 'prop-princess-565' || pId === 'prop-princess-567' ||
      pId === '59' || pId === '60' || pId === '61' || property?.name?.includes('Princess');
  }, [property]);

  const resolution = React.useMemo(() => {
    return resolveBuildingStockpile(property, stockpilesList);
  }, [property, stockpilesList]);

  if (!property) return <div>Property Not Found</div>;

  if (showMcKayMenu) {
    return (
      <McKayStorageMenuView
        stockpiles={resolution.mckayStockpiles}
        onSelectStockpile={(stockpileId) => {
          onOpenStockpileInventory?.(stockpileId);
        }}
        onBack={() => setShowMcKayMenu(false)}
      />
    );
  }

  const handleUpdateImage = () => {
    updateProperty({ ...property, imageUrl: newImageUrl });
    setIsEditingImage(false);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        setIsProcessing(true);
        const compressed = await compressAndUploadImage(file, { maxWidth: 1600, quality: 0.7, entityType: 'property', entityId: property.id });
        setNewImageUrl(compressed);
      } catch (err) {
        console.error("Compression failed", err);
        alert("Failed to process image.");
      } finally {
        setIsProcessing(false);
      }
    }
    e.target.value = '';
  };

  return (
    <div className="flex flex-col min-h-screen bg-background-light dark:bg-background-dark pb-24">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-white/90 dark:bg-background-dark/90 backdrop-blur-md border-b border-gray-100 dark:border-gray-800 px-6 py-4 flex items-center justify-between">
        <button
          onClick={onBack}
          className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-brand-black dark:text-white"
         aria-label="Back">
          <span aria-hidden="true" className="material-symbols-outlined">arrow_back_ios_new</span>
        </button>
        <div className="text-center">
          <h1 className="text-lg font-bold text-brand-black dark:text-white">Property Equipment</h1>
        </div>
        <div className="w-10"></div>
      </div>

      <div className="flex-1 px-4 py-6 max-w-lg mx-auto w-full space-y-6">

        <PropertyHouseHeaderCard property={property} isEditMode={isEditMode} isPrincessTrio={isPrincessTrio} resolution={resolution} onOpenStockpileInventory={onOpenStockpileInventory} onEditImage={() => setIsEditingImage(true)} onOpenMoveSheet={() => setIsMoveSheetOpen(true)} onOpenMcKayMenu={() => setShowMcKayMenu(true)} />

        <PropertyStorageCard property={property} resolution={resolution} onOpenStockpileInventory={onOpenStockpileInventory} onOpenMcKayMenu={() => setShowMcKayMenu(true)} />

        {/* Edit Image Modal */}
        {isEditingImage && (
          <Modal onClose={() => setIsEditingImage(false)} title="Update Residence Image">
            <div className="space-y-6">
              <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-6 border-2 border-dashed border-gray-200 dark:border-gray-700 flex flex-col items-center gap-4">
                <input type="file" ref={fileInputRef} accept="image/*" className="hidden" onChange={handleFileChange} />
                <div
                  className="w-20 h-20 rounded-full bg-white dark:bg-card-dark shadow-md flex items-center justify-center cursor-pointer hover:scale-105 transition-transform text-primary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {isProcessing ? (
                    <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    <span aria-hidden="true" className="material-symbols-outlined text-3xl">photo_camera</span>
                  )}
                </div>
                <div className="text-center">
                  <p className="font-bold text-sm text-brand-black dark:text-white">Upload or Capture</p>
                  <p className="text-xs text-text-sub-light dark:text-text-sub-dark mt-1 text-wrap">Select a cover photo for this residence</p>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-brand-black dark:text-white uppercase ml-1">Or paste an Image URL</label>
                <input
                  type="text"
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full bg-white dark:bg-card-dark border border-gray-200 dark:border-gray-700 rounded-xl py-3 px-4 text-brand-black dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-primary/50 outline-none text-sm"
                />
              </div>

              {newImageUrl && (
                <div className="relative aspect-video rounded-xl overflow-hidden border border-gray-100 dark:border-gray-800">
                  <img src={newImageUrl} alt="Preview" className="w-full h-full object-cover" />
                  <button
                    onClick={() => setNewImageUrl('')}
                    className="absolute top-2 right-2 bg-black/50 text-white rounded-full p-1 hover:bg-black/70"
                   aria-label="Close">
                    <span aria-hidden="true" className="material-symbols-outlined text-[16px]">close</span>
                  </button>
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <Button variant="secondary" fullWidth onClick={() => setIsEditingImage(false)}>Cancel</Button>
                <Button variant="primary" fullWidth onClick={handleUpdateImage} disabled={isProcessing}>Save Image</Button>
              </div>
            </div>
          </Modal>
        )}

        <PropertyBuildingDetails property={property} units={units} />

        <PropertyInventoryList property={property} propertyAppliances={propertyAppliances} onApplianceClick={onApplianceClick} />

        <PropertyUnitHistory property={property} units={units} appliances={appliances} selectedHistoryUnitId={selectedHistoryUnitId} onSelectHistoryUnit={(value) => setSelectedHistoryUnitId(value)} onOpenTicket={onOpenTicket} />
      </div>

      {/* Building Move Reference Sheet */}
      <BuildingMoveReferenceSheet
        isOpen={isMoveSheetOpen}
        onClose={() => setIsMoveSheetOpen(false)}
        entries={MOVED_BUILDING_REFERENCES}
        onNavigateComplex={(complexId) => {
          setIsMoveSheetOpen(false);
          if (onNavigateComplex) {
            onNavigateComplex(complexId);
          } else {
            onBack();
          }
        }}
      />
    </div>
  );
};

export default PropertyDetailView;
