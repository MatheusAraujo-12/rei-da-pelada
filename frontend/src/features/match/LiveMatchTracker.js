import {useTranslation as useUiTranslation} from '../../utils/useTranslation';
import React, { useState } from 'react';
import {
    LucidePlay, LucidePause, LucidePlus, LucideUndo,
    LucideGoal, LucideHandshake, LucideShield, LucideAlertTriangle,
    LucideArrowLeftRight, LucideMove, LucideHand, LucideSparkles,
    LucideFileText, LucideX, LucideTimer, LucideRefreshCw,
} from 'lucide-react';
import ConfirmationModal from '../../components/ConfirmationModal';
import PlayerActionModal, {MatchPlayerAvatar} from './PlayerActionModal';
import AssistSelectorModal from './AssistSelectorModal';

const PlayerPickerModal = ({ isOpen, onClose, teams, onSelect, t }) => {
    const {t:tr,language:uiLocale}=useUiTranslation();

    if (!isOpen) return null;
    const teamA = (teams?.teamA || []).filter(Boolean);
    const teamB = (teams?.teamB || []).filter(Boolean);

    const renderTeamGroup = (players, label, teamKey) => (
        <div className="space-y-2">
            <h3 className="text-sm font-semibold uppercase tracking-[0.3em] text-yellow-400">{tr(label)}</h3>
            {players.length > 0 ? (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {players.map((player) => (
                        <button
                            key={`${teamKey}-${player.id}`}
                            onClick={() => onSelect(player, teamKey)}
                            className="rdp-selection-row"
                        >
                            <MatchPlayerAvatar player={player}/><span><strong>{player.name}</strong><small>{player.position || tr("Jogador")}</small></span>
                        </button>
                    ))}
                </div>
            ) : (
                <p className="text-xs text-gray-400">{t('Nenhum jogador disponivel.')}</p>
            )}
        </div>
    );

    return (
        <div className="rdp-dialog-overlay rdp-dialog-sheet fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-4" role="dialog" aria-modal="true" aria-label={tr("Selecionar jogador")}>
            <div className="rdp-dialog rdp-dialog-legacy w-full max-w-xl rounded-2xl border border-yellow-500/30 bg-[#111111] p-6 shadow-2xl">
                <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-lg font-bold text-white">{t('Selecionar jogador')}</h2>
                    <button aria-label={tr("Fechar janela")} 
                        onClick={onClose}
                        className="rdp-dialog-close rounded-full border border-gray-600 p-2 text-gray-300 hover:text-white hover:border-gray-400 active:scale-95 transition-all"
                    >
                        <LucideX className="h-4 w-4" />
                    </button>
                </div>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    {renderTeamGroup(teamA, t('Time A'), 'teamA')}
                    {renderTeamGroup(teamB, t('Time B'), 'teamB')}
                </div>
            </div>
        </div>
    );
};

const NotesModal = ({ isOpen, notes, onChange, onClose, t }) => {
    const {t:tr,language:uiLocale}=useUiTranslation();

    if (!isOpen) return null;
    return (
        <div className="rdp-dialog-overlay rdp-dialog-sheet fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-4" role="dialog" aria-modal="true" aria-label={tr("Anotações da partida")}>
            <div className="rdp-dialog rdp-dialog-legacy w-full max-w-lg rounded-2xl border border-yellow-500/30 bg-[#111111] p-6 shadow-2xl">
                <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <LucideFileText className="h-5 w-5 text-yellow-400" />
                        <h2 className="text-lg font-bold text-white">{t('Anotações da Partida')}</h2>
                    </div>
                    <button aria-label={tr("Fechar janela")} 
                        onClick={onClose}
                        className="rdp-dialog-close rounded-full border border-gray-600 p-2 text-gray-300 hover:text-white hover:border-gray-400 active:scale-95 transition-all"
                    >
                        <LucideX className="h-4 w-4" />
                    </button>
                </div>
                <textarea
                    value={notes}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={t('Registre acontecimentos, observações ou lembretes da partida...')}
                    rows={6}
                    className="w-full rounded-xl border border-gray-700 bg-gray-900 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-yellow-500 focus:outline-none resize-none"
                />
                <button
                    onClick={onClose}
                    className="mt-4 w-full rounded-xl bg-yellow-400 py-2.5 text-sm font-bold text-black hover:bg-yellow-300 active:scale-95 active:brightness-110 transition-all"
                >
                    {t('Salvar Anotações')}
                </button>
            </div>
        </div>
    );
};

