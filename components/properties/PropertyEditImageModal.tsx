import React from 'react';
import { Modal } from '../ui/Modal';
import Button from '../ui/Button';

interface PropertyEditImageModalProps {
  isEditingImage: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  handleFileChange: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  isProcessing: boolean;
  newImageUrl: string;
  setNewImageUrl: React.Dispatch<React.SetStateAction<string>>;
  setIsEditingImage: React.Dispatch<React.SetStateAction<boolean>>;
  handleUpdateImage: () => void;
}

export const PropertyEditImageModal: React.FC<PropertyEditImageModalProps> = ({
  isEditingImage,
  fileInputRef,
  handleFileChange,
  isProcessing,
  newImageUrl,
  setNewImageUrl,
  setIsEditingImage,
  handleUpdateImage,
}) => {
  return (
    <>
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
    </>
  );
};
