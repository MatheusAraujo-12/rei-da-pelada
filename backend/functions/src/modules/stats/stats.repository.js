const { admin, db } = require('../../utils/firebase');
const { HttpsError } = require('firebase-functions/v2/https');
const { isSafeDocumentId } = require('../../utils/validators');

const getGroupRef = (groupId) => db.collection('groups').doc(groupId);
const getGroupPlayerRef = (groupId, playerId) => db.collection('groups').doc(groupId).collection('players').doc(playerId);
const getGlobalPlayerRef = (playerId) => db.collection('players').doc(playerId);
const getSessionFeedbackRef = (groupId, sessionId, userId) => (
    getGroupRef(groupId).collection('sessions').doc(sessionId).collection('feedback').doc(userId)
);

const getGroup = async (groupId) => {
    const snapshot = await getGroupRef(groupId).get();
    return snapshot.exists ? { id: snapshot.id, ...snapshot.data() } : null;
};

const getGroupPlayer = async ({ groupId, playerId }) => {
    const snapshot = await getGroupPlayerRef(groupId, playerId).get();
    return snapshot.exists ? { id: snapshot.id, ...snapshot.data() } : null;
};

const getGlobalPlayer = async ({ playerId }) => {
    const snapshot = await getGlobalPlayerRef(playerId).get();
    return snapshot.exists ? { id: snapshot.id, ...snapshot.data() } : null;
};

const getVerifiedGlobalPlayer = async ({groupId,playerId}) => {
    const [group, user] = await Promise.all([getGroup(groupId),db.collection('users').doc(playerId).get()]);
    if (!group?.members?.includes(playerId) || !user.exists || !user.data().groupIds?.includes(groupId)) return null;
    return getGlobalPlayer({playerId});
};

const getSessionFeedback = async ({ groupId, sessionId, userId }) => {
    const snapshot = await getSessionFeedbackRef(groupId, sessionId, userId).get();
    return snapshot.exists ? { id: snapshot.id, ...snapshot.data() } : null;
};

const updateGroupPlayer = async ({ groupId, playerId, payload }) => {
    await getGroupPlayerRef(groupId, playerId).set(payload, { merge: true });
};

const updateGlobalPlayer = async ({ playerId, payload }) => {
    await getGlobalPlayerRef(playerId).set(payload, { merge: true });
};

const markSessionFeedbackPenaltiesApplied = async ({ groupId, sessionId, userId }) => {
    await getSessionFeedbackRef(groupId, sessionId, userId).set({
        penaltiesAppliedAt: admin.firestore.FieldValue.serverTimestamp(),
        penaltiesAppliedBy: userId,
    }, { merge: true });
};

// The saved match is the source of truth. All progression writes and the durable
// completion marker commit together, even if two organizers retry simultaneously.
const runMatchProgressionTransaction = ({groupId, matchId, uid, compute}) => db.runTransaction(async tx => {
    const groupRef = getGroupRef(groupId);
    const matchRef = groupRef.collection('matches').doc(matchId);
    const [groupSnap, matchSnap] = await Promise.all([tx.get(groupRef), tx.get(matchRef)]);
    if (!groupSnap.exists || !matchSnap.exists) throw new HttpsError('not-found','Saved match not found.');
    const group = groupSnap.data();
    if (group.createdBy !== uid && !(group.members?.includes(uid) && group.admins?.includes(uid))) {
        throw new HttpsError('permission-denied','Only organizers can apply progression.');
    }
    const match = matchSnap.data();
    if (match.deletedAt) throw new HttpsError('not-found','Match deleted.');
    if (match.progressionAppliedAt) return {ok:true, alreadyApplied:true, updatedPlayers:0};
    const participants = new Map();
    for (const teamKey of ['teamA','teamB']) {
        for (const player of Array.isArray(match.teams?.[teamKey]) ? match.teams[teamKey] : []) {
            if (!isSafeDocumentId(player?.id)) continue;
            if (participants.has(player.id) && participants.get(player.id) !== teamKey) throw new HttpsError('failed-precondition','Duplicate player across teams.');
            participants.set(player.id, teamKey);
        }
    }
    if (!participants.size || participants.size > 200) throw new HttpsError('failed-precondition','Invalid saved match roster.');
    const records = await Promise.all([...participants].map(async ([playerId, teamKey]) => {
        const groupPlayerRef = getGroupPlayerRef(groupId,playerId);
        const globalRef = getGlobalPlayerRef(playerId);
        const userRef = db.collection('users').doc(playerId);
        const [local, global, user] = await Promise.all([tx.get(groupPlayerRef),tx.get(globalRef),tx.get(userRef)]);
        // A roster document alone must not authorize edits to an unrelated global profile.
        const verifiedMember = group.members?.includes(playerId) && user.exists && user.data().groupIds?.includes(groupId);
        return {playerId,teamKey,groupPlayerRef,globalRef,local:local.exists?local.data():null,global:verifiedMember&&global.exists?global.data():null};
    }));
    let updatedPlayers=0;
    const progressionLedger=[];
    for (const record of records) {
        if (!record.local) continue;
        const localUpdate=compute(record.local,record.teamKey,match,record.playerId,true);
        if (localUpdate) {tx.update(record.groupPlayerRef,localUpdate);updatedPlayers++;}
        const globalUpdate=record.global&&compute(record.global,record.teamKey,match,record.playerId,false);
        if (globalUpdate) tx.update(record.globalRef,globalUpdate);
        const applied=(before,after)=>after?{before:before.selfOverall||{},after:after.selfOverall||{},position:before.position||'',detailedPosition:before.detailedPosition||''}:null;
        progressionLedger.push({playerId:record.playerId,teamKey:record.teamKey,local:applied(record.local,localUpdate),global:applied(record.global,globalUpdate)});
    }
    tx.update(matchRef,{progressionAppliedAt:admin.firestore.FieldValue.serverTimestamp(),progressionLedger});
    return {ok:true,updatedPlayers};
});