const TimerAdjustModal = ({ isOpen, onClose, onConfirm, t }) => {
    const {t:tr,language:uiLocale}=useUiTranslation();

    const [mins, setMins] = useState('');
    const [secs, setSecs] = useState('');
    if (!isOpen) return null;
    const handleConfirm = () => {
        const totalSecs = (parseInt(mins || '0', 10) * 60) + parseInt(secs || '0', 10);
        if (totalSecs > 0) { onConfirm(totalSecs); onClose(); }
    };
    return (
        <div className="rdp-dialog-overlay rdp-dialog-sheet fixed inset-0 z-[70] flex items-center justify-center bg-black/85 p-4" role="dialog" aria-modal="true" aria-label={tr("Ajustar cronômetro")}>
            <div className="rdp-dialog rdp-dialog-legacy w-full max-w-xs rounded-2xl border border-yellow-500/30 bg-[#111111] p-6 shadow-2xl">
                <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <LucideTimer className="h-5 w-5 text-yellow-400" />
                        <h2 className="text-base font-bold text-white">{t('Ajustar Cronômetro')}</h2>
                    </div>
                    <button aria-label={tr("Fechar janela")}  onClick={onClose} className="rdp-dialog-close rounded-full border border-gray-600 p-1.5 text-gray-400 hover:text-white hover:border-gray-400 active:scale-95 transition-all">
                        <LucideX className="h-4 w-4" />
                    </button>
                </div>
                <div className="flex items-center gap-3 justify-center">
                    <div className="flex flex-col items-center gap-1">
                        <span className="text-xs text-gray-400">{t('Minutos')}</span>
                        <input type="number" min="0" max="99" value={mins} onChange={e => setMins(e.target.value)} placeholder="0"
                            className="w-20 rounded-xl border border-gray-700 bg-gray-900 p-2 text-center text-2xl font-mono text-white focus:border-yellow-500 focus:outline-none" />
                    </div>
                    <span className="text-2xl font-mono text-yellow-400 mt-4">:</span>
                    <div className="flex flex-col items-center gap-1">
                        <span className="text-xs text-gray-400">{t('Segundos')}</span>
                        <input type="number" min="0" max="59" value={secs} onChange={e => setSecs(e.target.value)} placeholder="0"
                            className="w-20 rounded-xl border border-gray-700 bg-gray-900 p-2 text-center text-2xl font-mono text-white focus:border-yellow-500 focus:outline-none" />
                    </div>
                </div>
                <button onClick={handleConfirm}
                    className="mt-5 w-full rounded-xl bg-yellow-400 py-2.5 text-sm font-bold text-black hover:bg-yellow-300 active:scale-95 active:brightness-110 transition-all">
                    {t('Definir Tempo')}
                </button>
            </div>
        </div>
    );
};

