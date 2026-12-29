import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDoc,
    onSnapshot,
    orderBy,
    where,
    query,
    serverTimestamp,
    runTransaction,
    setDoc,
    updateDoc,
} from 'firebase/firestore';

import { db } from '../firebase';
import { fetchMatchesByIds } from './firebaseMatchRepository';

export const subscribeToSessions = (groupId, onChange, onError) => {
    if (!groupId) {
        onChange?.([]);
        return () => {};
    }

    return onSnapshot(query(collection(db, `groups/${groupId}/sessions`), orderBy('date', 'desc')), (snapshot) => {
        onChange?.(snapshot.docs.map((sessionDoc) => ({ id: sessionDoc.id, ...sessionDoc.data() })));
    }, onError);
};

export const subscribeToRecentSessions = ({groupId,since,onChange,onError}) => {
    if (!groupId) { onChange?.([]); return () => {}; }
    const recent = query(collection(db, 'groups', groupId, 'sessions'), where('date', '>=', since), orderBy('date', 'desc'));
    return onSnapshot(recent, snapshot => onChange?.(snapshot.docs.map(item=>({id:item.id,...item.data()}))), onError);
};

export const subscribeToOwnSessionFeedback = ({groupId,sessionId,userId,onChange,onError}) => {
    if (!groupId || !sessionId || !userId) return () => {};
    return onSnapshot(doc(db,'groups',groupId,'sessions',sessionId,'feedback',userId), snapshot=>onChange?.(snapshot.exists()), onError);
};

export const saveSession = async ({ groupId, sessionData }) => {
    const payload = { ...sessionData, date: serverTimestamp() };
    const firstMatchId = sessionData.matchIds?.[0];
    if (firstMatchId) {
        const sessionId = 'night-' + firstMatchId;
        const sessionRef = doc(db,'groups',groupId,'sessions',sessionId);
        return runTransaction(db, async transaction => {
            const existing = await transaction.get(sessionRef);
            if (existing.exists()) return {...existing.data(),id:sessionId};
            const scheduledEventId = sessionData.scheduledEventId;
            const eventRef = scheduledEventId ? doc(db,'groups',groupId,'scheduledEvents',scheduledEventId) : null;
            const event = eventRef ? await transaction.get(eventRef) : null;
            transaction.set(sessionRef,payload);
            if (event?.exists() && event.data().status === 'scheduled') {
                transaction.update(eventRef,{status:'completed',sessionId,updatedAt:serverTimestamp()});
            }
            return {id:sessionId,...sessionData,date:new Date()};
        });
    }
    const sessionRef = await addDoc(collection(db, `groups/${groupId}/sessions`), payload);
    return { id: sessionRef.id, ...payload };
};

export const deleteSessions = async ({ groupId, sessions }) => {
    const targets = Array.isArray(sessions) ? sessions : [sessions];
    await Promise.all(targets.filter(Boolean).map((session) => deleteDoc(doc(db, `groups/${groupId}/sessions`, session.id))));
};

export const updateSession = async ({ groupId, sessionId, updates }) => {
    await updateDoc(doc(db, `groups/${groupId}/sessions`, sessionId), updates);
};

export const getSessionMatches = async ({ session, groupId }) => {
    const embedded = Array.isArray(session?.matches) ? session.matches : [];
    const declaredIds = Array.isArray(session?.matchIds) ? session.matchIds.filter(Boolean) : [];
    const ids = [...new Set(declaredIds.length ? declaredIds : embedded.map(match => match?.id).filter(Boolean))];
    if (!ids.length || !groupId) return embedded;
    const canonical = await fetchMatchesByIds({ groupId, matchIds: ids });
    const indexed = new Map(canonical.map(match => [match.id, match]));
    // Fetch current records rather than showing stale copies after edits;
    // older embedded-only sessions can still contain historical local entries.
    if (declaredIds.length) return ids.map(id => indexed.get(id)).filter(Boolean);
    return embedded.map(match => indexed.get(match?.id) || match);
};
export const subscribeToSessionFeedback = ({ groupId, sessionId, onChange, onError }) => {
    if (!groupId || !sessionId) {
        onChange?.([]);
        return () => {};
    }

    return onSnapshot(collection(db, `groups/${groupId}/sessions/${sessionId}/feedback`), (snapshot) => {
        onChange?.(snapshot.docs.map((feedbackDoc) => ({ id: feedbackDoc.id, ...feedbackDoc.data() })));
    }, onError);
};

export const submitSessionFeedback = async ({ groupId, sessionId, userId, ratings, mvpId }) => {
    const feedbackRef = doc(db, `groups/${groupId}/sessions/${sessionId}/feedback`, userId);
    const existingFeedback = await getDoc(feedbackRef);

    if (existingFeedback.exists()) {
        return { alreadyExists: true };
    }

    await setDoc(feedbackRef, {
        ratings: ratings || {},
        mvp: mvpId || null,
        createdAt: serverTimestamp(),
    }, { merge: true });

    return { alreadyExists: false };
};