// Edits/deletes and adjustment of the exact previously applied contribution are one transaction.
const runMatchCorrectionTransaction = ({groupId,matchId,uid,expectedRevision,patch,deleted=false,adjust}) => db.runTransaction(async tx=>{
    const gref=getGroupRef(groupId),ref=gref.collection('matches').doc(matchId);
    const [g,m]=await Promise.all([tx.get(gref),tx.get(ref)]);
    if(!g.exists||!m.exists)throw new HttpsError('not-found','Match not found.');
    const group=g.data(),old=m.data();
    if(group.createdBy!==uid&&!(group.members?.includes(uid)&&group.admins?.includes(uid)))throw new HttpsError('permission-denied','Organizer required.');
    if(old.deletedAt) return deleted?{ok:true,alreadyDeleted:true}:Promise.reject(new HttpsError('not-found','Match deleted.'));
    if((old.revision??0)!==expectedRevision)throw new HttpsError('failed-precondition','Match changed. Reopen the editor.');
    if(old.progressionAppliedAt&&!Array.isArray(old.progressionLedger))throw new HttpsError('failed-precondition','Legacy match requires progression migration before editing or deleting.');
    const next={...old,...(patch?patch(old):{})};
    const ledger=old.progressionLedger||[];
    const records=await Promise.all(ledger.map(async state=>{
        const localRef=getGroupPlayerRef(groupId,state.playerId),globalRef=getGlobalPlayerRef(state.playerId);
        const [local,global]=await Promise.all([state.local?tx.get(localRef):null,state.global?tx.get(globalRef):null]);
        return {state,localRef,globalRef,local:local?.exists?local.data():null,global:global?.exists?global.data():null};
    }));
    const revised=[];
    for(const {state,localRef,globalRef,local,global} of records){
        const updated={...state};
        for(const [key,record,target] of [['local',local,localRef],['global',global,globalRef]]){
            if(!state[key])continue;
            if(!record)throw new HttpsError('failed-precondition','Previously affected player is missing; correction did not commit.');
            const result=adjust({record,entry:state[key],teamKey:state.teamKey,playerId:state.playerId,match:next,matchId,deleted});
            tx.update(target,result.update);
            updated[key]=result.entry;
        }
        revised.push(updated);
    }
    const changes={...(patch?patch(old):{}),revision:(old.revision??0)+1,updatedAt:admin.firestore.FieldValue.serverTimestamp(),editedBy:uid};
    if(old.progressionAppliedAt)changes.progressionLedger=revised;
    if(deleted)changes.deletedAt=admin.firestore.FieldValue.serverTimestamp();
    tx.update(ref,changes);
    return {ok:true,matchId,revision:changes.revision};
});

