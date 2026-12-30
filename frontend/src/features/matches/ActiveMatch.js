import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';

import useLiveMatchPersistence from './hooks/useLiveMatchPersistence';
import { getRemainingSeconds, useMatchClock } from './hooks/useMatchClock';
import { addLatePlayer, substituteFromBench as runSubstitution, swapPlayersBetweenTeams as runTeamSwap } from './services/matchCommands';
import { clearLiveMatchState } from './services/matchLocalStorage';
import countParticipants from './utils/countParticipants';
import { getActiveTeamOptions, getAvailableSubstitutes, getBenchQueue, getPlayingTeams, getWaitingTeams } from './utils/matchStateSelectors';
import rebuildTeamsIfNeeded from './utils/rebuildTeamsIfNeeded';
import { buildResultsPerPlayer, buildFinalMatchParticipants, deepClone, fillPlayerStats, removeTimelineAction } from './utils/matchTransformers';
import LatePlayerModal from './components/LatePlayerModal';
import QueuePanel from './components/QueuePanel';
import QuickAddModal from './components/QuickAddModal';
import LiveMatchTracker from './components/LiveMatchTracker';
import ReservePanel from './components/ReservePanel';
import SubstitutionModal from './components/SubstitutionModal';
import TeamSwapModal from './components/TeamSwapModal';

