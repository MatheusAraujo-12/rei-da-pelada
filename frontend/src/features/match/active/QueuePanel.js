import {useTranslation as useUiTranslation} from '../../../utils/useTranslation';
import React from 'react';

const QueuePanel = ({
    isOpen,
    waitingTeams = [],
    onClose = () => {},
}) => {
    const {t:tr,language:uiLocale}=useUiTranslation();

    if (!isOpen) return null;

    return (
        <div className="rdp-side-panel fixed left-3 right-3 sm:right-auto sm:w-96 top-20 bottom-24 z-[60] rounded-2xl border border-yellow-500/30 bg-[#111111]/95 p-4 overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-yellow-300">{tr("Times na fila")}</h3>
                <button onClick={onClose} aria-label={tr("Fechar fila")} className="rdp-dialog-close">×</button>
            </div>
            <div className="mb-3">
                <span className="text-xs text-slate-300">{tr("Próximo:")}</span>
                {waitingTeams.length > 0 ? (
                    <div className="mt-1 rounded-lg border border-yellow-500/30 bg-gray-800/20 p-2">
                        <div className="flex flex-wrap gap-2">
                            {waitingTeams[0].map(p => (
                                <span key={p.id} className="text-xs font-semibold text-white bg-gray-800/60 border border-gray-600/40 px-2 py-1 rounded">
                                    {p.name}
                                </span>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="mt-1 text-xs text-slate-400">{tr("Nenhuma equipe na fila.")}</div>
                )}
            </div>
            <div className="h-[calc(100%-6.5rem)] overflow-y-auto space-y-3 pr-1">
                {waitingTeams.slice(1).map((team, idx) => (
                    <div key={idx} className="rounded-lg border border-gray-700/50 bg-gray-900/40 p-2">
                        <div className="text-[11px] uppercase tracking-widest text-yellow-400 mb-1">{tr("Fila")+" "}{idx + 2}</div>
                        <div className="flex flex-wrap gap-2">
                            {team.map(p => (
                                <span key={p.id} className="text-xs font-semibold text-white bg-gray-800/40 border border-gray-700/30 px-2 py-1 rounded">
                                    {p.name}
                                </span>
                            ))}
                        </div>
                    </div>
                ))}
                {waitingTeams.length <= 1 && (
                    <p className="text-xs text-slate-400">{tr("Sem mais equipes na fila.")}</p>
                )}
            </div>
        </div>
    );
};

export default QueuePanel;