const ReplaceTeamModal = ({ isOpen, onClose, teams, waitingTeams, onConfirm, t }) => {
    const {t:tr,language:uiLocale}=useUiTranslation();

    const [selectedTeamKey, setSelectedTeamKey] = useState(null);
    const [selectedWaitingIdx, setSelectedWaitingIdx] = useState(null);
    if (!isOpen) return null;

    const validWaiting = (waitingTeams || []).filter(wt => Array.isArray(wt) && wt.length > 0);

    const handleConfirm = () => {
        if (selectedTeamKey && selectedWaitingIdx !== null) {
            onConfirm(selectedTeamKey, selectedWaitingIdx);
            setSelectedTeamKey(null);
            setSelectedWaitingIdx(null);
            onClose();
        }
    };

    return (
        <div className="rdp-dialog-overlay rdp-dialog-sheet fixed inset-0 z-[70] flex items-center justify-center bg-black/85 p-4" role="dialog" aria-modal="true" aria-label={tr("Substituir time")}>
            <div className="rdp-dialog rdp-dialog-legacy w-full max-w-sm rounded-2xl border border-yellow-500/30 bg-[#111111] p-6 shadow-2xl">
                <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <LucideRefreshCw className="h-5 w-5 text-yellow-400" />
                        <h2 className="text-base font-bold text-white">{t('Substituir Time')}</h2>
                    </div>
                    <button aria-label={tr("Fechar janela")}  onClick={onClose} className="rdp-dialog-close rounded-full border border-gray-600 p-1.5 text-gray-400 hover:text-white hover:border-gray-400 active:scale-95 transition-all">
                        <LucideX className="h-4 w-4" />
                    </button>
                </div>

                <p className="text-xs text-gray-400 mb-3">{t('Qual time substituir?')}</p>
                <div className="flex gap-2 mb-4">
                    {['teamA', 'teamB'].map(key => {
                        const label = key === 'teamA' ? t('Time A') : t('Time B');
                        const members = key === 'teamA' ? (teams?.teamA || []) : (teams?.teamB || []);
                        return (
                            <button key={key} onClick={() => setSelectedTeamKey(key)}
                                className={`flex-1 rounded-xl border p-3 text-left transition-all active:scale-95 ${
                                    selectedTeamKey === key
                                        ? 'border-yellow-400 bg-yellow-900/20 text-white'
                                        : 'border-gray-700 bg-gray-900/50 text-gray-300 hover:border-gray-500'
                                }`}>
                                <p className="text-xs font-bold uppercase tracking-wide text-yellow-400">{tr(label)}</p>
                                {members.filter(Boolean).slice(0, 3).map(p => (
                                    <p key={p.id} className="text-xs text-gray-300 truncate">{p.name}</p>
                                ))}
                                {members.length > 3 && <p className="text-[10px] text-gray-500">+{members.length - 3}</p>}
                            </button>
                        );
                    })}
                </div>

                {validWaiting.length > 0 ? (
                    <>
                        <p className="text-xs text-gray-400 mb-2">{t('Substituir por:')}</p>
                        <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                            {validWaiting.map((wt, idx) => (
                                <button key={idx} onClick={() => setSelectedWaitingIdx(idx)}
                                    className={`w-full rounded-xl border p-3 text-left transition-all active:scale-95 ${
                                        selectedWaitingIdx === idx
                                            ? 'border-yellow-400 bg-yellow-900/20'
                                            : 'border-gray-700 bg-gray-900/50 hover:border-gray-500'
                                    }`}>
                                    {wt.filter(Boolean).map(p => (
                                        <span key={p.id} className="text-xs text-white mr-2">{p.name}</span>
                                    ))}
                                </button>
                            ))}
                        </div>
                    </>
                ) : (
                    <p className="text-xs text-gray-500 italic">{t('Nenhum time na fila de espera.')}</p>
                )}

                <button onClick={handleConfirm} disabled={!selectedTeamKey || selectedWaitingIdx === null}
                    className="mt-4 w-full rounded-xl bg-yellow-400 py-2.5 text-sm font-bold text-black hover:bg-yellow-300 disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 active:brightness-110 transition-all">
                    {t('Confirmar Substituição')}
                </button>
            </div>
        </div>
    );
};

