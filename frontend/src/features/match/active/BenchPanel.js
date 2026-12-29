import {useTranslation as useUiTranslation} from '../../../utils/useTranslation';
import React from 'react';

const BenchPanel = ({
    isOpen,
    benchPlayers = [],
    onAddToTeam = () => {},
    onClose = () => {},
    t,
}) => {
    const {t:tr,language:uiLocale}=useUiTranslation();

    if (!isOpen) return null;

    return (
        <div className="rdp-side-panel fixed right-3 left-3 sm:left-auto sm:w-80 top-20 bottom-24 z-[60] rounded-xl border border-yellow-500/30 bg-[#111111]/95 p-4 overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-yellow-300">{tr("Jogadores disponíveis")}</h3>
                <button onClick={onClose} aria-label={tr("Fechar reservas")} className="rdp-dialog-close">×</button>
            </div>
            <div className="h-[calc(100%-2rem)] overflow-y-auto space-y-2 pr-1">
                {benchPlayers.length === 0 ? (
                    <p className="text-xs text-slate-400">{tr("Nenhum jogador disponA-vel.")}</p>
                ) : (
                    benchPlayers.map((p) => (
                        <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg border border-yellow-500/20 bg-gray-800/40 px-3 py-2">
                            <span className="text-sm font-semibold text-white truncate">{p.name}</span>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => onAddToTeam(p, 0)}
                                    className="text-xs rounded-md bg-green-600 hover:bg-green-500 text-white px-2 py-1"
                                    title={`Adicionar ao ${t('Time A')}`}
                                >
                                    A
                                </button>
                                <button
                                    onClick={() => onAddToTeam(p, 1)}
                                    className="text-xs rounded-md bg-blue-600 hover:bg-blue-500 text-white px-2 py-1"
                                    title={`Adicionar ao ${t('Time B')}`}
                                >
                                    B
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

export default BenchPanel;
