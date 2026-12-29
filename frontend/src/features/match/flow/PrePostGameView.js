import {useTranslation as useUiTranslation} from '../../../utils/useTranslation';
import React,{useState} from 'react';
import ConfirmationModal from '../../../components/ConfirmationModal';
import { LucideEdit, LucideShieldCheck, LucideUndo, LucideFileText } from 'lucide-react';

const PrePostGameView = ({
    step,
    teamA = [],
    teamB = [],
    allTeams = [],
    benchIndex,
    benchPlayers = [],
    prioritizeArrival=false,
    benchPreferenceIds = new Set(),
    waitingTeamEntries = [],
    matchHistory = [],
    isEditModeActive,
    showBenchPanel,
    notes = '',
    onNotesChange = () => {},
    onToggleEditMode = () => {},
    onToggleBenchPanel = () => {},
    onOpenBenchConfig = () => {},
    onAddFromBenchToTeam = () => {},
    onReorderQueue = () => {},
    onStartNextMatch = () => {},
    onForceEndSession = () => {},
    onBackToConfig = () => {},
    onCreatePlayer,
    renderTeamCard = () => null,
    t = (s) => s,
}) => {
    const {t:tr,language:uiLocale}=useUiTranslation();
    const [confirmEnd,setConfirmEnd]=useState(false);
    const lastMatch=matchHistory.at(-1);

    const renderWaitingTeams = () => waitingTeamEntries.map(({players, index}, idx) => (
        <div key={index} className="flex flex-col gap-2 items-center">
            {renderTeamCard(players, index)}
            {isEditModeActive && (
                <div className="flex gap-2 mt-2">
                    <button aria-label={tr("Subir na fila")} onClick={() => onReorderQueue(idx, 'up')} disabled={idx === 0}
                        className="bg-gray-700 p-2 rounded-full hover:bg-blue-600 disabled:opacity-50 active:scale-95 transition-all">
                        <LucideUndo className="w-4 h-4 transform rotate-90" />
                    </button>
                    <button aria-label={tr("Descer na fila")} onClick={() => onReorderQueue(idx, 'down')} disabled={idx === waitingTeamEntries.length - 1}
                        className="bg-gray-700 p-2 rounded-full hover:bg-blue-600 disabled:opacity-50 active:scale-95 transition-all">
                        <LucideUndo className="w-4 h-4 transform -rotate-90" />
                    </button>
                </div>
            )}
        </div>
    ));
    return (
        <div className="rdp-prepost text-center rounded-2xl p-4 sm:p-8">
            <ConfirmationModal isOpen={confirmEnd} title="Encerrar Pelada?" message="Todas as partidas já realizadas serão salvas na pelada. Depois disso não haverá próxima partida nesta pelada." onClose={()=>setConfirmEnd(false)} onConfirm={()=>{setConfirmEnd(false);onForceEndSession();}} t={t}/>
            <h2 className="text-2xl sm:text-3xl font-bold text-yellow-400 mb-2">
                {isEditModeActive ? tr("Modo de Edição") : (step === 'post_game' ? tr("Fim da Partida") : tr("Próxima Partida"))}
            </h2>
            <p className="text-gray-400 mb-6">
                {isEditModeActive ? tr("Organize os jogadores e os próximos times.") : tr("Visualize os times ou inicie a Próxima partida.")}
            </p>
            {step==="post_game"&&lastMatch&&<div className="rdp-panel mx-auto mb-5 max-w-md p-4 text-center"><p className="text-sm text-gray-300">{tr("Pelada em andamento")}</p><p className="text-xs text-gray-400">{tr("Último placar")}</p><strong className="text-3xl font-black tabular-nums">{lastMatch.score?.teamA??0} : {lastMatch.score?.teamB??0}</strong><p className="text-sm text-gray-300 mt-2">{matchHistory.length} {tr(matchHistory.length===1?"partida concluída":"partidas concluídas")}</p></div>}
            {step === 'pre_game' && (matchHistory || []).length === 0 && (
                <div className="flex justify-center mb-4">
                    <button
                        onClick={onBackToConfig}
                        className="bg-gray-700 hover:bg-gray-600 text-white font-bold py-2 px-6 rounded-lg active:scale-95 transition-all"
                    >{tr("Voltar para Configurar")}</button>
                </div>
            )}
            <div className="rdp-match-management flex flex-wrap justify-center gap-2 mb-6">
                {onCreatePlayer && (
                    <button
                        onClick={onCreatePlayer}
                        className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-2 px-6 rounded-lg active:scale-95 transition-all"
                    >
                        {t('Adicionar Jogador')}
                    </button>
                )}
                {step === 'pre_game' && (
                    <button
                        onClick={onOpenBenchConfig}
                        className="bg-gray-700 hover:bg-gray-600 text-white font-bold py-2 px-6 rounded-lg active:scale-95 transition-all"
                    >
                        {t('Configurar Banco')}
                    </button>
                )}
                {!isEditModeActive ? (
                    <button
                        onClick={() => onToggleEditMode(true)}
                        className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-2 px-6 rounded-lg flex items-center gap-2 active:scale-95 transition-all"
                    >
                        <LucideEdit className="w-4 h-4" />{" "+tr("Editar Partida")}</button>
                ) : (
                    <button
                        onClick={() => onToggleEditMode(false)}
                        className="bg-green-600 hover:bg-green-500 text-white font-bold py-2 px-6 rounded-lg flex items-center gap-2 active:scale-95 transition-all"
                    >
                        <LucideShieldCheck className="w-4 h-4" />{" "+tr("Salvar Alterações")}</button>
                )}
            </div>
            <div className="rdp-prepost-teams mb-6">
                {renderTeamCard(teamA, 0)}
                <div className="rdp-versus">VS</div>
                {teamB.length > 0 ? renderTeamCard(teamB, 1) : (
                    <div className="rdp-team-card flex items-center justify-center">
                        <h3 className="text-yellow-400 font-bold text-xl">{tr("Sem desafiantes")}</h3>
                    </div>
                )}
            </div>

            {/* Anotações da Partida */}
            <div className="mx-auto max-w-2xl mb-6 rounded-2xl border border-gray-800 bg-black/40 p-4 text-left">
                <div className="flex items-center gap-2 mb-3">
                    <LucideFileText className="h-4 w-4 text-yellow-400" />
                    <span className="text-[10px] font-semibold uppercase tracking-[0.45em] text-yellow-400">
                        {t('Anotações da Partida')}
                    </span>
                </div>
                <textarea
                    value={notes}
                    onChange={(e) => onNotesChange(e.target.value)}
                    placeholder={t('Registre observações, destaques ou lembretes...')}
                    rows={3}
                    className="w-full rounded-xl border border-gray-700 bg-gray-900 px-4 py-3 text-sm text-white placeholder-gray-600 focus:border-yellow-500 focus:outline-none resize-none"
                />
            </div>

            {isEditModeActive && (
                <>
                    <button
                        onClick={onToggleBenchPanel}
                        className="inline-flex items-center gap-2 rounded-full text-black px-4 py-2 shadow mb-4 bg-yellow-400 hover:bg-yellow-300 font-semibold active:scale-95 transition-all"
                    >
                        {`Reservas (${benchPlayers.length})`}
                    </button>
                    {showBenchPanel && (
                        <div className="mx-auto max-w-3xl rounded-xl border border-yellow-500/30 bg-[#111111]/95 p-4 shadow-2xl mb-6">
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="text-sm font-bold text-yellow-300">{tr("Jogadores disponíveis")}</h3>
                                <button
                                    onClick={onToggleBenchPanel}
                                    className="text-slate-300 hover:text-white active:scale-95 transition-all"
                                >
                                    X
                                </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {benchPlayers.length === 0 ? (
                                    <p className="text-xs text-slate-400">{tr("Nenhum jogador disponível.")}</p>
                                ) : (
                                    benchPlayers.map((p,index) => {
                                        const avatar = p.photoURL || p.avatarURL || null;
                                        const initials = p.name ? p.name.split(' ').map(s => s[0]).join('').slice(0, 2).toUpperCase() : '?';
                                        return (
                                            <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg border border-yellow-500/20 bg-gray-800/40 px-3 py-2">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <div className="h-8 w-8 rounded-full overflow-hidden bg-gray-700 flex items-center justify-center text-xs font-bold">
                                                        {avatar ? (
                                                            <img src={avatar} alt={p.name} className="h-full w-full object-cover" />
                                                        ) : (
                                                            <span>{initials}</span>
                                                        )}
                                                    </div>
                                                    <span className="text-sm font-semibold text-white truncate">
                                                        {prioritizeArrival?`${index+1}. `:''}{p.name}
                                                        {prioritizeArrival&&index===0&&<small className="block text-emerald-300">{tr("Prioridade na reserva")}</small>}
                                                        {benchPreferenceIds.has(p.id) && <span className="ml-1 text-[10px] text-yellow-300 uppercase">({t('fixo no banco')})</span>}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <select
                                                        className="bg-gray-800 text-white text-xs rounded p-1 border border-gray-600"
                                                        onChange={(e) => onAddFromBenchToTeam(p, Number(e.target.value))}
                                                        defaultValue={0}
                                                    >
                                                        {allTeams.slice(0, benchIndex).map((_, idx) => {
                                                            const label = `Time ${String.fromCharCode(65 + idx)}`;
                                                            return (
                                                                <option key={idx} value={idx}>{tr(label)}</option>
                                                            );
                                                        })}
                                                    </select>
                                                    <button onClick={() => { /* action via select */ }} className="hidden"></button>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>
                    )}
                </>
            )}
            {waitingTeamEntries.length > 0 && (
                <div className="mb-6">
                    <h3 className="text-xl font-bold text-gray-400 mb-4">{tr("Times na Fila")}</h3>
                    <div className="flex flex-wrap gap-4 justify-center">
                        {renderWaitingTeams()}
                    </div>
                </div>
            )}
            <div className="flex flex-col sm:flex-row justify-center gap-4 mt-8 border-t border-gray-700 pt-6">
                <button
                    onClick={onStartNextMatch}
                    disabled={!teamA?.length || !teamB?.length}
                    className="bg-yellow-400 hover:bg-yellow-300 text-black font-bold py-3 px-8 rounded-lg text-lg disabled:bg-gray-600 disabled:text-gray-400 disabled:cursor-not-allowed active:scale-95 transition-all"
                >{step==="pre_game"&&!matchHistory.length?tr("Começar primeira partida"):tr("Começar Próxima Partida")}</button>
                {matchHistory.length>0&&<button
                    onClick={()=>setConfirmEnd(true)}
                    className="bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-6 rounded-lg text-lg active:scale-95 transition-all"
                >{tr("Encerrar Pelada")}</button>}
            </div>
        </div>
    );
};

export default PrePostGameView;
