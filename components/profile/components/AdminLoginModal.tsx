import React, { useState } from 'react';
import { Modal } from '../../ui/Modal';
import { ModalError } from '../../common/ModalError';
import { useModalState } from '../../../hooks/useModalState';

import { apiClient } from '../../../src/api/client';

interface AdminLoginModalProps {
    onClose: () => void;
    onSuccess: () => void;
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({ onClose, onSuccess }) => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const modalState = useModalState();

    const handleLoginSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        modalState.setError(null);

        const useApi = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_USE_API === 'true');

        if (useApi) {
            await modalState.submit(async () => {
                const email = username.includes('@') ? username : `${username}@hvachome.local`;
                const loginResult = await apiClient.login(email, password);
                if (loginResult && loginResult.token) {
                    // Verify round-trip to GET /api/tickets
                    await apiClient.getTickets();
                    onSuccess();
                    setUsername('');
                    setPassword('');
                    alert(`Logged in as ${loginResult.user.name} (${loginResult.user.role}).`);
                }
            }, 'Login failed');
            return;
        }

        // Offline / v1 local fallback
        if ((username === 'tech1' && password === 'tech1') || (username === 'tech' && password === 'tech')) {
            onSuccess();
            setUsername('');
            setPassword('');
            modalState.setError(null);
            alert("Edit mode enabled.");
        } else {
            modalState.setError('Invalid username or password.');
        }
    };

    return (
        <Modal title="Admin Access" onClose={onClose} className="max-w-xs" zIndexClass="z-[80]">
            <div className="flex flex-col items-center mb-6">
                <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary mb-3">
                    <span aria-hidden="true" className="material-symbols-outlined text-[24px]">lock</span>
                </div>
                <h3 className="text-xl font-bold text-brand-black dark:text-white">Admin Access</h3>
                <p className="text-sm text-text-sub-light dark:text-text-sub-dark text-center mt-1">
                    Enter password to unlock editing.
                </p>
            </div>

            <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                    <input
                        type="text"
                        placeholder="Username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-brand-black dark:text-white outline-none focus:ring-2 focus:ring-primary/50"
                        autoFocus
                    />
                </div>
                <div>
                    <input
                        type="password"
                        placeholder="Password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-brand-black dark:text-white outline-none focus:ring-2 focus:ring-primary/50"
                    />
                </div>

                <ModalError message={modalState.error} />

                <button
                    type="submit"
                    disabled={modalState.submitting}
                    className="w-full bg-brand-black dark:bg-white text-white dark:text-brand-black font-bold py-3 rounded-xl hover:opacity-90 transition-opacity mt-2 disabled:opacity-50"
                >
                    {modalState.submitting ? 'Verifying...' : 'Unlock'}
                </button>
            </form>

            <button
                onClick={onClose}
                disabled={modalState.submitting}
                className="w-full mt-4 text-xs font-bold text-text-sub-light dark:text-text-sub-dark hover:text-brand-black dark:hover:text-white"
            >
                Cancel
            </button>
        </Modal>
    );
};
