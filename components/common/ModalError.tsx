import React from 'react';

interface ModalErrorProps {
  message: string | null;
}

/**
 * Shared inline error banner for modal forms.
 */
export const ModalError: React.FC<ModalErrorProps> = ({ message }) => (
  <>
    {message && (
      <div className="p-3 text-xs bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-300 rounded-xl">{message}</div>
    )}
  </>
);
