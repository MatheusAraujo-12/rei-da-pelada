import { useLayoutEffect, useRef } from 'react';

import { loadMatchFlowState, saveMatchFlowConfig, saveMatchFlowSession } from '../services/matchLocalStorage';

export const useMatchFlowPersistence = ({
    groupId,
    step,
    allTeams,
    activeTeamIds,
    matchHistory,
    sessionPlayerStats,
    sessionNotes,
    winnerStreak,
    selectedPlayerIds,
    arrivalPlayerIds,
    reservePriorityIds,
    benchPreferenceIds,
    numberOfTeams,
    drawType,
    streakLimit,
    tieBreakerRule,
    setupMode,
    matchDurationMin,
    playersPerTeam,
    liveMatchId,
    setStep,
    setAllTeams,
    setActiveTeamIds,
    setMatchHistory,
    setSessionPlayerStats,
    setSessionNotes,
    setWinnerStreak,
    setSelectedPlayerIds,
    setArrivalPlayerIds,
    setReservePriorityIds,
    setBenchPreferenceIds,
    setNumberOfTeams,
    setDrawType,
    setStreakLimit,
    setTieBreakerRule,
    setSetupMode,
    setMatchDurationMin,
    setPlayersPerTeam,
    setLiveMatchId,
}) => {
    const skipInitialSave = useRef(false);
    const hydrated = useRef(false);
    useLayoutEffect(() => {
        try {
            if (hydrated.current) return;
            hydrated.current = true;
            const savedState = loadMatchFlowState(groupId);
            skipInitialSave.current = Boolean(savedState.config || savedState.session);
            if (savedState.config) {
                setSelectedPlayerIds(new Set(savedState.config.selectedPlayerIds || []));
                setArrivalPlayerIds(savedState.config.arrivalPlayerIds || []);
                setReservePriorityIds(savedState.config.reservePriorityIds || []);
                setNumberOfTeams(savedState.config.numberOfTeams || 2);
                setDrawType(savedState.config.drawType || 'self');
                setStreakLimit(savedState.config.streakLimit ?? 2);
                setTieBreakerRule(savedState.config.tieBreakerRule || 'winnerStays');
                setSetupMode(savedState.config.setupMode || 'auto');
                setBenchPreferenceIds(new Set(savedState.config.benchPreferenceIds || []));
                if (typeof savedState.config.matchDurationMin === 'number') setMatchDurationMin(savedState.config.matchDurationMin);
                if (typeof savedState.config.playersPerTeam === 'number') setPlayersPerTeam(savedState.config.playersPerTeam);
            }

            if (savedState.session && Array.isArray(savedState.session.allTeams)) {
                setStep(savedState.session.step);
                setAllTeams(savedState.session.allTeams);
                setActiveTeamIds(savedState.session.activeTeamIds || [0, 1]);
                setMatchHistory(savedState.session.matchHistory || []);
                setSessionPlayerStats(savedState.session.sessionPlayerStats || {});
                setSessionNotes(savedState.session.sessionNotes || "");
                setWinnerStreak(savedState.session.winnerStreak || {teamId:null,count:0});
                setSelectedPlayerIds(new Set(savedState.session.selectedPlayerIds || []));
                setBenchPreferenceIds(new Set(savedState.session.benchPreferenceIds || []));
                setLiveMatchId(savedState.session.liveMatchId || null);
            }
        } catch (error) {
            console.error('Erro ao carregar do localStorage:', error);
        }
    }, [
        groupId,
        setAllTeams,
        setActiveTeamIds,
        setBenchPreferenceIds,
        setDrawType,
        setMatchDurationMin,
        setMatchHistory,
        setNumberOfTeams,
        setPlayersPerTeam,
        setSelectedPlayerIds,
        setArrivalPlayerIds,
        setReservePriorityIds,
        setSessionPlayerStats,
        setSessionNotes,
        setSetupMode,
        setStep,
        setStreakLimit,
        setTieBreakerRule,
        setWinnerStreak,
        setLiveMatchId,
    ]);

    useLayoutEffect(() => {
        if (skipInitialSave.current) { skipInitialSave.current = false; return; }
        if (!groupId) return;
        if (step !== 'config') {
            saveMatchFlowSession(groupId, {
                step,
                allTeams,
                activeTeamIds,
                matchHistory,
                sessionPlayerStats,
                sessionNotes,
                winnerStreak,
                selectedPlayerIds: Array.from(selectedPlayerIds),
                benchPreferenceIds: Array.from(benchPreferenceIds),
                liveMatchId,
            });
        }

        {
            saveMatchFlowConfig(groupId, {
                ...(loadMatchFlowState(groupId).config || {}),
                selectedPlayerIds: Array.from(selectedPlayerIds),
                arrivalPlayerIds,
                reservePriorityIds,
                benchPreferenceIds: Array.from(benchPreferenceIds),
                numberOfTeams,
                drawType,
                streakLimit,
                tieBreakerRule,
                setupMode,
                matchDurationMin,
                playersPerTeam,
            });
        }
    }, [
        activeTeamIds,
        allTeams,
        benchPreferenceIds,
        drawType,
        groupId,
        matchDurationMin,
        matchHistory,
        numberOfTeams,
        playersPerTeam,
        selectedPlayerIds,
        arrivalPlayerIds,
        reservePriorityIds,
        sessionPlayerStats,
        sessionNotes,
        setupMode,
        step,
        streakLimit,
        tieBreakerRule,
        winnerStreak,
        liveMatchId,
    ]);
};

export default useMatchFlowPersistence;
