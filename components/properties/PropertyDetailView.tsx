
import React, { useState, useRef, useCallback } from 'react';
import { useData } from '../../hooks/useData';
import { compressAndUploadImage } from '../../utils/imageUtils';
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
import { PropertyEditImageModal } from './PropertyEditImageModal';
import { PropertyDetailHeader } from './PropertyDetailHeader';

interface PropertyDetailViewProps {
  propertyId: string;
  onBack: () => void;
  onApplianceClick: (id: string) => void;
  isEditMode: boolean;
  readOnly?: boolean;
  onOpenStockpileInventory?: (stockpileId: number | string) => void;
  onNavigateComplex?: (complexId: string) => void;
  onOpenTicket?: (ticketId: string) => void;
}

const PropertyDetailView: React.FC<PropertyDetailViewProps> = ({
  propertyId,
  onBack,
  onApplianceClick,
  isEditMode,
  readOnly = false,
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
      <PropertyDetailHeader onBack={onBack} />

      <div className="flex-1 px-4 py-6 max-w-lg mx-auto w-full space-y-6">

        <PropertyHouseHeaderCard property={property} isEditMode={isEditMode} isPrincessTrio={isPrincessTrio} resolution={resolution} onOpenStockpileInventory={onOpenStockpileInventory} onEditImage={() => setIsEditingImage(true)} onOpenMoveSheet={() => setIsMoveSheetOpen(true)} onOpenMcKayMenu={() => setShowMcKayMenu(true)} />

        <PropertyStorageCard property={property} resolution={resolution} onOpenStockpileInventory={onOpenStockpileInventory} onOpenMcKayMenu={() => setShowMcKayMenu(true)} />

        {!readOnly && (
          <PropertyEditImageModal isEditingImage={isEditingImage} fileInputRef={fileInputRef} handleFileChange={handleFileChange} isProcessing={isProcessing} newImageUrl={newImageUrl} setNewImageUrl={setNewImageUrl} setIsEditingImage={setIsEditingImage} handleUpdateImage={handleUpdateImage} />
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
