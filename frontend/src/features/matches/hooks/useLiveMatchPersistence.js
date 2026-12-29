import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import * as matchApi from '../../../services/api/matchApi';
import { loadLiveMatchState, saveLiveMatchState } from '../services/matchLocalStorage';
import { getLiveMatchPersistenceSignature as signature } from '../utils/liveMatchFirestore';
import { buildLiveMatchSnapshot } from '../utils/liveMatchState';
import validateLiveMatchState from '../utils/validateLiveMatchState';

export const useLiveMatchPersistence = ({
    groupId, matchId, allTeams, numberOfTeams, activeTeamIds, timeLeft, isPaused,
    score, playerStats, history, eventTimeline, startedAtRef, timeLeftUpdatedAt,
    setAllTeams, setActiveTeamIds, restoreClock, setScore, setPlayerStats, setHistory, setEventTimeline,
    suspendedRef,
}) => {
    const latest = useRef(null);
    const hydrated = useRef(false);
    const restoring = useRef(null);
    const ready = useRef(false);
    const writing = useRef(null);
    const enabled = useRef(true);

    const options = { groupId, matchId, numberOfTeams, activeTeamIds, fallbackTeams: allTeams, initialDurationSec: timeLeft, preserveClockAnchor: true };
    const optionsRef = useRef(options);
    useLayoutEffect(() => { optionsRef.current = options; });

    const apply = useCallback(state => {
        restoring.current = signature(state);
        setAllTeams(state.allTeams);
        setActiveTeamIds(state.activeTeamIds);
        restoreClock(state);
        setScore(state.score);
        setPlayerStats(state.playerStats);
        setHistory(state.history);
        setEventTimeline(state.eventTimeline);
        startedAtRef.current = state.startedAt;
    }, [setAllTeams, setActiveTeamIds, restoreClock, setScore, setPlayerStats, setHistory, setEventTimeline, startedAtRef]);

    // Local storage is the journal, not a debounced cache: every committed edit
    // is saved before paint. No network connection is required for recovery.
    useLayoutEffect(() => {
        if (hydrated.current) return;
        hydrated.current = true;
        const raw = loadLiveMatchState(groupId);
        const state = validateLiveMatchState(raw, optionsRef.current);
        if (state?.isValid) {
            latest.current = {...state, localPending: raw.localPending !== false, initialCandidate: raw.initialCandidate===true, snapshotUpdatedAt: raw.snapshotUpdatedAt || 0};
            apply(state);
        }
    }, [groupId, apply]);

    useLayoutEffect(() => {
        if (suspendedRef?.current || !groupId || !matchId) return;
        const snapshot = validateLiveMatchState(buildLiveMatchSnapshot({
            groupId, matchId, numberOfTeams, allTeams, activeTeamIds, timeLeft, isPaused,
            score, playerStats, history, eventTimeline, startedAt: startedAtRef.current, timeLeftUpdatedAt,
        }), optionsRef.current);
        if (!snapshot?.isValid) return;
        const nextSignature = signature(snapshot);
        // A restore sets multiple React states. Never save the pre-restore render.
        if (restoring.current) {
            if (nextSignature !== restoring.current) return;
            restoring.current = null;
        }
        if (latest.current && signature(latest.current) === nextSignature) return;
        latest.current = {...snapshot, localPending: true, initialCandidate: !latest.current, snapshotUpdatedAt: Math.max(Date.now(), (latest.current?.snapshotUpdatedAt || 0)+1)};
        saveLiveMatchState(groupId, latest.current);
    }, [groupId, matchId, allTeams, numberOfTeams, activeTeamIds, timeLeft, timeLeftUpdatedAt, isPaused,
        score, playerStats, history, eventTimeline, startedAtRef, suspendedRef]);

    const flush = useCallback(async ({strict = false} = {}) => {
        if (!enabled.current || (!strict && (suspendedRef?.current || !ready.current)) || !groupId || !matchId) return;
        do {
        if (!writing.current && latest.current?.localPending) {
            writing.current = (async () => {
                while (enabled.current && (strict || !suspendedRef?.current) && latest.current?.localPending) {
                    const snapshot = latest.current;
                    await matchApi.syncLiveMatch({groupId, matchId, liveMatchState: snapshot});
                    if (latest.current === snapshot && enabled.current) {
                        latest.current = {...snapshot, localPending: false, initialCandidate:false};
                        const stored = loadLiveMatchState(groupId);
                        if (stored?.matchId===matchId && stored.snapshotUpdatedAt===snapshot.snapshotUpdatedAt && signature(stored)===signature(snapshot)) saveLiveMatchState(groupId, latest.current);
                    }
                }
            })().finally(() => { writing.current = null; });
        }
        try { await writing.current; }
        catch (error) {
            console.error('Falha ao sincronizar partida; rascunho local preservado:', error);
            if (strict) throw error;
            return;
        }
        } while (strict && enabled.current && latest.current?.localPending);
    }, [groupId, matchId, suspendedRef]);

    useEffect(() => {
        enabled.current = true;
        if (!groupId || !matchId) return;
        let active=true;
        const unsubscribe = matchApi.subscribeToLiveMatch({
            groupId, matchId,
            onChange: remote => {
                if(!active)return;
                ready.current = true;
                if (suspendedRef?.current) return;
                if (!remote) { void flush(); return; }
                const state = validateLiveMatchState(remote, optionsRef.current);
                if (!state?.isValid) return;
                const current = latest.current;
                if (current && signature(current) === signature(state)) return;
                // An acknowledgement or initial cached document must not undo
                // an unsent local action. Commands flush first and return the
                // committed server state.
                if (current?.localPending && !current.initialCandidate) { void flush(); return; }
                const stamp = Number(remote.snapshotUpdatedAt || 0);
                if (!current?.initialCandidate && current?.snapshotUpdatedAt && stamp < current.snapshotUpdatedAt) return;
                latest.current = {...state, localPending: false, snapshotUpdatedAt: stamp};
                saveLiveMatchState(groupId, latest.current);
                apply(state);
            },
            onError: error => { if(!active)return; ready.current = true; console.error('Falha ao acompanhar partida:', error); void flush(); },
        });
        return () => { active=false; enabled.current = false; unsubscribe(); };
    }, [groupId, matchId, apply, flush, suspendedRef]);

    useEffect(() => {
        const id = setTimeout(() => void flush(), 300);
        return () => clearTimeout(id);
    }, [allTeams, activeTeamIds, timeLeft, timeLeftUpdatedAt, isPaused, score, playerStats, history, eventTimeline, flush]);
    useEffect(() => {
        const onOnline = () => void flush();
        window.addEventListener('online', onOnline);
        window.addEventListener('focus', onOnline);
        window.addEventListener('pageshow', onOnline);
        const onVisible=()=>{if(document.visibilityState!=='hidden')void flush();};
        document.addEventListener('visibilitychange',onVisible);
        return ()=>{window.removeEventListener('online',onOnline);window.removeEventListener('focus',onOnline);window.removeEventListener('pageshow',onOnline);document.removeEventListener('visibilitychange',onVisible);};
    }, [flush]);

    return flush;
};
export default useLiveMatchPersistence;


