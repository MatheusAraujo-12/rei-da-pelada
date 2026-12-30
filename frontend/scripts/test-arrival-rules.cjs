// Run only against a local Firestore emulator loaded with ../firestore.rules.
// From repo root: firebase emulators:exec --only firestore --project demo-rei-da-pelada-rules "npm --prefix frontend run test:rules:arrival"
const assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const path=require('node:path');
const emulator=process.env.FIRESTORE_EMULATOR_HOST;
if(!emulator||!/^127\.0\.0\.1:\d+$|^localhost:\d+$/.test(emulator)){
    console.error('A local Firestore emulator is required; no remote database will be contacted.');
    process.exit(2);
}
const projectId='demo-rei-da-pelada-rules';
const {initializeApp,deleteApp}=require('firebase/app');
const {getFirestore,connectFirestoreEmulator,doc,setDoc,getDoc,getDocs,collection,serverTimestamp,Timestamp,terminate}=require('firebase/firestore');
const adminRequire=createRequire(path.resolve(__dirname,'../../backend/functions/package.json'));
const {initializeApp:initializeAdmin,deleteApp:deleteAdmin}=adminRequire('firebase-admin/app');
const {getFirestore:getAdmin}=adminRequire('firebase-admin/firestore');
const adminApp=initializeAdmin({projectId});
const adminDb=getAdmin(adminApp);
const clients=[];
const groupId='arrival-rules-'+Date.now();
const base=`groups/${groupId}`;
const client=uid=>{
    const app=initializeApp({projectId},uid);
    const db=getFirestore(app);
    const [host,port]=emulator.split(':');
    connectFirestoreEmulator(db,host,Number(port),{mockUserToken:{sub:uid}});
    clients.push({app,db});return db;
};
const attendance=(db,event,uid)=>doc(db,`${base}/scheduledEvents/${event}/attendance/${uid}`);
const confirm={status:'confirmed',confirmedAt:serverTimestamp(),updatedAt:serverTimestamp()};
const checkIn=()=>({...confirm,checkedInAt:serverTimestamp(),locationVerified:false});
const denied=promise=>assert.rejects(promise,error=>error.code==='permission-denied');
async function main(){
    const now=Date.now();
    await adminDb.doc(base).set({name:'Test group',createdBy:'admin',members:['admin','ana','bia'],admins:['admin']});
    for(const id of ['admin','ana','bia'])await adminDb.doc(`${base}/players/${id}`).set({name:id});
    for(const [id,startsAt,status] of [['open',now+1800000,'scheduled'],['early',now+7200000,'scheduled'],['closed',now,'completed']]){
        await adminDb.doc(`${base}/scheduledEvents/${id}`).set({startsAt,status,capacity:10,location:'Test field'});
    }
    const ana=client('ana'),bia=client('bia'),admin=client('admin'),outsider=client('outsider');
    await denied(setDoc(doc(ana,`${base}/players/ghost`),{name:'Ghost',createdBy:'ana'}));
    await denied(setDoc(doc(outsider,`${base}/players/outsider`),{name:'Outsider'}));
    await denied(setDoc(doc(ana,`${base}/players/ana`),{progression:{matchesPlayed:999}},{merge:true}));
    await setDoc(doc(ana,`${base}/players/ana`),{name:'Ana'},{merge:true});
    await setDoc(doc(admin,`${base}/players/guest`),{name:'Guest',createdBy:'admin'});
    await denied(getDocs(collection(ana,'players')));
    await setDoc(attendance(ana,'open','ana'),confirm);
    await denied(setDoc(attendance(ana,'open','bia'),checkIn()));
    await denied(setDoc(attendance(outsider,'open','bia'),checkIn()));
    await denied(setDoc(attendance(ana,'early','ana'),checkIn()));
    await denied(setDoc(attendance(ana,'closed','ana'),checkIn()));
    await denied(setDoc(attendance(ana,'open','ana'),{checkedInAt:Timestamp.fromMillis(now-100000),updatedAt:serverTimestamp()},{merge:true}));
    await denied(setDoc(attendance(ana,'open','ana'),{checkedInAt:serverTimestamp(),updatedAt:serverTimestamp(),locationVerified:true},{merge:true}));
    await denied(setDoc(attendance(ana,'open','ana'),{checkedInAt:serverTimestamp(),updatedAt:serverTimestamp(),locationVerified:false},{merge:true}));
    await adminDb.doc(`${base}/scheduledEvents/open/attendance/ana`).update({checkedInAt:new Date(),locationVerified:true,updatedAt:new Date()});
    const first=(await getDoc(attendance(ana,'open','ana'))).data().checkedInAt;
    await denied(setDoc(attendance(bia,'open','bia'),checkIn()));
    await denied(setDoc(attendance(admin,'open','bia'),{...checkIn(),locationVerified:true}));
    await setDoc(attendance(admin,'open','bia'),checkIn());
    const second=(await getDoc(attendance(bia,'open','bia'))).data().checkedInAt;
    assert(first.toMillis()<=second.toMillis());
    await denied(setDoc(attendance(ana,'open','ana'),{checkedInAt:null,updatedAt:serverTimestamp()},{merge:true}));
    await denied(setDoc(attendance(ana,'open','ana'),{checkedInAt:serverTimestamp(),updatedAt:serverTimestamp()},{merge:true}));
    await denied(setDoc(attendance(ana,'open','ana'),{status:'declined',confirmedAt:null,updatedAt:serverTimestamp(),checkedInAt:null},{merge:true}));
    await setDoc(attendance(admin,'open','ana'),{checkedInAt:null,locationVerified:false,updatedAt:serverTimestamp()},{merge:true});
    await setDoc(attendance(admin,'early','ana'),checkIn());
    assert.equal((await getDoc(attendance(admin,'early','ana'))).data().locationVerified,false);
    // Profiles and server-owned progression cannot be overwritten by a client.
    await setDoc(doc(ana,'players/ana'),{name:'Ana',progression:{matchesPlayed:0}});
    await denied(setDoc(doc(ana,'players/ana'),{progression:{matchesPlayed:999}},{merge:true}));
    await setDoc(doc(ana,'players/ana'),{name:'Ana updated'},{merge:true});
    await denied(setDoc(doc(admin,`${base}/matches/forged`),{progressionAppliedAt:serverTimestamp()}));
    await adminDb.doc(`${base}/matches/saved`).set({progressionAppliedAt:new Date()});
    await denied(setDoc(doc(admin,`${base}/matches/saved`),{progressionAppliedAt:null},{merge:true}));
    // Voting must be confined to a real, recent session and its participants.
    await adminDb.doc(`${base}/sessions/open`).set({date:new Date(),players:['ana','bia']});
    await adminDb.doc(`${base}/sessions/old`).set({date:new Date(now-86400001),players:['ana','bia']});
    const vote=(db,session,id)=>doc(db,`${base}/sessions/${session}/feedback/${id}`);
    const ballot=(ratings,mvp='bia')=>({ratings,mvp,createdAt:serverTimestamp()});
    await denied(setDoc(vote(outsider,'open','outsider'),ballot({bia:4})));
    await denied(setDoc(vote(admin,'open','admin'),ballot({bia:4})));
    await denied(setDoc(vote(ana,'missing','ana'),ballot({bia:4})));
    await denied(setDoc(vote(ana,'old','ana'),ballot({bia:4})));
    await denied(setDoc(vote(ana,'open','ana'),ballot({ana:5})));
    await denied(setDoc(vote(ana,'open','ana'),ballot({admin:5})));
    await denied(setDoc(vote(ana,'open','ana'),ballot({bia:-100})));
    await denied(setDoc(vote(ana,'open','ana'),ballot({bia:4},'ana')));
    await setDoc(vote(ana,'open','ana'),ballot({bia:4}));
    await denied(setDoc(vote(ana,'open','ana'),ballot({bia:5})));
    // Exercise actual server transactions against the local emulator (never production).
    const statsService=require('../../backend/functions/src/modules/stats/stats.service');
    const starter={selfOverall:{finalizacao:50,passe:50,desarme:50,drible:50,velocidade:50,folego:50},progression:{matchesPlayed:0}};
    for(const id of ['ana','bia'])await adminDb.doc(`${base}/players/${id}`).set(starter,{merge:true});
    await adminDb.doc('players/ana').set(starter,{merge:true});
    await adminDb.doc('players/bia').set(starter,{merge:true});
    await adminDb.doc('users/ana').set({groupIds:[groupId]});
    // Bia has a global profile but has not opted into this group through her user record.
    await adminDb.doc('users/bia').set({groupIds:[]});
    const matchData={teams:{teamA:[{id:'ana'}],teamB:[{id:'bia'}]},score:{teamA:1,teamB:0},playerStats:{ana:{goals:1}}};
    await adminDb.doc(`${base}/matches/atomic`).set(matchData);
    const payload={groupId,matchId:'atomic',matchData:{...matchData,playerStats:{ana:{goals:999}}}};
    await assert.rejects(statsService.applyMatchProgression({data:payload,auth:{uid:'ana'}}),e=>e.code==='permission-denied');
    await assert.rejects(statsService.applyMatchProgression({data:{groupId,matchId:'nonexistent'},auth:{uid:'admin'}}),e=>e.code==='not-found');
    await Promise.all([1,2,3].map(()=>statsService.applyMatchProgression({data:payload,auth:{uid:'admin'}})));
    const localAna=(await adminDb.doc(`${base}/players/ana`).get()).data();
    assert.equal(localAna.progression.matchesPlayed,1);
    assert.equal(localAna.selfOverall.finalizacao,52);
    assert.equal((await adminDb.doc('players/ana').get()).data().progression.matchesPlayed,1);
    assert.equal((await adminDb.doc('players/bia').get()).data().progression.matchesPlayed,0);
    assert((await adminDb.doc(`${base}/matches/atomic`).get()).data().progressionAppliedAt);
    await adminDb.doc(`${base}/sessions/penalties`).set({date:new Date(now-5000),players:['ana','bia']});
    await adminDb.doc(`${base}/sessions/penalties/feedback/ana`).set({createdAt:new Date(),ratings:{bia:1}});
    await adminDb.doc(`${base}/players/bia`).update({selfOverall:Object.fromEntries(Object.keys(starter.selfOverall).map(key=>[key,55]))});
    const skillsBefore=(await adminDb.doc(`${base}/players/bia`).get()).data().selfOverall;
    await Promise.all([1,2,3].map(()=>statsService.applyRatingPenalties({data:{groupId,sessionId:'penalties'},auth:{uid:'ana'}})));
    const skillsAfter=(await adminDb.doc(`${base}/players/bia`).get()).data().selfOverall;
    assert.equal(skillsAfter.drible,skillsBefore.drible-1);
    assert.equal((await adminDb.doc('players/bia').get()).data().selfOverall.drible,50);
    console.log('PASS: canonical match statistics, concurrent progression idempotency, and transactional rating penalties without modifying unrelated global profiles.');
    // Revision and final matches: two organizers cannot overwrite stale snapshots.
    await adminDb.doc(base).update({admins:['admin','ana']});
    const livePath=base+'/liveMatches/parallel';
    await setDoc(doc(admin,livePath),{revision:1,score:{teamA:1,teamB:0}});
    await setDoc(doc(ana,livePath),{revision:2,score:{teamA:1,teamB:1}});
    await denied(setDoc(doc(admin,livePath),{revision:2,score:{teamA:2,teamB:0}}));
    assert.equal((await getDoc(doc(admin,livePath))).data().score.teamB,1);
    await denied(setDoc(doc(admin,base+'/matches/atomic'),{score:{teamA:90,teamB:0}},{merge:true}));
    // Correction must be atomic, respect edit version and preserve independent penalties.
    const matchService=require('../../backend/functions/src/modules/matches/match.service');
    const editPayload={groupId,matchId:'atomic',expectedRevision:0,playerStats:{ana:{goals:2}},score:{teamA:2,teamB:0}};
    const edits=await Promise.allSettled([matchService.editMatchStats({data:editPayload,auth:{uid:'admin'}}),matchService.editMatchStats({data:editPayload,auth:{uid:'ana'}})]);
    assert.equal(edits.filter(x=>x.status==='fulfilled').length,1);
    assert.equal(edits.filter(x=>x.status==='rejected').length,1);
    assert.equal((await adminDb.doc(base+'/players/ana').get()).data().selfOverall.finalizacao,54);
    assert.equal((await adminDb.doc('players/ana').get()).data().selfOverall.finalizacao,54);
    await matchService.deleteMatch({data:{groupId,matchId:'atomic',expectedRevision:1},auth:{uid:'admin'}});
    const reverted=(await adminDb.doc(base+'/players/ana').get()).data();
    assert.equal(reverted.selfOverall.finalizacao,50);
    assert.equal(reverted.progression.matchesPlayed,0);
    assert((await adminDb.doc(base+'/matches/atomic').get()).data().deletedAt);
    await assert.rejects(statsService.applyMatchProgression({data:payload,auth:{uid:'admin'}}),e=>e.code==='not-found');
    console.log('PASS: rejected stale revision, simultaneous edit, reversible progression and deleted match replay.');
    const statsRepo=require('../../backend/functions/src/modules/stats/stats.repository');
    await assert.rejects(statsRepo.runPeerReviewTransaction({groupId,playerId:'bia',uid:'outsider',skills:{drible:90}}),e=>e.code==='permission-denied');
    await assert.rejects(statsRepo.runPeerReviewTransaction({groupId,playerId:'bia',uid:'bia',skills:{drible:90}}),e=>e.code==='permission-denied');
    await Promise.all([1,2,3].map(()=>statsRepo.runPeerReviewTransaction({groupId,playerId:'bia',uid:'ana',skills:{drible:70}})));
    await statsRepo.runPeerReviewTransaction({groupId,playerId:'bia',uid:'ana',skills:{drible:80}});
    const peer=(await adminDb.doc(`${base}/players/bia`).get()).data().peerOverall;
    assert.equal(peer.ratingsCount,1);assert.equal(peer.avgSkills.drible,80);
    await denied(setDoc(doc(ana,`${base}/players/bia/peerReviews/ana`),{skills:{drible:99}}));
    console.log('PASS: peer review limited to other members; repeated reviews replace rather than inflate ratings.');
    console.log('PASS: reject direct self check-in and forged GPS flags, server timestamps, group isolation, immutable arrival, admin correction outside the check-in window.');
    console.log('PASS: protected progression fields, participant-only voting, rating bounds, no self vote, 24-hour voting deadline and immutable ballot.');
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>{
    await Promise.all(clients.map(async({app,db})=>{await terminate(db);await deleteApp(app);}));
    await adminDb.terminate();await deleteAdmin(adminApp);
});
