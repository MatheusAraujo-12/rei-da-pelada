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
    console.log('PASS: reject direct self check-in and forged GPS flags, server timestamps, group isolation, immutable arrival, admin correction outside the check-in window.');
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>{
    await Promise.all(clients.map(async({app,db})=>{await terminate(db);await deleteApp(app);}));
    await adminDb.terminate();await deleteAdmin(adminApp);
});
