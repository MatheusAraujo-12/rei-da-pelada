import React from 'react';
import { LucideArrowLeftRight, LucideX } from 'lucide-react';

const TeamSwapModal = ({
    isOpen,
    onClose,
    playerToSwap,
    availableTargets = [],
    onConfirm,
    t,
}) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
            <div className="w-full max-w-sm rounded-2xl border border-yellow-500/30 bg-gray-900 p-6 text-white shadow-2xl">
                <div className="mb-6 flex items-center justify-between">
                    <h2 className="text-2xl font-bold text-yellow-400">{t('Trocar entre times')} {playerToSwap?.player?.name}</h2>
                    <button onClick={onClose} className="rounded-full p-2 transition-colors hover:bg-gray-700 active:scale-95">
                        <LucideX className="h-6 w-6" />
                    </button>
                </div>
                <h3 className="mb-4 text-lg font-semibold text-gray-400">{t('Escolha quem vai trocar de lugar:')}</h3>
                <div className="max-h-64 space-y-3 overflow-y-auto">
                    {availableTargets.length > 0 ? availableTargets.map((targetPlayer) => (
                        <button
                            key={targetPlayer.id}
                            onClick={() => onConfirm(playerToSwap?.player, targetPlayer)}
                            className="flex w-full items-center gap-3 rounded-lg bg-gray-800 p-3 text-left transition-colors hover:bg-gray-700 active:scale-95"
                        >
                            <LucideArrowLeftRight className="h-5 w-5 text-yellow-400" />
                            <span className="font-semibold">{targetPlayer.name}</span>
                        </button>
                    )) : (
                        <p className="py-4 text-center text-gray-500">{t('Nao ha jogadores disponiveis para troca entre times.')}</p>
                    )}
                </div>
            </div>
        </div>
    );
};

export default TeamSwapModal;
