import {useTranslation as useUiTranslation} from '../../../utils/useTranslation';
import React, { useEffect, useState } from 'react';
import { LucideShuffle, LucideUsers } from 'lucide-react';

// Keeps a free-typing text buffer for a controlled numeric field: the field can be
// cleared/edited freely while typing, and is only clamped/parsed back to a valid
// number on blur (instead of fighting the user on every keystroke).
const NumberField = ({ value, onChange, min, fallback, className }) => {
    const [text, setText] = useState(String(value));

    useEffect(() => {
        setText(String(value));
    }, [value]);

    return (
        <input
            type="number"
            min={min}
            value={text}
            onChange={(e) => {
                const raw = e.target.value;
                setText(raw);
                if (raw === '') return;
                const parsed = Number(raw);
                if (!Number.isNaN(parsed)) onChange(parsed);
            }}
            onBlur={() => {
                const parsed = Number(text);
                const safe = (text === '' || Number.isNaN(parsed)) ? fallback : Math.max(min, parsed);
                setText(String(safe));
                onChange(safe);
            }}
            className={className}
        />
    );
};

const MatchConfigView = ({
    players = [],
    selectedPlayerIds = new Set(),
    setupMode,
    onSetupModeChange,
    numberOfTeams,
    onChangeNumberOfTeams,
    drawType,
    onChangeDrawType,
    matchDurationMin,
    onChangeMatchDuration,
    playersPerTeam,
    onChangePlayersPerTeam,
    onTogglePlayer,
    onProceed,
    t = (s) => s,
}) => {
    const {t:tr,language:uiLocale}=useUiTranslation();

    return (
        <div className="rdp-legacy-page p-4 sm:p-6 max-w-4xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight mb-5">{tr("Configurar Noite de Futebol")}</h2>
            <fieldset className="border border-[#34423a] p-3 sm:p-4 rounded-xl mb-5">
                <legend className="px-2 text-yellow-400 font-semibold">{tr("Parâmetros da Partida")}</legend>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block font-semibold mb-2 text-gray-200">{tr("Duração (minutos):")}</label>
                        <NumberField
                            min={1}
                            fallback={10}
                            value={matchDurationMin}
                            onChange={onChangeMatchDuration}
                            className="w-full min-h-11 bg-gray-800 p-2 rounded-lg text-white border border-gray-600 focus:border-yellow-500 focus:outline-none"
                        />
                    </div>
                    <div>
                        <label className="block font-semibold mb-2 text-gray-200">{tr("Jogadores por time (0 = livre):")}</label>
                        <NumberField
                            min={0}
                            fallback={0}
                            value={playersPerTeam}
                            onChange={onChangePlayersPerTeam}
                            className="w-full min-h-11 bg-gray-800 p-2 rounded-lg text-white border border-gray-600 focus:border-yellow-500 focus:outline-none"
                        />
                    </div>
                </div>
            </fieldset>

            <fieldset className="border border-[#34423a] p-3 sm:p-4 rounded-xl mb-5">
                <legend className="px-2 text-yellow-400 font-semibold">{tr("Modo de Montagem")}</legend>
                <div className="flex gap-4">
                    <button
                        onClick={() => onSetupModeChange('auto')}
                        className={`flex-1 min-w-0 min-h-14 p-2.5 sm:p-4 rounded-lg flex flex-col sm:flex-row items-center justify-center gap-2 text-sm transition-all active:scale-95 ${setupMode === 'auto' ? 'bg-yellow-400 text-black font-bold' : 'bg-gray-800 text-white hover:bg-gray-700'}`}
                    >
                        <LucideShuffle />{" "+tr("Sorteio Automático")}</button>
                    <button
                        onClick={() => onSetupModeChange('manual')}
                        className={`flex-1 min-w-0 min-h-14 p-2.5 sm:p-4 rounded-lg flex flex-col sm:flex-row items-center justify-center gap-2 text-sm transition-all active:scale-95 ${setupMode === 'manual' ? 'bg-yellow-400 text-black font-bold' : 'bg-gray-800 text-white hover:bg-gray-700'}`}
                    >
                        <LucideUsers />{" "+tr("Montagem Manual")}</button>
                </div>
            </fieldset>

            <fieldset className="border border-[#34423a] p-3 sm:p-4 rounded-xl mb-5">
                <legend className="px-2 text-yellow-400 font-semibold">{tr("Configuração dos Times")}</legend>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block font-semibold mb-2 text-white">
                            {setupMode === 'auto' ? tr("Nº de times para sortear:") : tr("Nº de times para montar:")}
                        </label>
                        <NumberField
                            min={2}
                            fallback={2}
                            value={numberOfTeams}
                            onChange={onChangeNumberOfTeams}
                            className="w-full min-h-11 bg-gray-800 p-2 rounded-lg text-white border border-gray-600 focus:border-yellow-500 focus:outline-none"
                        />
                    </div>
                    {setupMode === 'auto' && (
                        <div>
                            <label className="block font-semibold mb-2 text-white">{tr("Sorteio baseado em:")}</label>
                            <select
                                value={drawType}
                                onChange={(e) => onChangeDrawType(e.target.value)}
                                className="w-full min-h-11 bg-gray-800 p-2 rounded-lg text-white border border-gray-600 focus:border-yellow-500 focus:outline-none"
                            >
                                <option value="self">{tr("Overall Próprio")}</option>
                                <option value="peer">{tr("Overall da Galera")}</option>
                                <option value="admin">{tr("Overall do Admin")}</option>
                            </select>
                        </div>
                    )}
                </div>
                {setupMode !== 'auto' && (
                    <p className="text-xs text-gray-400 mt-2">{tr("Defina quantos times quer montar manualmente (Time A, B, C, etc.).")}</p>
                )}
            </fieldset>

            <div className="mb-4">
                <div className="flex justify-between items-center mb-3">
                    <h3 className="text-xl font-semibold text-yellow-400">{tr("Selecione os Jogadores")}</h3>
                    <span className="text-sm text-yellow-400">{tr("Selecionados:")+" "}{selectedPlayerIds.size}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {players.map(p => {
                        const avatar = p.photoURL || p.avatarURL || null;
                        const initials = p.name ? p.name.split(' ').map(s => s[0]).join('').slice(0, 2).toUpperCase() : '?';
                        const isSelected = selectedPlayerIds.has(p.id);
                        return (
                            <button
                                key={p.id}
                                onClick={() => onTogglePlayer(p.id)}
                                className={`p-3 rounded-lg text-left transition-all duration-200 font-semibold flex items-center gap-3 active:scale-95 ${isSelected ? 'bg-yellow-400 text-black scale-105 shadow-lg shadow-yellow-400/20' : 'bg-gray-800 text-white hover:bg-gray-700'}`}
                            >
                                <span className="flex h-10 w-10 items-center justify-center rounded-full overflow-hidden bg-gray-700 text-xs font-bold">
                                    {avatar ? (
                                        <img src={avatar} alt={p.name} className="h-full w-full object-cover" />
                                    ) : initials}
                                </span>
                                <span className="truncate">{p.name}</span>
                            </button>
                        );
                    })}
                </div>
                <div className="text-center mt-6">
                    <button
                        onClick={onProceed}
                        disabled={selectedPlayerIds.size < 2}
                        className="bg-yellow-400 hover:bg-yellow-300 text-black font-bold py-3 px-8 rounded-lg text-lg disabled:bg-gray-600 disabled:text-gray-400 disabled:cursor-not-allowed active:scale-95 transition-all"
                    >
                        {t('Iniciar Noite de Futebol')}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default MatchConfigView;
