const { HttpsError }=require('firebase-functions/v2/https');
const {defineSecret}=require('firebase-functions/params');
const {createHash}=require('node:crypto');
const {createProtectedCallable}=require('../services/callableFactory');
const {admin,db}=require('../utils/firebase');
const {isCoordinate,positionProblem,geofenceProblem,canCheckIn}=require('../modules/agenda/geoPolicy');
const googleKey=defineSecret('GOOGLE_PLACES_API_KEY');
const stamp=()=>admin.firestore.FieldValue.serverTimestamp();
const fail=(code,reason)=>{throw new HttpsError(code,reason,{reason});};
const safeId=value=>typeof value==='string'&&value.length>0&&value.length<=300&&!/[\/\u0000-\u001f]/.test(value);
const placeIdValid=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,300}$/.test(value);
const member=(group,uid)=>Array.isArray(group?.members)&&group.members.includes(uid);
const manager=(group,uid)=>member(group,uid)&&(group.createdBy===uid||group.admins?.includes(uid));
const requireAccess=(group,uid,adminOnly=false)=>{if(!(adminOnly?manager(group,uid):member(group,uid)))fail('permission-denied','group-access');};
const rateLimit=async(uid,action,limit)=>{
    const id=createHash('sha256').update(uid+':'+action).digest('hex');
    const ref=db.collection('privateAgendaRateLimits').doc(id);
    const window=Math.floor(Date.now()/3600000);
    await db.runTransaction(async tx=>{
        const snap=await tx.get(ref),old=snap.data();
        const count=old?.window===window?old.count:0;
        if(count>=limit)fail('resource-exhausted','geo-rate-limit');
        tx.set(ref,{window,count:count+1});
    });
};
const google=async(path,mask,payload)=>{
    const key=googleKey.value();
    if(!key)fail('failed-precondition','google-unconfigured');
    let response;
    try {response=await fetch('https://places.googleapis.com/v1/'+path,{
        method:payload?'POST':'GET',headers:{'X-Goog-Api-Key':key,'X-Goog-FieldMask':mask,...(payload?{'Content-Type':'application/json'}:{})},
        ...(payload?{body:JSON.stringify(payload)}:{}),signal:AbortSignal.timeout(10000),
    });} catch {fail('unavailable','google-unavailable');}
    if(!response.ok)fail('unavailable','google-unavailable');
    try{return await response.json();}catch{fail('unavailable','google-unavailable');}
};
const placeDetails=async(id,mask='id,location,formattedAddress,displayName.text')=>{
    if(!placeIdValid(id))fail('invalid-argument','venue-required');
    const result=await google('places/'+encodeURIComponent(id),mask);
    if(!isCoordinate(result.location))fail('failed-precondition','venue-unavailable');
    return result;
};
const presentPlace=place=>({id:place.id,name:place.displayName?.text||'',address:place.formattedAddress||''});
const validateSchedule=({startsAt,location,capacity,googlePlaceId})=>{
    if(!Number.isSafeInteger(startsAt)||startsAt<=Date.now()||typeof location!=='string'||!location.trim()||location.trim().length>120||!Number.isInteger(capacity)||capacity<2||capacity>200||!placeIdValid(googlePlaceId))fail('invalid-argument','invalid-event');
};
module.exports=createProtectedCallable('agendaGeo',async({auth,data})=>{
    const uid=auth.uid,{action,groupId,eventId}=data;
    if(!safeId(groupId)||!['search','venue','save','checkIn'].includes(action))fail('invalid-argument','invalid-event');
    const groupRef=db.collection('groups').doc(groupId);
    const group=(await groupRef.get()).data();
    requireAccess(group,uid,['search','save'].includes(action));
    const events=groupRef.collection('scheduledEvents');
    if(action==='search'){
        const query=typeof data.query==='string'?data.query.trim():'';
        if(query.length<3||query.length>160)fail('invalid-argument','invalid-search');
        await rateLimit(uid,'search',40);
        const result=await google('places:searchText','places.id,places.displayName.text,places.formattedAddress,places.location',{textQuery:query,languageCode:'pt-BR',regionCode:'BR',pageSize:6});
        return {places:(result.places||[]).filter(p=>placeIdValid(p.id)&&isCoordinate(p.location)).slice(0,6).map(p=>({...presentPlace(p)}))};
    }
    if(eventId!=null&&!safeId(eventId))fail('invalid-argument','invalid-event');
    if(action==='save'){
        validateSchedule(data);
        await rateLimit(uid,'save',30);
        // Verify the place ID with Google; retain only the ID plus the user's own event label.
        await placeDetails(data.googlePlaceId,'id,location');
        const ref=eventId?events.doc(eventId):events.doc();
        await db.runTransaction(async tx=>{
            requireAccess((await tx.get(groupRef)).data(),uid,true);
            const snap=await tx.get(ref),old=snap.data();
            if(eventId&&(!snap.exists||old.status!=='scheduled'))fail('failed-precondition','event-closed');
            if(old&&old.googlePlaceId!==data.googlePlaceId){
                const arrivals=await tx.get(ref.collection('attendance'));
                if(arrivals.docs.some(doc=>doc.data().checkedInAt))fail('failed-precondition','venue-locked');
            }
            const fields={startsAt:data.startsAt,location:data.location.trim(),capacity:data.capacity,googlePlaceId:data.googlePlaceId,updatedAt:stamp()};
            if(eventId)tx.update(ref,fields);else tx.set(ref,{...fields,status:'scheduled',createdBy:uid,createdAt:stamp()});
        });
        return {id:ref.id};
    }
    if(!safeId(eventId))fail('invalid-argument','invalid-event');
    const ref=events.doc(eventId),event=(await ref.get()).data();
    if(!event)fail('not-found','event-closed');
    if(!event.googlePlaceId)fail('failed-precondition','venue-required');
    if(action==='venue'){
        await rateLimit(uid,'venue',180);
        return {place:presentPlace(await placeDetails(event.googlePlaceId))};
    }
    const playerRef=groupRef.collection('players').doc(uid),attendanceRef=ref.collection('attendance').doc(uid);
    if(!(await playerRef.get()).exists)fail('permission-denied','group-access');
    if(!canCheckIn(event,Date.now()))fail('failed-precondition','checkin-closed');
    if((await attendanceRef.get()).data()?.checkedInAt)return {alreadyCheckedIn:true};
    const problem=positionProblem(data.position);
    if(problem)fail('failed-precondition',problem);
    await rateLimit(uid,'checkin',40);
    const venue=await placeDetails(event.googlePlaceId,'id,location');
    const geoProblem=geofenceProblem(data.position,venue.location);
    if(geoProblem)fail('failed-precondition',geoProblem);
    return db.runTransaction(async tx=>{
        const [groupSnap,eventSnap,playerSnap,attendanceSnap]=await Promise.all([tx.get(groupRef),tx.get(ref),tx.get(playerRef),tx.get(attendanceRef)]);
        requireAccess(groupSnap.data(),uid);
        if(!playerSnap.exists)fail('permission-denied','group-access');
        const current=eventSnap.data(),prior=attendanceSnap.data();
        if(!canCheckIn(current,Date.now()))fail('failed-precondition','checkin-closed');
        if(current.googlePlaceId!==event.googlePlaceId)fail('failed-precondition','venue-changed');
        if(prior?.checkedInAt)return {alreadyCheckedIn:true};
        const latestProblem=geofenceProblem(data.position,venue.location);
        if(latestProblem)fail('failed-precondition',latestProblem);
        // No player coordinates, accuracy, or movement history are stored.
        tx.set(attendanceRef,{status:'confirmed',confirmedAt:prior?.status==='confirmed'&&prior.confirmedAt?prior.confirmedAt:stamp(),checkedInAt:stamp(),locationVerified:true,updatedAt:stamp()},{merge:true});
        return {verified:true};
    });
},{secrets:[googleKey]});
