import {
    callAddLatePlayer,
    callEditMatchStats,
    callFinishMatch,
    callSubstitutePlayer,
    callSwapPlayersBetweenTeams,
    deleteMatches,
    fetchMatchesByIds,
    removeLiveMatchSnapshot,
    saveMatch,
    saveLiveMatchSnapshot,
    subscribeToLiveMatch,
    subscribeToMatches,
    updateMatchStats,
} from '../repositories/firebaseMatchRepository';
import { normalizeLiveMatchForFirestore } from '../../features/matches/utils/liveMatchFirestore';

export { subscribeToMatches, fetchMatchesByIds, subscribeToLiveMatch };

export const createMatch = saveMatch;
export const syncLiveMatch = saveLiveMatchSnapshot;
export const removeLiveMatch = removeLiveMatchSnapshot;
export const removeMatches = deleteMatches;

const normalizeCallablePayload = (payload = {}) => (
    payload?.liveMatchState
        ? {
            ...payload,
            liveMatchState: normalizeLiveMatchForFirestore(payload.liveMatchState),
        }
        : payload
);

// Codes the Cloud Function raises deliberately (auth/authorization/validation failures).
// These represent a real "no" from the backend and must reach the user as an error,
// never be masked by silently falling back to an unvalidated direct Firestore write.
const BUSINESS_REJECTION_CODES = new Set([
    'functions/permission-denied',
    'functions/unauthenticated',
    'functions/invalid-argument',
    'functions/failed-precondition',
    'functions/not-found',
    'functions/already-exists',
    'functions/resource-exhausted',
]);

const isBusinessRejection = (error) => BUSINESS_REJECTION_CODES.has(error?.code);

// Only genuinely transient failures (network, timeout, function crash) fall back to
// writing the client-computed state directly to Firestore.
const callCallableWithFallback = async (name, callable, payload, fallback) => {
    try {
        return await callable(normalizeCallablePayload(payload));
    } catch (error) {
        if (isBusinessRejection(error)) {
            console.error(`[matchApi] ${name} rejeitado pelo servidor:`, error);
            throw error;
        }
        console.error(`[matchApi] ${name} indisponível (rede/servidor), usando fallback direto no Firestore:`, error);
        if (fallback) await fallback();
        return null;
    }
};

export const editMatchStats = (payload) => callCallableWithFallback(
    'editMatchStats',
    callEditMatchStats,
    payload,
    () => updateMatchStats(payload),
);

export const addLatePlayer = (payload) => callCallableWithFallback('addLatePlayer', callAddLatePlayer, payload);

export const substitutePlayer = (payload) => callCallableWithFallback('substitutePlayer', callSubstitutePlayer, payload);

export const swapPlayersBetweenTeams = (payload) => callCallableWithFallback(
    'swapPlayersBetweenTeams',
    callSwapPlayersBetweenTeams,
    payload,
);

export const finishLiveMatch = (payload) => callCallableWithFallback('finishMatch', callFinishMatch, payload);
