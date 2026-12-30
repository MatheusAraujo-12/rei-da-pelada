import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import * as matchApi from '../../../services/api/matchApi';
import { loadLiveMatchState, saveLiveMatchState, archiveLiveMatchConflict } from '../services/matchLocalStorage';
import { getLiveMatchPersistenceSignature as signature } from '../utils/liveMatchFirestore';
import { buildLiveMatchSnapshot } from '../utils/liveMatchState';
import validateLiveMatchState from '../utils/validateLiveMatchState';

export const useLiveMatchPersistence = ({
    groupId, matchId, allTeams, numberOfTeams, activeTeamIds, timeLeft, isPaused,
    score, playerStats, history, eventTimeline, startedAtRef, timeLeftUpdatedAt,
    setAllTeams, setActiveTeamIds, restoreClock, setScore, setPlayerStats, setHistory, setEventTimeline,
    suspendedRef, onConflict,
}) => {
    const latest = useRef(null);
    const latestSignature = useRef(null);
    const hydrated = useRef(false);
    const restoring = useRef(null);
    const ready = useRef(false);
    const writing = useRef(null);
    const enabled = useRef(true);
    const onConflictRef=useRef(onConflict);
    onConflictRef.current=onConflict;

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
            latest.current = {...state, localPending: raw.localPending !== false, initialCandidate: raw.initialCandidate===true, revision: raw.revision ?? null, snapshotUpdatedAt: raw.snapshotUpdatedAt || 0};
            latestSignature.current = signature(state);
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
        if (latest.current && latestSignature.current === nextSignature) return;
        latest.current = {...snapshot, revision: latest.current?.revision ?? null, localPending: true, initialCandidate: !latest.current, snapshotUpdatedAt: Math.max(Date.now(), (latest.current?.snapshotUpdatedAt || 0)+1)};
        latestSignature.current = nextSignature;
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
                    const snapshotSignature = latestSignature.current;
                    const committed = await matchApi.syncLiveMatch({groupId, matchId, liveMatchState: snapshot});
                    const revision=committed?.revision ?? snapshot.revision;
                    if (latest.current === snapshot && enabled.current) {
                        latest.current = {...snapshot, revision, localPending: false, initialCandidate:false};
                        const stored = loadLiveMatchState(groupId);
                        if (stored?.matchId===matchId && stored.snapshotUpdatedAt===snapshot.snapshotUpdatedAt && signature(stored)===snapshotSignature) saveLiveMatchState(groupId, latest.current);
                    } else if (latest.current && enabled.current) {
                        latest.current={...latest.current,revision};
                        saveLiveMatchState(groupId,latest.current);
                    }
                }
            })().finally(() => { writing.current = null; });
        }
        try { await writing.current; }
        catch (error) {
            console.error('Falha ao sincronizar partida; rascunho local preservado:', error);
            if(error?.code==='match/conflict' && latest.current?.localPending){
                const draft=latest.current, remote=validateLiveMatchState(error.remote,optionsRef.current);
                if(remote?.isValid && archiveLiveMatchConflict(groupId,matchId,draft)){
                    latest.current={...remote,revision:error.remote.revision ?? 0,localPending:false,snapshotUpdatedAt:error.remote.snapshotUpdatedAt||0};
                    saveLiveMatchState(groupId,latest.current);
                    latestSignature.current = signature(remote);
                    apply(remote);
                }
                onConflictRef.current?.(draft,error.remote);
            }
            if (strict) throw error;
            return;
        }
        } while (strict && enabled.current && latest.current?.localPending);
        return latest.current;
    }, [groupId, matchId, suspendedRef, apply]);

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
                const remoteSignature = signature(state);
                if (current && latestSignature.current === remoteSignature) {
                    if(!current.localPending && (remote.revision ?? 0) > (current.revision ?? 0)){
                        latest.current={...current,revision:remote.revision ?? 0};
                        saveLiveMatchState(groupId,latest.current);
                    }
                    return;
                }
                // An acknowledgement or initial cached document must not undo
                // an unsent local action. Commands flush first and return the
                // committed server state.
                if (current?.localPending && !current.initialCandidate) { void flush(); return; }
                const stamp = Number(remote.snapshotUpdatedAt || 0);
                if (!current?.initialCandidate && (remote.revision ?? 0) < (current?.revision ?? 0)) return;
                latest.current = {...state, revision:remote.revision ?? 0, localPending: false, snapshotUpdatedAt: stamp};
                latestSignature.current = remoteSignature;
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

    // Command results already committed by the server must not be written as a fresh snapshot.
    flush.acceptCommitted = raw => {
        const state=validateLiveMatchState(raw,optionsRef.current);
        if(!state?.isValid || !Number.isInteger(raw.revision)) return;
        if((latest.current?.revision ?? 0)>raw.revision) return;
        latest.current={...state,revision:raw.revision,localPending:false,initialCandidate:false,snapshotUpdatedAt:raw.snapshotUpdatedAt||0};
        latestSignature.current = signature(state);
        saveLiveMatchState(groupId,latest.current);
        apply(state);
    };
    return flush;
};
export default useLiveMatchPersistence;


