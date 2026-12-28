import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDoc,
    onSnapshot,
    orderBy,
    query,
    serverTimestamp,
    runTransaction,
    setDoc,
    updateDoc,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';

import { db, functions } from '../firebase';
import {
    denormalizeLiveMatchFromFirestore,
    normalizeLiveMatchForFirestore,
    validateFirestoreMatchPayload,
} from '../../features/matches/utils/liveMatchFirestore';

export const subscribeToMatches = (groupId, onChange, onError) => {
    if (!groupId) {
        onChange?.([]);
        return () => {};
    }

    return onSnapshot(query(collection(db, `groups/${groupId}/matches`), orderBy('date', 'desc')), (snapshot) => {
        onChange?.(snapshot.docs.map((matchDoc) => ({ id: matchDoc.id, ...matchDoc.data() })));
    }, onError);
};

export const saveMatch = async ({ groupId, matchData, matchId }) => {
    if (matchId) {
        const finalRef = doc(db, 'groups', groupId, 'matches', matchId);
        const liveRef = doc(db, 'groups', groupId, 'liveMatches', matchId);
        return runTransaction(db, async transaction => {
            const existing = await transaction.get(finalRef);
            if (existing.exists()) return { ...existing.data(), id: matchId };
            transaction.set(finalRef, {...matchData, date: serverTimestamp()});
            transaction.delete(liveRef);
            return {...matchData, id: matchId};
        });
    }
    const matchDocRef = await addDoc(collection(db, `groups/${groupId}/matches`), {
        ...matchData,
        date: serverTimestamp(),
    });

    return { id: matchDocRef.id, ...matchData };
};

export const updateMatchStats = async ({ groupId, matchId, playerStats, score, cards, resultsPerPlayer, editedBy }) => {
    await updateDoc(doc(db, `groups/${groupId}/matches`, matchId), {
        playerStats,
        ...(score ? { score } : {}),
        ...(cards ? { cards } : {}),
        ...(resultsPerPlayer ? { resultsPerPlayer } : {}),
        updatedAt: serverTimestamp(),
        ...(editedBy ? { editedBy } : {}),
    });
};

export const deleteMatches = async ({ groupId, matches }) => {
    const targets = Array.isArray(matches) ? matches : [matches];
    await Promise.all(targets.filter(Boolean).map((match) => deleteDoc(doc(db, `groups/${groupId}/matches`, match.id))));
};

export const fetchMatchesByIds = async ({ groupId, matchIds = [] }) => {
    const snapshots = await Promise.all(
        (matchIds || [])
            .filter(Boolean)
            .map((matchId) => getDoc(doc(db, `groups/${groupId}/matches`, matchId)))
    );

    return snapshots
        .filter((snapshot) => snapshot.exists())
        .map((snapshot) => ({ id: snapshot.id, ...snapshot.data() }));
};

const getLiveMatchRef = ({ groupId, matchId }) => doc(db, `groups/${groupId}/liveMatches`, matchId);

export const subscribeToLiveMatch = ({ groupId, matchId, onChange, onError }) => {
    if (!groupId || !matchId) {
        onChange?.(null);
        return () => {};
    }

    return onSnapshot(getLiveMatchRef({ groupId, matchId }), (snapshot) => {
        onChange?.(snapshot.exists() ? denormalizeLiveMatchFromFirestore({ id: snapshot.id, ...snapshot.data() }) : null);
    }, onError);
};

export const saveLiveMatchSnapshot = async ({ groupId, matchId, liveMatchState }) => {
    if (!groupId || !matchId || !liveMatchState) return null;

    const normalizedPayload = normalizeLiveMatchForFirestore({
        ...liveMatchState,
        matchId,
        groupId,
    });
    const validation = validateFirestoreMatchPayload(normalizedPayload);
    if (!validation.isValid) {
        throw new Error(`Live match payload invalido para Firestore: ${JSON.stringify(validation)}`);
    }

    const firestorePayload = {
        ...normalizedPayload,
        updatedAt: serverTimestamp(),
    };

    await setDoc(getLiveMatchRef({ groupId, matchId }), firestorePayload);
    return denormalizeLiveMatchFromFirestore({ id: matchId, ...normalizedPayload });
};

export const removeLiveMatchSnapshot = async ({ groupId, matchId }) => {
    if (!groupId || !matchId) return;
    await deleteDoc(getLiveMatchRef({ groupId, matchId }));
};

const callFunction = async (name, payload) => {
    const callable = httpsCallable(functions, name);
    const response = await callable(payload);
    return response.data;
};

export const callAddLatePlayer = (payload) => callFunction('addLatePlayer', payload);
export const callSubstitutePlayer = (payload) => callFunction('substitutePlayer', payload);
export const callSwapPlayersBetweenTeams = (payload) => callFunction('swapPlayersBetweenTeams', payload);
export const callFinishMatch = (payload) => callFunction('finishMatch', payload);
export const callEditMatchStats = (payload) => callFunction('editMatchStats', payload);
