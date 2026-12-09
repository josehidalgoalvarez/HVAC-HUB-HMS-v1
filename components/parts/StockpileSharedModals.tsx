import React from 'react';
import { StockTransferModal } from './StockTransferModal';
import { LogPartUseModal, type LogPartUseResult } from './LogPartUseModal';
import { AddPartModal } from './AddPartModal';
import type { UseModalStateResult } from '../../hooks/useModalState';
import type { PartRecord, Stockpile } from '../../types/domain';

interface StockpileSharedModalsProps {
  transferModal: UseModalStateResult;
  addPartModal: UseModalStateResult;
  activePartForUsage: PartRecord | null;
  initialUsageMode: 'use' | 'restock';
  allParts: PartRecord[];
  allStockpiles: Stockpile[];
  stockpileId: number | string;
  onTransferSuccess: () => Promise<void>;
  onAddPartSuccess: (newPart: PartRecord) => Promise<void>;
  onUsePartSuccess: (result: LogPartUseResult) => Promise<void>;
  onCloseUsage: () => void;
}

export const StockpileSharedModals: React.FC<StockpileSharedModalsProps> = ({
  transferModal,
  addPartModal,
  activePartForUsage,
  initialUsageMode,
  allParts,
  allStockpiles,
  stockpileId,
  onTransferSuccess,
  onAddPartSuccess,
  onUsePartSuccess,
  onCloseUsage,
}) => {
  return (
    <>
      {transferModal.isOpen && (
        <StockTransferModal
          isOpen={transferModal.isOpen}
          parts={allParts}
          stockpiles={allStockpiles}
          initialSourceStockpileId={stockpileId}
          onClose={transferModal.close}
          onSuccess={onTransferSuccess}
        />
      )}

      {addPartModal.isOpen && (
        <AddPartModal
          isOpen={addPartModal.isOpen}
          stockpiles={allStockpiles}
          initialStockpileId={stockpileId}
          onClose={addPartModal.close}
          onSuccess={onAddPartSuccess}
        />
      )}

      {activePartForUsage && (
        <LogPartUseModal
          part={activePartForUsage}
          stockpiles={allStockpiles}
          initialMode={initialUsageMode}
          initialStockpileId={stockpileId}
          onClose={onCloseUsage}
          onSuccess={onUsePartSuccess}
        />
      )}
    </>
  );
};