const ActiveMatch = ({
    teams: allTeams,
    reservePriorityIds,
    numberOfTeams = 2,
    activeTeamIds = [0, 1],
    onMatchEnd,
    onTeamsChange,
    onActiveTeamIdsChange = () => {},
    groupId,
    matchId,
    currentUserId,
    availablePlayers = [],
    initialDurationSec = 10 * 60,
    visible = true,
    notes = "",
    onNotesChange = () => {},
    t,
}) => {
    const { clock, timeLeft, isPaused, refresh: resumeTimer, restoreClock, toggle: handleTogglePause, addMinute: handleAddMinute, setDuration: handleSetTimer } = useMatchClock(initialDurationSec, visible);
    const [conflictDraft,setConflictDraft]=useState(null);
    const [score, setScore] = useState({ teamA: 0, teamB: 0 });
    const [playerStats, setPlayerStats] = useState({});
    const [history, setHistory] = useState([]);
    const [eventTimeline, setEventTimeline] = useState([]);

    // Estados dos Modais
    const [playerForAction, setPlayerForAction] = useState(null);
    const [isAssistModalOpen, setIsAssistModalOpen] = useState(false);
    const [goalScorerInfo, setGoalScorerInfo] = useState(null);
    const [isSubModalOpen, setIsSubModalOpen] = useState(false);
    const [showBench, setShowBench] = useState(false);
    const [showQueue, setShowQueue] = useState(false);
    const [playerToSubstitute, setPlayerToSubstitute] = useState(null);
    const [playerToSwap, setPlayerToSwap] = useState(null);
    const [isSwapModalOpen, setIsSwapModalOpen] = useState(false);
    const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
    const [isLatePlayerModalOpen, setIsLatePlayerModalOpen] = useState(false);
    const [actionFeedback, setActionFeedback] = useState(null);
    const [isProcessingAction, setIsProcessingAction] = useState(false);
    const feedbackTimeoutRef = useRef(null);

    const startedAtRef = useRef(Date.now());
    const finishingRef = useRef(false);
    const rebuiltTeamsState = useMemo(() => rebuildTeamsIfNeeded({
        teams: allTeams,
        numberOfTeams,
    }), [allTeams, numberOfTeams]);
    const safeAllTeams = rebuiltTeamsState.allTeams;

    useEffect(() => {
        if (rebuiltTeamsState.changed && onTeamsChange) {
            onTeamsChange(rebuiltTeamsState.allTeams);
        }
    }, [onTeamsChange, rebuiltTeamsState.allTeams, rebuiltTeamsState.changed]);

    const teamsInPlay = useMemo(() => getPlayingTeams({
        allTeams: safeAllTeams,
        numberOfTeams,
        activeTeamIds,
    }), [activeTeamIds, numberOfTeams, safeAllTeams]);
    const teammates = useMemo(() => {
        if (!goalScorerInfo || !teamsInPlay.teamA || !teamsInPlay.teamB) return [];
        const teamList = goalScorerInfo.teamKey === 'teamA' ? teamsInPlay.teamA : teamsInPlay.teamB;
        return teamList.filter(p => p && p.id !== goalScorerInfo.player.id);
    }, [goalScorerInfo, teamsInPlay]);
    const activeTeamOptions = useMemo(() => getActiveTeamOptions({
        allTeams: safeAllTeams,
        numberOfTeams,
        activeTeamIds,
    }), [activeTeamIds, numberOfTeams, safeAllTeams]);
    const availableSubsForPlayer = useMemo(() => getAvailableSubstitutes({
        allTeams: safeAllTeams,
        numberOfTeams,
        activeTeamIds,
        reservePriorityIds,
    }), [activeTeamIds, numberOfTeams, safeAllTeams,reservePriorityIds]);
    const availableSwapTargets = useMemo(() => {
        if (!playerToSwap?.player?.id || !playerToSwap?.teamKey) return [];
        const targetTeam = playerToSwap.teamKey === 'teamA'
            ? (teamsInPlay.teamB || [])
            : (teamsInPlay.teamA || []);
        return targetTeam.filter((player) => player && player.id !== playerToSwap.player.id);
    }, [playerToSwap, teamsInPlay]);

    const persistLiveMatchNow = useLiveMatchPersistence({
        groupId,
        matchId,
        allTeams: safeAllTeams,
        numberOfTeams,
        activeTeamIds,
        timeLeft: clock.timeLeft,
        isPaused: clock.isPaused,
        score,
        playerStats,
        history,
        eventTimeline,
        startedAtRef,
        suspendedRef: finishingRef,
        onConflict: setConflictDraft,
        timeLeftUpdatedAt: clock.timeLeftUpdatedAt,
        setAllTeams: onTeamsChange,
        setActiveTeamIds: onActiveTeamIdsChange,
        restoreClock,
        setScore,
        setPlayerStats,
        setHistory,
        setEventTimeline,
    });

    // Native lifecycle supplements the browser visibility/focus events.
    const persistNowRef = useRef(persistLiveMatchNow);
    useEffect(() => { persistNowRef.current = persistLiveMatchNow; }, [persistLiveMatchNow]);
    useEffect(() => {
        const saveOnHide = () => {
            if (document.visibilityState === 'hidden') persistNowRef.current();
        };
        const saveOnPageHide = () => persistNowRef.current();
        document.addEventListener('visibilitychange', saveOnHide);
        window.addEventListener('pagehide', saveOnPageHide);
        let cancelled = false;
        const handles = [];
        if (Capacitor.isNativePlatform()) {
            import('@capacitor/app').then(async ({App}) => {
                for (const [event, handler] of [['resume', resumeTimer], ['pause', saveOnPageHide]]) {
                    if (cancelled) return;
                    const handle = await App.addListener(event, handler);
                    if (cancelled) await handle.remove(); else handles.push(handle);
                }
            }).catch(error => console.error('Falha no ciclo de vida da partida:', error));
        }
        return () => {
            cancelled = true;
            document.removeEventListener('visibilitychange', saveOnHide);
            window.removeEventListener('pagehide', saveOnPageHide);
            handles.forEach(handle => handle.remove().catch(() => {}));
        };
    }, [resumeTimer]);
    const findPlayerById = (playerId) => {
        for (const team of safeAllTeams) {
            if (!Array.isArray(team)) continue;
            const found = team.find((member) => member?.id === playerId);
            if (found) return found;
        }
        return null;
    };

    const getCurrentMinuteStamp = () => {
        const elapsed = Math.max(initialDurationSec - getRemainingSeconds(clock), 0);
        return Math.floor(elapsed / 60);
    };

    const recordTimelineEvent = (payload) => {
        setEventTimeline((prev) => [
            ...prev,
            {
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                ...payload,
            },
        ]);
    };

    const handleReplaceTeam = (teamKey, waitingTeamIndex) => {
        if (isProcessingAction || finishingRef.current) return;
        const activeIdx = teamKey === 'teamA' ? (activeTeamIds[0] ?? 0) : (activeTeamIds[1] ?? 1);
        const validWaiting = (waitingTeams || []).filter(wt => Array.isArray(wt) && wt.length > 0);
        const replacement = validWaiting[waitingTeamIndex];
        if (!replacement) return;

        // Find actual index of the replacement team in safeAllTeams
        const replacementAllTeamsIdx = safeAllTeams.findIndex(team =>
            Array.isArray(team) &&
            team.length === replacement.length &&
            team.every((p, i) => p?.id === replacement[i]?.id)
        );
        if (replacementAllTeamsIdx === -1) return;

        const currentTeam = safeAllTeams[activeIdx] || [];
        recordTimelineEvent({type: "teamReplacement", teamKey, outIds: currentTeam.map(p => p.id), inIds: replacement.map(p => p.id), minute: getCurrentMinuteStamp()});
        const nextTeams = safeAllTeams.map((team, idx) => {
            if (idx === activeIdx) return [...replacement];
            if (idx === replacementAllTeamsIdx) return [...currentTeam];
            return team ? [...team] : [];
        });
        const rebuiltState = rebuildTeamsIfNeeded({ teams: nextTeams, numberOfTeams });
        onTeamsChange?.(rebuiltState.allTeams);
    };

    const handleUndo = () => {
        if (isProcessingAction || finishingRef.current) return;
        if (history.length === 0) return;
        const lastState = history[history.length - 1];
        setScore(lastState.score);
        setPlayerStats(lastState.playerStats);
        setHistory(history.slice(0, -1));
        setEventTimeline((prev) => removeTimelineAction(prev, lastState.actionId));
    };

    const handleGoal = () => {
        if (!playerForAction) return;
        setGoalScorerInfo(playerForAction);
        setIsAssistModalOpen(true);
        setPlayerForAction(null);
    };

    const handleSelectAssister = (assisterId, stat, cancel = false) => {
        if (cancel) {
            setIsAssistModalOpen(false);
            setGoalScorerInfo(null);
            return;
        }
        const selected = goalScorerInfo || playerForAction;
        if (!selected || isProcessingAction || finishingRef.current) return;
        const { player, teamKey } = selected;
        if (!['teamA','teamB'].includes(teamKey) || !teamsInPlay[teamKey]?.some(p => p.id === player?.id)) return;
        if (assisterId && (!teamsInPlay[teamKey]?.some(p => p.id === assisterId) || assisterId === player.id)) return;
        const statToUpdate = stat || 'goals';
        if (!['goals','ownGoals','assists','dribbles','tackles','saves','failures','yellowCards','redCards'].includes(statToUpdate)) return;

        const actionId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        setHistory(prev => [...prev, { actionId, score: { ...score }, playerStats: deepClone(playerStats) }]);

        setPlayerStats(prev => {
            const newPlayerStats = { ...prev };
            const pStats = fillPlayerStats(newPlayerStats[player.id]);
            newPlayerStats[player.id] = { ...pStats, [statToUpdate]: (pStats[statToUpdate] || 0) + 1 };
            if (assisterId) {
                const aStats = fillPlayerStats(newPlayerStats[assisterId]);
                newPlayerStats[assisterId] = { ...aStats, assists: (aStats.assists || 0) + 1 };
            }
            return newPlayerStats;
        });

        if (statToUpdate === 'goals') {
            setScore(prev => ({ ...prev, [teamKey]: prev[teamKey] + 1 }));
        } else if (statToUpdate === 'ownGoals') {
            const oppKey = teamKey === 'teamA' ? 'teamB' : 'teamA';
            setScore(prev => ({ ...prev, [oppKey]: prev[oppKey] + 1 }));
        }

        const minuteStamp = getCurrentMinuteStamp();
        const baseEvent = {
            actionId,
            teamKey,
            minute: minuteStamp,
            playerId: player?.id,
            playerName: player?.name || t('Jogador'),
        };

        if (statToUpdate === 'goals') {
            const assister = assisterId ? findPlayerById(assisterId) : null;
            const assistName = assister ? (assister.name || null) : null;
            recordTimelineEvent({
                type: 'goal',
                assistName,
                ...baseEvent,
            });
            if (assister) {
                // Also log an explicit assist event entry
                recordTimelineEvent({
                    type: 'assist',
                    actionId,
                    teamKey,
                    minute: minuteStamp,
                    playerId: assister.id,
                    playerName: assister.name || t('Jogador'),
                });
            }
        } else if (statToUpdate === 'ownGoals') {
            recordTimelineEvent({
                type: 'ownGoal',
                ...baseEvent,
            });
        } else {
            const typeMap = {
                assists: 'assist',
                dribbles: 'dribble',
                tackles: 'tackle',
                failures: 'failure',
                saves: 'save',
            };
            const normalizedType = typeMap[statToUpdate] || statToUpdate;
            recordTimelineEvent({
                type: normalizedType,
                ...baseEvent,
            });
        }

        setIsAssistModalOpen(false);
        setGoalScorerInfo(null);
        setPlayerForAction(null);
    };
    
    const handleInitiateSubstitution = (player) => {
        setPlayerToSubstitute(player);
        setIsSubModalOpen(true);
        setPlayerForAction(null);
    };

    const handleInitiateTeamSwap = (player, teamKey) => {
        setPlayerToSwap({ player, teamKey });
        setIsSwapModalOpen(true);
        setPlayerForAction(null);
    };

    const showFeedback = (type, message) => {
        if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
        setActionFeedback({ type, message });
        feedbackTimeoutRef.current = setTimeout(() => setActionFeedback(null), type === 'error' ? 6000 : 3500);
    };

    useEffect(() => () => {
        if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
    }, []);

    const handleConfirmSubstitution = async (playerOut, playerIn) => {
        if (isProcessingAction || finishingRef.current) return;
        setIsProcessingAction(true);
        try {
            const committedState=await persistLiveMatchNow({strict:true});
            const nextState = await runSubstitution({
                groupId,
                matchId,
                fromPlayerId: playerOut.id,
                toPlayerId: playerIn.id,
                minute: getCurrentMinuteStamp(),
                liveMatchState: committedState || {
                    groupId,
                    matchId,
                    numberOfTeams,
                    activeTeamIds,
                    allTeams: safeAllTeams,
                    timeLeft: clock.timeLeft,
                    timeLeftUpdatedAt: clock.timeLeftUpdatedAt,
                    isPaused: clock.isPaused,
                    score,
                    playerStats,
                    history,
                    eventTimeline,
                    startedAt: startedAtRef.current,
                },
            });

            if (nextState) {
                persistLiveMatchNow.acceptCommitted(nextState);
                onTeamsChange?.(nextState.allTeams);
                setEventTimeline(nextState.eventTimeline);
                setPlayerStats(nextState.playerStats);
                setHistory(nextState.history);
                setScore(nextState.score);
                restoreClock(nextState);
                showFeedback('success', 'Substituição realizada com sucesso.');
            }
        } catch (error) {
            console.error('Falha ao substituir jogador:', error);
            showFeedback('error', error?.message || 'Não foi possível concluir a substituição.');
        } finally {
            setIsSubModalOpen(false);
            setPlayerToSubstitute(null);
            setIsProcessingAction(false);
        }
    };

    const handleConfirmTeamSwap = async (sourcePlayer, targetPlayer) => {
        if (isProcessingAction || finishingRef.current) return;
        setIsProcessingAction(true);
        try {
            const committedState=await persistLiveMatchNow({strict:true});
            const nextState = await runTeamSwap({
                groupId,
                matchId,
                playerAId: sourcePlayer.id,
                playerBId: targetPlayer.id,
                minute: getCurrentMinuteStamp(),
                liveMatchState: committedState || {
                    groupId,
                    matchId,
                    numberOfTeams,
                    activeTeamIds,
                    allTeams: safeAllTeams,
                    timeLeft: clock.timeLeft,
                    timeLeftUpdatedAt: clock.timeLeftUpdatedAt,
                    isPaused: clock.isPaused,
                    score,
                    playerStats,
                    history,
                    eventTimeline,
                    startedAt: startedAtRef.current,
                },
            });

            if (nextState) {
                persistLiveMatchNow.acceptCommitted(nextState);
                onTeamsChange?.(nextState.allTeams);
                setEventTimeline(nextState.eventTimeline);
                setPlayerStats(nextState.playerStats);
                setHistory(nextState.history);
                setScore(nextState.score);
                restoreClock(nextState);
                showFeedback('success', 'Troca entre times realizada com sucesso.');
            }
        } catch (error) {
            console.error('Falha ao trocar jogadores entre times:', error);
            showFeedback('error', error?.message || 'Não foi possível concluir a troca entre times.');
        } finally {
            setIsSwapModalOpen(false);
            setPlayerToSwap(null);
            setIsProcessingAction(false);
        }
    };

    const benchPlayers = getBenchQueue({
        allTeams: safeAllTeams,
        numberOfTeams,
        activeTeamIds,
        reservePriorityIds,
    });
    const waitingTeams = useMemo(() => {
        return getWaitingTeams({
            allTeams: safeAllTeams,
            numberOfTeams,
            activeTeamIds,
        });
    }, [activeTeamIds, numberOfTeams, safeAllTeams]);

    const resolveTargetTeamIndex = (targetTeamId) => {
        if (typeof targetTeamId === 'number' && Number.isInteger(targetTeamId)) {
            return targetTeamId;
        }

        const normalizedTarget = String(targetTeamId || '').toUpperCase();
        if (normalizedTarget === 'A' || normalizedTarget === 'TEAMA') {
            return activeTeamOptions[0]?.index ?? activeTeamIds[0] ?? 0;
        }
        if (normalizedTarget === 'B' || normalizedTarget === 'TEAMB') {
            return activeTeamOptions[1]?.index ?? activeTeamIds[1] ?? 1;
        }

        return null;
    };

    const handleAddPlayerToTeam = (player, targetTeamId) => {
        if (isProcessingAction || finishingRef.current) return;
        const targetIndex = resolveTargetTeamIndex(targetTeamId);
        if (!player || !Number.isInteger(targetIndex)) return;
        const nextTeams = safeAllTeams.map((team, teamIndex) => {
            const filteredTeam = (team || []).filter((member) => member?.id !== player.id);
            return teamIndex === targetIndex ? [...filteredTeam, player] : filteredTeam;
        });
        while (nextTeams.length <= targetIndex) nextTeams.push([]);
        nextTeams[targetIndex] = [...(nextTeams[targetIndex] || []).filter((member) => member?.id !== player.id), player];
        const rebuiltState = rebuildTeamsIfNeeded({ teams: nextTeams, numberOfTeams });
        if (onTeamsChange) onTeamsChange(rebuiltState.allTeams);
    };

    const handleLatePlayerSubmit = async ({ playerId, playerData, targetIndex }) => {
        if (isProcessingAction || finishingRef.current) return;
        setIsProcessingAction(true);
        try {
            const committedState=await persistLiveMatchNow({strict:true});
            const result = await addLatePlayer({
                groupId,
                matchId,
                userId: currentUserId,
                playerId,
                playerData,
                targetIndex,
                minute: getCurrentMinuteStamp(),
                liveMatchState: committedState || {
                    groupId,
                    matchId,
                    numberOfTeams,
                    activeTeamIds,
                    allTeams: safeAllTeams,
                    timeLeft: clock.timeLeft,
                    timeLeftUpdatedAt: clock.timeLeftUpdatedAt,
                    isPaused: clock.isPaused,
                    score,
                    playerStats,
                    history,
                    eventTimeline,
                    startedAt: startedAtRef.current,
                },
            });

            if (result?.liveMatchState) {
                persistLiveMatchNow.acceptCommitted(result.liveMatchState);
                onTeamsChange?.(result.liveMatchState.allTeams);
                setEventTimeline(result.liveMatchState.eventTimeline);
                setPlayerStats(result.liveMatchState.playerStats);
                setHistory(result.liveMatchState.history);
                setScore(result.liveMatchState.score);
                restoreClock(result.liveMatchState);
                setIsLatePlayerModalOpen(false);
                showFeedback('success', `${result.player?.name || 'Jogador'} entrou na partida.`);
            }
        } catch (error) {
            console.error('Falha ao adicionar jogador fora da lista inicial:', error);
            showFeedback('error', error?.message || 'Não foi possível adicionar o jogador à partida.');
        } finally {
            setIsProcessingAction(false);
        }
    };
    
    return (
        <>
            {conflictDraft && <div role="alert" className="rounded-xl bg-amber-900/80 text-white p-3 m-2 space-y-2">
                <strong>{t('Outra pessoa alterou esta partida. Seu rascunho foi preservado neste aparelho.')}</strong>
                <p>{t('Confira o placar e os eventos locais antes de continuar:')} {conflictDraft.score?.teamA} x {conflictDraft.score?.teamB}</p>
                <details><summary>{t('Ver rascunho')}</summary><pre className="text-xs whitespace-pre-wrap max-h-48 overflow-auto">{JSON.stringify({score:conflictDraft.score,playerStats:conflictDraft.playerStats,eventTimeline:conflictDraft.eventTimeline},null,2)}</pre></details>
                <button className="underline" onClick={()=>setConflictDraft(null)}>{t('Entendi')}</button>
            </div>}
            {actionFeedback && (
                <div
                    role="status"
                    className={`fixed top-4 left-1/2 -translate-x-1/2 z-[9999] max-w-[90vw] rounded-lg px-4 py-3 shadow-lg text-sm font-semibold text-white ${
                        actionFeedback.type === 'error' ? 'bg-red-600' : 'bg-green-600'
                    }`}
                >
                    {actionFeedback.message}
                </div>
            )}
            <SubstitutionModal
                isOpen={isSubModalOpen} 
                onClose={() => setIsSubModalOpen(false)} 
                playerOut={playerToSubstitute} 
                availableSubs={availableSubsForPlayer} 
                prioritizeArrival={Array.isArray(reservePriorityIds)}
                onConfirm={handleConfirmSubstitution}
                t={t}
            />
            <TeamSwapModal
                isOpen={isSwapModalOpen}
                onClose={() => {
                    setIsSwapModalOpen(false);
                    setPlayerToSwap(null);
                }}
                playerToSwap={playerToSwap}
                availableTargets={availableSwapTargets}
                onConfirm={handleConfirmTeamSwap}
                t={t}
            />
            <LatePlayerModal
                isOpen={isLatePlayerModalOpen}
                onClose={() => setIsLatePlayerModalOpen(false)}
                availablePlayers={availablePlayers}
                currentTeams={safeAllTeams}
                numberOfTeams={numberOfTeams}
                onSubmit={handleLatePlayerSubmit}
                t={t}
            />
            <LiveMatchTracker
                teams={teamsInPlay}
                score={score}
                timeLeft={timeLeft}
                notes={notes} onNotesChange={onNotesChange}
                isPaused={isPaused}
                history={history}
                playerStats={playerStats}
                playerForAction={playerForAction}
                isAssistModalOpen={isAssistModalOpen}
                teammates={teammates}
                waitingTeams={waitingTeams}
                onTogglePause={() => { if (!isProcessingAction && !finishingRef.current) handleTogglePause(); }}
                onAddMinute={() => { if (!isProcessingAction && !finishingRef.current) handleAddMinute(); }}
                onSetTimer={seconds => { if (!isProcessingAction && !finishingRef.current) handleSetTimer(seconds); }}
                onReplaceTeam={handleReplaceTeam}
                onUndo={handleUndo}
                onEndMatch={async () => {
                    if (finishingRef.current || isProcessingAction) return;
                    const finishedAt = new Date().toISOString();
                    const startedAtIso = new Date(startedAtRef.current).toISOString();

                    try {
                    finishingRef.current = true;
                    const committedState=await persistLiveMatchNow({strict:true});
                    if(!committedState) throw new Error('Partida ainda não sincronizada.');
                    const finalScore=committedState.score;
                    const finalEvents=deepClone(committedState.eventTimeline || []);
                    const {teams:finalTeams,playerStats:finalStats}=buildFinalMatchParticipants({
                        teams:getPlayingTeams(committedState),allTeams:committedState.allTeams,events:finalEvents,playerStats:committedState.playerStats,
                    });
                    if(countParticipants(finalTeams)===0)throw new Error('Partida sem jogadores.');
                    const resultsPerPlayer=buildResultsPerPlayer({...finalTeams,score:finalScore});
                    await onMatchEnd({
                        expectedLiveRevision: committedState?.revision,
                        teams: finalTeams,
                        score: { ...finalScore },
                        playerStats: finalStats,
                        events: finalEvents,
                        notes,
                        resultsPerPlayer,
                        startedAt: startedAtIso,
                        endedAt: finishedAt,
                    });
                    clearLiveMatchState(groupId);
                    } catch (error) {
                        finishingRef.current = false;
                        showFeedback('error', 'Não foi possível salvar a partida. Ela permanece aberta; tente novamente.');
                        console.error(error);
                    }
                }}
                onPlayerAction={(player, teamKey) => setPlayerForAction(player ? { player, teamKey } : null)}
                onGoal={handleGoal}
                onSelectAssister={handleSelectAssister}
                onInitiateSubstitution={handleInitiateSubstitution}
                onInitiateTeamSwap={handleInitiateTeamSwap}
                timelineEvents={eventTimeline}
                openCreatePlayer={() => setIsLatePlayerModalOpen(true)}
                openBench={() => setShowBench(true)}
                openQueue={() => setShowQueue(true)}
                disableFab={isQuickAddOpen || isLatePlayerModalOpen || isSwapModalOpen}
                t={t}
            />


            {showBench && (
                <ReservePanel
                    isOpen={showBench}
                    onClose={() => setShowBench(false)}
                    reserves={benchPlayers}
                    prioritizeArrival={Array.isArray(reservePriorityIds)}
                    teamOptions={activeTeamOptions}
                    teamLabels={activeTeamOptions.map((option) => option.activeLabel)}
                    excludeIndices={[]}
                    onAddToTeam={handleAddPlayerToTeam}
                    title={t('Jogadores disponíveis')}
                />
            )}

            <QueuePanel
                isOpen={showQueue}
                waitingTeams={waitingTeams}
                onClose={() => setShowQueue(false)}
                t={t}
            />

            <QuickAddModal
                isOpen={isQuickAddOpen}
                benchPlayers={benchPlayers}
                teamOptions={activeTeamOptions}
                onAddToTeam={handleAddPlayerToTeam}
                onClose={() => setIsQuickAddOpen(false)}
                t={t}
            />
        </>
    );
};

export default ActiveMatch;