const runRatingPenaltiesTransaction = ({groupId,sessionId,uid,compute}) => db.runTransaction(async tx => {
    const groupRef=getGroupRef(groupId), sessionRef=groupRef.collection('sessions').doc(sessionId);
    const feedbackRef=getSessionFeedbackRef(groupId,sessionId,uid);
    const [g,s,f]=await Promise.all([tx.get(groupRef),tx.get(sessionRef),tx.get(feedbackRef)]);
    if (!g.exists || !s.exists || !f.exists) throw new HttpsError('failed-precondition','Session and feedback required.');
    const group=g.data(),session=s.data(),feedback=f.data();
    if (!group.members?.includes(uid) || !session.players?.includes(uid)) throw new HttpsError('permission-denied','Only participants can vote.');
    if (feedback.penaltiesAppliedAt) return {ok:true,alreadyApplied:true,updatedPlayers:0};
    const start=session.date?.toMillis?.(), voteTime=feedback.createdAt?.toMillis?.();
    if (!Number.isFinite(start)||!Number.isFinite(voteTime)||voteTime<start||voteTime>start+86400000) throw new HttpsError('failed-precondition','Invalid voting window.');
    const entries=Object.entries(feedback.ratings||{});
    if (entries.length>200 || entries.some(([id,rating])=>!isSafeDocumentId(id)||id===uid||!session.players.includes(id)||!Number.isInteger(rating)||rating<1||rating>5)) throw new HttpsError('invalid-argument','Invalid ratings.');
    const records=await Promise.all(entries.map(async ([id,rating])=>{
        const localRef=getGroupPlayerRef(groupId,id),globalRef=getGlobalPlayerRef(id);
        const [local,global,user]=await Promise.all([tx.get(localRef),tx.get(globalRef),tx.get(db.collection('users').doc(id))]);
        const verified=group.members?.includes(id)&&user.exists&&user.data().groupIds?.includes(groupId);
        return {rating,localRef,globalRef,local:local.exists?local.data():null,global:verified&&global.exists?global.data():null};
    }));
    let updatedPlayers=0;
    for(const record of records){
        if(!record.local)continue;
        const changes=compute(record.local,record.global,record.rating);
        if(!changes)continue;
        tx.update(record.localRef,changes.local);updatedPlayers++;
        if(changes.global)tx.update(record.globalRef,changes.global);
    }
    tx.update(feedbackRef,{penaltiesAppliedAt:admin.firestore.FieldValue.serverTimestamp(),penaltiesAppliedBy:uid});
    return {ok:true,updatedPlayers};
});

const runPeerReviewTransaction = ({groupId,playerId,uid,skills}) => db.runTransaction(async tx => {
    const groupRef=getGroupRef(groupId),playerRef=getGroupPlayerRef(groupId,playerId);
    const reviewRef=playerRef.collection('peerReviews').doc(uid);
    const [g,p,r]=await Promise.all([tx.get(groupRef),tx.get(playerRef),tx.get(reviewRef)]);
    if(!g.exists||!p.exists)throw new HttpsError('not-found','Player not found.');
    if(!g.data().members?.includes(uid)||uid===playerId)throw new HttpsError('permission-denied','Only other members can review.');
    const peer=p.data().peerOverall||{}, old=r.exists?r.data().skills||{}:{};
    const sum={...(peer.skillsSum||{})}, counts={...(peer.skillsRatingsCount||{})};
    for(const [key,value] of Object.entries(old)){sum[key]=Math.max(0,(sum[key]||0)-value);counts[key]=Math.max(0,(counts[key]||0)-1);}
    for(const [key,value] of Object.entries(skills)){sum[key]=(sum[key]||0)+value;counts[key]=(counts[key]||0)+1;}
    const avgSkills=Object.fromEntries(Object.entries(sum).filter(([key])=>counts[key]>0).map(([key,value])=>[key,Math.round(value/counts[key])]));
    tx.set(reviewRef,{skills,updatedAt:admin.firestore.FieldValue.serverTimestamp()});
    tx.update(playerRef,{peerOverall:{ratingsCount:(peer.ratingsCount||0)+(r.exists?0:1),skillsSum:sum,skillsRatingsCount:counts,avgSkills}});
    return {ok:true};
});

module.exports = {
    getGroup,
    getGroupPlayer,
    getGlobalPlayer,
    getVerifiedGlobalPlayer,
    getSessionFeedback,
    markSessionFeedbackPenaltiesApplied,
    updateGroupPlayer,
    updateGlobalPlayer,
    runMatchProgressionTransaction,
    runMatchCorrectionTransaction,
    runRatingPenaltiesTransaction,
    runPeerReviewTransaction,
};
