import {useTranslation as useUiTranslation} from '../../../utils/useTranslation';
import React, { useState, useEffect } from 'react';

const BenchConfigModal = ({
    isOpen,
    onClose = () => {},
    players = [],
    benchIds = new Set(),
    onSave = () => {},
    t = (s) => s,
}) => {
    const {t:tr,language:uiLocale}=useUiTranslation();

    const [localSelection, setLocalSelection] = useState(new Set());

    useEffect(() => {
        setLocalSelection(new Set(benchIds));
    }, [benchIds, isOpen]);

    if (!isOpen) return null;

    const toggle = (id) => {
        setLocalSelection(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const handleSave = () => {
        onSave(new Set(localSelection));
        onClose();
    };

    return (
        <div className="rdp-dialog-overlay rdp-dialog-sheet fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label={tr("Configurar banco de reservas")}>
            <div className="rdp-dialog rdp-dialog-legacy w-full max-w-3xl rounded-2xl border border-yellow-500/30 bg-[#111111]/95 p-6 shadow-2xl">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-bold text-yellow-300">{t('Configurar Banco de Reservas')}</h3>
                    <button aria-label={tr("Fechar janela")}  onClick={onClose} className="rdp-dialog-close text-slate-300 hover:text-white active:scale-95 transition-all">X</button>
                </div>
                <p className="text-sm text-slate-300 mb-4">
                    {t('Selecione quem ficará sempre no banco de reservas antes de iniciar a partida.')}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 max-h-[60vh] overflow-y-auto pr-1">
                    {players.map(p => (
                        <label key={p.id} className={`flex items-center gap-3 rounded-lg border px-3 py-2 cursor-pointer ${localSelection.has(p.id) ? 'border-yellow-400 bg-yellow-900/20 text-white' : 'border-slate-600 bg-slate-800/40 text-slate-200'}`}>
                            <input
                                type="checkbox"
                                className="accent-yellow-400"
                                checked={localSelection.has(p.id)}
                                onChange={() => toggle(p.id)}
                            />
                            <span className="font-semibold truncate">{p.name}</span>
                        </label>
                    ))}
                    {players.length === 0 && (
                        <div className="text-slate-400 text-sm col-span-full">{t('Nenhum jogador selecionado para a sessão.')}</div>
                    )}
                </div>
                <div className="flex justify-end gap-3 mt-6">
                    <button onClick={onClose} className="px-4 py-2 rounded-lg bg-slate-700 text-white hover:bg-slate-600 active:scale-95 transition-all">{t('Cancelar')}</button>
                    <button onClick={handleSave} className="px-4 py-2 rounded-lg bg-yellow-400 text-black font-bold hover:bg-yellow-300 active:scale-95 transition-all">{t('Salvar')}</button>
                </div>
            </div>
        </div>
    );
};

export default BenchConfigModal;
