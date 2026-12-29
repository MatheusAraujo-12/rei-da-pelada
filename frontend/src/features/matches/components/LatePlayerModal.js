import {useTranslation as useUiTranslation} from '../../../utils/useTranslation';
import React, { useMemo, useState } from 'react';

import { getBenchIndex, getPlayerId } from '../utils/liveMatchState';
import { getLatePlayerDestinations } from '../utils/matchStateSelectors';

const GK_SKILLS = { reflexo: 50, posicionamento: 50, lancamento: 50, folego: 50, reposicao: 50, habilidade: 50, impulsao: 50 };
const LINE_SKILLS = { finalizacao: 50, drible: 50, velocidade: 50, folego: 50, passe: 50, desarme: 50 };

const LatePlayerModal = ({
    isOpen,
    onClose,
    availablePlayers = [],
    currentTeams = [],
    numberOfTeams = 2,
    onSubmit,
    t,
}) => {
    const {t:tr,language:uiLocale}=useUiTranslation();

    const benchIndex = getBenchIndex(numberOfTeams);
    const [targetIndex, setTargetIndex] = useState(benchIndex);
    const [name, setName] = useState('');
    const [age, setAge] = useState('18');
    const [position, setPosition] = useState('Linha');
    const [detailedPosition, setDetailedPosition] = useState('Meio-Campo');
    const [isSaving, setIsSaving] = useState(false);

    const currentIds = useMemo(() => {
        const ids = new Set();
        (currentTeams || []).forEach((team) => {
            (team || []).forEach((player) => {
                const playerId = getPlayerId(player);
                if (playerId) ids.add(playerId);
            });
        });
        return ids;
    }, [currentTeams]);

    const candidatePlayers = useMemo(() => (
        (availablePlayers || []).filter((player) => {
            const playerId = getPlayerId(player);
            return playerId && !currentIds.has(playerId);
        })
    ), [availablePlayers, currentIds]);

    const destinationOptions = useMemo(() => getLatePlayerDestinations({
        allTeams: currentTeams,
        numberOfTeams,
    }), [currentTeams, numberOfTeams]);

    if (!isOpen) return null;

    const handleQuickCreate = async () => {
        if (!name.trim()) return;
        setIsSaving(true);
        try {
            await onSubmit({
                targetIndex: Number(targetIndex),
                playerData: {
                    name: name.trim(),
                    age: Number(age || 18),
                    position,
                    detailedPosition: position === 'Goleiro' ? null : detailedPosition,
                    selfOverall: position === 'Goleiro' ? GK_SKILLS : LINE_SKILLS,
                },
            });
            setName('');
            setAge('18');
            setPosition('Linha');
            setDetailedPosition('Meio-Campo');
            onClose();
        } finally {
            setIsSaving(false);
        }
    };

    const handleExistingPlayer = async (playerId) => {
        setIsSaving(true);
        try {
            await onSubmit({
                targetIndex: Number(targetIndex),
                playerId,
            });
            onClose();
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="rdp-dialog-overlay rdp-dialog-sheet fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true" aria-label={tr("Adicionar jogador em andamento")}>
            <div className="rdp-dialog rdp-dialog-legacy w-full max-w-2xl rounded-2xl border border-yellow-500/30 bg-[#111111]/95 p-6 shadow-2xl">
                <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-xl font-bold text-white">{t('Adicionar jogador em andamento')}</h2>
                    <button aria-label={tr("Fechar janela")}  onClick={onClose} className="rdp-dialog-close rounded-full border border-slate-600 px-3 py-1 text-slate-300 hover:text-white active:scale-95 transition-all">X</button>
                </div>

                <div className="mb-5">
                    <label className="mb-2 block text-sm font-semibold text-yellow-300">{t('Destino')}</label>
                    <select
                        value={targetIndex}
                        onChange={(event) => setTargetIndex(Number(event.target.value))}
                        className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-white focus:border-yellow-500 focus:outline-none"
                    >
                        {destinationOptions.map((option) => (
                            <option key={option.index} value={option.index}>{option.label || `Slot ${option.index}`}</option>
                        ))}
                    </select>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                    <div>
                        <h3 className="mb-3 text-sm font-semibold uppercase tracking-[0.3em] text-yellow-400">{t('Jogadores existentes')}</h3>
                        <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                            {candidatePlayers.length === 0 ? (
                                <p className="text-sm text-slate-400">{t('Nenhum jogador disponivel fora da partida.')}</p>
                            ) : candidatePlayers.map((player) => (
                                <button
                                    key={player.id}
                                    disabled={isSaving}
                                    onClick={() => handleExistingPlayer(player.id)}
                                    className="flex w-full items-center justify-between rounded-lg border border-yellow-500/20 bg-gray-800/20 px-3 py-2 text-left text-white hover:border-yellow-400 hover:bg-gray-700/40 disabled:opacity-50 active:scale-95 transition-all"
                                >
                                    <span>{player.name}</span>
                                    <span className="text-xs text-yellow-300">{t('Adicionar')}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <h3 className="mb-3 text-sm font-semibold uppercase tracking-[0.3em] text-yellow-400">{t('Criacao rapida')}</h3>
                        <div className="space-y-3">
                            <input
                                value={name}
                                onChange={(event) => setName(event.target.value)}
                                placeholder={t('Nome do jogador')}
                                className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-white focus:border-yellow-500 focus:outline-none"
                            />
                            <input
                                type="number"
                                value={age}
                                onChange={(event) => setAge(event.target.value)}
                                placeholder={t('Idade')}
                                className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-white focus:border-yellow-500 focus:outline-none"
                            />
                            <select
                                value={position}
                                onChange={(event) => setPosition(event.target.value)}
                                className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-white focus:border-yellow-500 focus:outline-none"
                            >
                                <option value="Linha">{t('Linha')}</option>
                                <option value="Goleiro">{t('Goleiro')}</option>
                            </select>
                            {position === 'Linha' && (
                                <select
                                    value={detailedPosition}
                                    onChange={(event) => setDetailedPosition(event.target.value)}
                                    className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-white focus:border-yellow-500 focus:outline-none"
                                >
                                    {['Atacante', 'Ponta', 'Meio-Campo', 'Volante', 'Lateral', 'Zagueiro'].map((option) => (
                                        <option key={option} value={option}>{t(option)}</option>
                                    ))}
                                </select>
                            )}
                            <button
                                disabled={isSaving || !name.trim()}
                                onClick={handleQuickCreate}
                                className="w-full rounded-lg bg-yellow-400 px-4 py-2 font-semibold text-black hover:bg-yellow-300 disabled:opacity-50 disabled:cursor-not-allowed active:scale-95 transition-all"
                            >
                                {isSaving ? t('Salvando...') : t('Criar e adicionar')}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LatePlayerModal;
