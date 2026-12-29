import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDoc,
    getDocs,
    onSnapshot,
    orderBy,
    where,
    query,
    serverTimestamp,
    runTransaction,
    setDoc,
    updateDoc,
} from 'firebase/firestore';

import { auth, db } from '../firebase';
import { validateSessionAdminPatch } from '../../features/history/sessionAdminModel';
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
            const eventDetails=event?.exists()&&Number.isFinite(event.data().startsAt)?{playedAt:event.data().startsAt,location:event.data().location||''}:{};
            transaction.set(sessionRef,{...payload,...eventDetails});
            if (event?.exists() && event.data().status === 'scheduled') {
                transaction.update(eventRef,{status:'completed',sessionId,updatedAt:serverTimestamp()});
            }
            return {id:sessionId,...sessionData,...eventDetails,date:new Date()};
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

export const getSessionById = async ({groupId,sessionId}) => {
    const snap=await getDoc(doc(db,'groups',groupId,'sessions',sessionId));
    if(!snap.exists())throw Error('Pelada não encontrada.');
    return {...snap.data(),id:snap.id};
};
export const getSessionAdminContext = async ({groupId,sessionId}) => {
    const session=await getSessionById({groupId,sessionId});
    if(!session.scheduledEventId)return {};
    const eventRef=doc(db,'groups',groupId,'scheduledEvents',session.scheduledEventId);
    const event=await getDoc(eventRef);
    if(!event.exists()||event.data().sessionId!==sessionId)return {};
    const attendance=await getDocs(collection(eventRef,'attendance'));
    return {startsAt:event.data().startsAt,location:event.data().location,checkedInIds:attendance.docs.filter(item=>item.data().checkedInAt).map(item=>item.id)};
};
export const updateSessionAdmin = async ({groupId,sessionId,patch}) => {
    const clean=validateSessionAdminPatch(patch);
    const uid=auth.currentUser?.uid;
    if(!uid||!groupId||!sessionId)throw Error('Sem acesso à pelada.');
    const ref=doc(db,'groups',groupId,'sessions',sessionId);
    await runTransaction(db,async transaction=>{
        const current=await transaction.get(ref);
        if(!current.exists())throw Error('Pelada não encontrada.');
        transaction.update(ref,{...clean,adminEditedAt:serverTimestamp(),adminEditedBy:uid});
    });
    return clean;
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
