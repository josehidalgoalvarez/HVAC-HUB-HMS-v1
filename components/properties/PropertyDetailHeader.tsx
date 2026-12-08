import React from 'react';

interface PropertyDetailHeaderProps {
  onBack: () => void;
}

export const PropertyDetailHeader: React.FC<PropertyDetailHeaderProps> = ({
  onBack,
}) => {
  return (
    <>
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
    </>
  );
};