const LiveMatchTracker = ({
    teams,
    score,
    timeLeft,
    isPaused,
    history = [],
    playerStats,
    playerForAction,
    isAssistModalOpen,
    teammates,
    notes = '',
    onNotesChange = () => {},
    onInitiateSubstitution,
    onInitiateTeamSwap,
    onTogglePause,
    onAddMinute,
    onSetTimer = () => {},
    onReplaceTeam = () => {},
    onUndo,
    onEndMatch,
    onPlayerAction,
    onGoal,
    onSelectAssister,
    timelineEvents = [],
    waitingTeams = [],
    openCreatePlayer = () => {},
    openBench = () => {},
    openQueue = () => {},
    disableFab = false,
    t,
}) => {
    const {t:tr,language:uiLocale}=useUiTranslation();

    const [showConfirm, setShowConfirm] = useState(false);
    const [isPlayerPickerOpen, setIsPlayerPickerOpen] = useState(false);
    const [isNotesOpen, setIsNotesOpen] = useState(false);
    const [isEnding, setIsEnding] = useState(false);
    const [isTimerAdjustOpen, setIsTimerAdjustOpen] = useState(false);
    const [isReplaceTeamOpen, setIsReplaceTeamOpen] = useState(false);
    const [showFinish, setShowFinish] = useState(false);

    const getEventVisual = (type) => {
        const baseVisual = {
            Icon: LucideSparkles,
            iconClass: 'text-gray-300',
            iconWrapperClass: 'bg-gray-800 ring-1 ring-gray-700',
            chipClass: 'bg-gray-800 border border-gray-700 text-gray-300',
            accentBarClass: 'from-gray-600/80 to-transparent',
            glowClass: 'bg-gray-600/20',
        };
        switch (type) {
            case 'goal':
                return {
                    ...baseVisual,
                    Icon: LucideGoal,
                    iconWrapperClass: 'bg-yellow-400/20 ring-1 ring-yellow-500/60 shadow-[0_0_18px_rgba(251,191,36,0.35)]',
                    iconClass: 'text-yellow-400',
                    chipClass: 'bg-gray-900 border border-yellow-500/50 text-yellow-200',
                    accentBarClass: 'from-yellow-400/90 to-transparent',
                    glowClass: 'bg-yellow-400/25 opacity-70 group-hover:opacity-100',
                };
            case 'ownGoal':
                return {
                    ...baseVisual,
                    Icon: LucideAlertTriangle,
                    iconWrapperClass: 'bg-red-500/20 ring-1 ring-red-500/60 shadow-[0_0_18px_rgba(239,68,68,0.3)]',
                    iconClass: 'text-red-400',
                    chipClass: 'bg-gray-900 border border-red-500/50 text-red-200',
                    accentBarClass: 'from-red-500/80 to-transparent',
                    glowClass: 'bg-red-500/25 opacity-70 group-hover:opacity-100',
                };
            case 'assist':
                return {
                    ...baseVisual,
                    Icon: LucideHandshake,
                    iconWrapperClass: 'bg-blue-500/20 ring-1 ring-blue-400/60 shadow-[0_0_18px_rgba(59,130,246,0.3)]',
                    iconClass: 'text-blue-400',
                    chipClass: 'bg-gray-900 border border-blue-500/50 text-blue-200',
                    accentBarClass: 'from-blue-500/80 to-transparent',
                    glowClass: 'bg-blue-500/25 opacity-70 group-hover:opacity-100',
                };
            case 'dribble':
                return {
                    ...baseVisual,
                    Icon: LucideMove,
                    iconWrapperClass: 'bg-white/10 ring-1 ring-white/30',
                    iconClass: 'text-white',
                    chipClass: 'bg-gray-900 border border-gray-600 text-gray-200',
                    accentBarClass: 'from-white/50 to-transparent',
                    glowClass: 'bg-white/10 opacity-70 group-hover:opacity-100',
                };
            case 'tackle':
                return {
                    ...baseVisual,
                    Icon: LucideShield,
                    iconWrapperClass: 'bg-blue-700/30 ring-1 ring-blue-600/60',
                    iconClass: 'text-blue-300',
                    chipClass: 'bg-gray-900 border border-blue-700/50 text-blue-200',
                    accentBarClass: 'from-blue-700/80 to-transparent',
                    glowClass: 'bg-blue-700/25 opacity-70 group-hover:opacity-100',
                };
            case 'failure':
                return {
                    ...baseVisual,
                    Icon: LucideAlertTriangle,
                    iconWrapperClass: 'bg-red-800/30 ring-1 ring-red-700/50',
                    iconClass: 'text-red-400',
                    chipClass: 'bg-gray-900 border border-red-700/50 text-red-300',
                    accentBarClass: 'from-red-700/70 to-transparent',
                    glowClass: 'bg-red-700/20 opacity-70 group-hover:opacity-100',
                };
            case 'save':
                return {
                    ...baseVisual,
                    Icon: LucideHand,
                    iconWrapperClass: 'bg-blue-600/20 ring-1 ring-blue-500/50',
                    iconClass: 'text-blue-300',
                    chipClass: 'bg-gray-900 border border-blue-600/50 text-blue-200',
                    accentBarClass: 'from-blue-600/70 to-transparent',
                    glowClass: 'bg-blue-600/20 opacity-70 group-hover:opacity-100',
                };
            case 'substitution':
                return {
                    ...baseVisual,
                    Icon: LucideArrowLeftRight,
                    iconWrapperClass: 'bg-gray-700/50 ring-1 ring-gray-600/60',
                    iconClass: 'text-gray-300',
                    chipClass: 'bg-gray-900 border border-gray-600 text-gray-300',
                    accentBarClass: 'from-gray-500/60 to-transparent',
                    glowClass: 'bg-gray-600/20 opacity-70 group-hover:opacity-100',
                };
            default:
                return baseVisual;
        }
    };

    const renderEventDescription = (event) => {
        switch (event.type) {
            case 'goal':
                return event.assistName
                    ? `${event.playerName} ${t('marcou (assistencia de')} ${event.assistName})`
                    : `${event.playerName} ${t('marcou')}`;
            case 'ownGoal': return `${event.playerName} ${t('marcou contra')}`;
            case 'assist': return `${event.playerName} ${t('registrou uma assistencia')}`;
            case 'dribble': return `${event.playerName} ${t('realizou um drible')}`;
            case 'tackle': return `${event.playerName} ${t('fez um desarme')}`;
            case 'failure': return `${event.playerName} ${t('cometeu uma falha')}`;
            case 'save': return `${event.playerName} ${t('fez uma defesa')}`;
            case 'yellowCards': return event.playerName + ' recebeu cartão amarelo';
            case 'redCards': return event.playerName + ' recebeu cartão vermelho';
            case 'substitution': return `${event.playerOutName} ${t('saiu para')} ${event.playerInName}`;
            default: return `${event.playerName} ${t('registrou')} ${event.type}`;
        }
    };

    const formatMinuteLabel = (minute) => `${Math.max(minute, 0)}'`;
    const getTeamLabel = (teamKey) => {
        if (teamKey === 'teamA') return t('Time A');
        if (teamKey === 'teamB') return t('Time B');
        return '';
    };

    const formatTime = (s) => {
        if (isNaN(s) || s < 0) s = 0;
        return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    };

    const handleEndMatchClick = async () => {
        if (isEnding) return;
        setIsEnding(true);
        try {
            const result = { teams, score, playerStats };
            await Promise.resolve(onEndMatch(result));
        } finally {
            setIsEnding(false);
        }
    };

    const handleOpenPlayerPicker = () => setIsPlayerPickerOpen(true);
    const handleClosePlayerPicker = () => setIsPlayerPickerOpen(false);
    const handleSelectPlayerFromPicker = (player, teamKey) => {
        setIsPlayerPickerOpen(false);
        if (player) onPlayerAction(player, teamKey);
    };

    return (
        <>
            <ConfirmationModal isOpen={showFinish} title={tr("Encerrar partida?")} message={tr("Confirme o placar antes de finalizar.")} onConfirm={() => { setShowFinish(false); handleEndMatchClick(); }} onClose={() => setShowFinish(false)} t={t}/>

            <TimerAdjustModal
                isOpen={isTimerAdjustOpen}
                onClose={() => setIsTimerAdjustOpen(false)}
                onConfirm={onSetTimer}
                t={t}
            />

            <ReplaceTeamModal
                isOpen={isReplaceTeamOpen}
                onClose={() => setIsReplaceTeamOpen(false)}
                teams={teams}
                waitingTeams={waitingTeams}
                onConfirm={(teamKey, waitingIdx) => { onReplaceTeam(teamKey, waitingIdx); }}
                t={t}
            />

            <NotesModal
                isOpen={isNotesOpen}
                notes={notes}
                onChange={onNotesChange}
                onClose={() => setIsNotesOpen(false)}
                t={t}
            />

            <PlayerActionModal
                isOpen={!!playerForAction?.player && !isAssistModalOpen}
                onClose={() => onPlayerAction(null, null)}
                player={playerForAction?.player}
                onStat={(stat) => onSelectAssister(null, stat)}
                onGoal={onGoal}
                onSwap={onInitiateTeamSwap ? () => onInitiateTeamSwap(playerForAction.player, playerForAction.teamKey) : undefined}
                onSubstitute={() => {
                    if (onInitiateSubstitution && playerForAction?.player) {
                        onInitiateSubstitution(playerForAction.player);
                    }
                }}
                t={t}
            />

            <AssistSelectorModal
                isOpen={isAssistModalOpen}
                onClose={() => onSelectAssister(null, null, true)}
                teammates={teammates}
                onSelectAssister={(assisterId) => onSelectAssister(assisterId, 'goals')}
                t={t}
            />

            <ConfirmationModal
                isOpen={showConfirm}
                title={t('Confirmar Acrescimo')}
                message={t('Deseja adicionar 1 minuto ao cronometro?')}
                onConfirm={() => { onAddMinute(); setShowConfirm(false); }}
                onClose={() => setShowConfirm(false)}
                t={t}
            />

            <div className="rdp-live space-y-4">
                <section className="rdp-live-scoreboard">
                    <div className="rdp-live-top"><span className={isPaused ? "rdp-live-status paused" : "rdp-live-status"}><i/>{isPaused ? tr("PAUSADA") : tr("AO VIVO")}</span><button onClick={() => setIsNotesOpen(true)} aria-label={tr("Anotações")}><LucideFileText size={19}/></button></div>
                    <div className="rdp-live-score">
                        <div className="rdp-live-club a"><span>A</span><strong>{tr("Time A")}</strong></div>
                        <div className="rdp-live-result"><strong>{score.teamA}<em>:</em>{score.teamB}</strong><button className="rdp-live-time" onClick={() => setIsTimerAdjustOpen(true)} aria-label={tr("Ajustar cronômetro")}>{formatTime(timeLeft)} <LucideTimer size={15}/></button></div>
                        <div className="rdp-live-club b"><span>B</span><strong>{tr("Time B")}</strong></div>
                    </div>
                    <div className="rdp-live-controls">
                        <button onClick={onTogglePause} className="rdp-live-primary">{isPaused ? <LucidePlay size={19}/> : <LucidePause size={19}/>} {isPaused ? tr("Retomar") : tr("Pausar")}</button>
                        <button onClick={()=>setShowConfirm(true)}><LucidePlus size={18}/> 1 min</button>
                        <button onClick={onUndo} disabled={!history.length}><LucideUndo size={18}/>{" "+tr("Desfazer")}</button>
                    </div>
                </section>
                <section className="rdp-live-lineups">
                    <header><div><h3>{tr("Em campo")}</h3><p>{tr("Toque no jogador para registrar uma ação.")}</p></div><button onClick={handleOpenPlayerPicker} aria-label={tr("Selecionar jogador")}><LucidePlus size={22}/></button></header>
                    <div className="rdp-live-pitch">
                        {['teamA','teamB'].map((key,index)=><div className={'rdp-live-team '+(index?'b':'a')} key={key}><h4>{tr("Time")+" "}{index?'B':'A'}</h4>{(teams?.[key]||[]).filter(Boolean).map(player=><button key={player.id} onClick={()=>onPlayerAction(player,key)} className="rdp-live-player"><span className="rdp-live-avatar">{player.photoURL?<img src={player.photoURL} alt="" loading="lazy"/>:(player.name||'?').split(/\s+/).slice(0,2).map(n=>n[0]).join('')}</span><span className="rdp-live-player-name"><strong>{player.name}</strong><small>{player.position||tr("Jogador")}</small></span>{playerStats?.[player.id]?.goals>0&&<span className="rdp-live-goals"><LucideGoal size={13}/>{playerStats[player.id].goals}</span>}</button>)}</div>)}
                    </div>
                </section>
                {!disableFab && <div className="rdp-live-tools"><button onClick={openBench}><LucideArrowLeftRight size={19}/>{tr("Reservas")}</button><button onClick={openQueue}><LucideTimer size={19}/>{tr("Fila (")}{waitingTeams.length})</button><button onClick={()=>setIsReplaceTeamOpen(true)}><LucideRefreshCw size={19}/>{tr("Trocar time")}</button><button onClick={openCreatePlayer}><LucidePlus size={19}/>{tr("Jogador")}</button></div>}
                {/* Timeline de Eventos */}
                <div className="rounded-2xl border border-gray-800 bg-black/60 p-3 sm:p-5">
                    <div className="flex items-center justify-between">
                        <h3 className="text-[10px] font-semibold uppercase tracking-[0.45em] text-yellow-400">{t('Eventos')}</h3>
                        <span className="text-[10px] text-gray-500">{t('tempo real')}</span>
                    </div>
                    <div className="mt-3 sm:mt-4 max-h-40 sm:max-h-56 space-y-2 sm:space-y-3 overflow-y-auto pr-1">
                        {timelineEvents.length === 0 && (
                            <div className="text-xs text-gray-500">{t('Nenhum evento registrado ainda.')}</div>
                        )}
                        {timelineEvents.map((event) => {
                            const { Icon, iconClass, iconWrapperClass, chipClass, accentBarClass, glowClass } = getEventVisual(event.type);
                            return (
                                <div
                                    key={event.id}
                                    className="group relative overflow-hidden rounded-xl border border-gray-800 bg-gray-900/70 px-4 py-3 transition-all duration-200 hover:border-gray-700 hover:bg-gray-900"
                                >
                                    <span className={`pointer-events-none absolute inset-y-0 left-0 w-1 bg-gradient-to-b ${accentBarClass}`} />
                                    <div className="relative flex items-start gap-4">
                                        <div className="flex w-14 flex-col items-center gap-1 pt-1">
                                            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${chipClass}`}>
                                                {formatMinuteLabel(event.minute)}
                                            </span>
                                            {getTeamLabel(event.teamKey) && (
                                                <span className="text-[9px] font-semibold uppercase tracking-[0.3em] text-gray-500">
                                                    {getTeamLabel(event.teamKey)}
                                                </span>
                                            )}
                                        </div>
                                        <div className="relative mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center">
                                            <div className={`flex h-full w-full items-center justify-center rounded-full ${iconWrapperClass}`}>
                                                <Icon className={`h-5 w-5 ${iconClass}`} />
                                            </div>
                                            <span className={`pointer-events-none absolute inset-0 -z-10 rounded-full blur-xl transition-opacity duration-300 ${glowClass}`} />
                                        </div>
                                        <div className="flex-1">
                                            <p className="text-sm font-semibold text-gray-100">{renderEventDescription(event)}</p>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Anotações da Partida */}
                <button
                    onClick={() => setIsNotesOpen(true)}
                    className="w-full rounded-2xl border border-gray-800 bg-black/60 p-4 text-left hover:border-yellow-500/40 hover:bg-gray-900/50 active:scale-[0.99] active:brightness-110 transition-all group"
                >
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <LucideFileText className="h-4 w-4 text-yellow-400" />
                            <span className="text-[10px] font-semibold uppercase tracking-[0.45em] text-yellow-400">
                                {t('Anotações')}
                            </span>
                        </div>
                        <span className="text-[10px] text-gray-500 group-hover:text-gray-400">{t('clique para editar')}</span>
                    </div>
                    <p className={`mt-2 text-sm ${notes ? 'text-gray-300' : 'text-gray-600 italic'} line-clamp-2`}>
                        {notes || t('Nenhuma anotação ainda. Clique para registrar observações da partida.')}
                    </p>
                </button>

                <button className="rdp-live-finish" disabled={isEnding} onClick={()=>setShowFinish(true)}>{isEnding?tr("Encerrando..."):tr("Encerrar partida")}</button>
            </div>

            <PlayerPickerModal
                isOpen={isPlayerPickerOpen}
                onClose={handleClosePlayerPicker}
                teams={teams}
                onSelect={handleSelectPlayerFromPicker}
                t={t}
            />
        </>
    );
};

export default LiveMatchTracker;
