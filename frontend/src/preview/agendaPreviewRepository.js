import {initialAttendance,initialEvent,group} from './designPreviewFixtures';
const events=new Map([[group.id,[initialEvent]],['demo-sunday',[{...initialEvent,id:'demo-sunday-event',location:'Arena do bairro',startsAt:initialEvent.startsAt+3*86400000}]]]);
const responses=new Map([[group.id+':'+initialEvent.id,initialAttendance.map((r,i)=>i===0?{...r,status:'pending',checkedInAt:null}:r)]]);
const eventListeners=new Map(),attendanceListeners=new Map();
const subscribe=(map,id,cb,rows)=>{if(!map.has(id))map.set(id,new Set());const listeners=map.get(id);listeners.add(cb);cb([...(rows.get(id)||[])]);return()=>listeners.delete(cb);};
const emit=(map,id,rows)=>map.get(id)?.forEach(cb=>cb([...(rows.get(id)||[])]));
export const subscribeEvents=(id,cb)=>subscribe(eventListeners,id,cb,events);
export const subscribeAttendance=(groupId,id,cb)=>subscribe(attendanceListeners,groupId+':'+id,cb,responses);
const demoPlaces=[{id:'demo-venue',name:'Arena do Clube (demonstração)',address:'Endereço fictício — Google Maps não consultado'},{id:'demo-venue-2',name:'Campo do Bairro (demonstração)',address:'Endereço fictício — Google Maps não consultado'}];
export const searchPlaces=async()=>demoPlaces;
export const getVenue=async({groupId,eventId})=>demoPlaces.find(p=>p.id===(events.get(groupId)||[]).find(e=>e.id===eventId)?.googlePlaceId)||null;
export const saveEvent=async({groupId,eventId,startsAt,location,capacity,googlePlaceId})=>{const id=eventId||'demo-'+Date.now(),entry={id,startsAt,location,capacity,googlePlaceId,status:'scheduled'},list=events.get(groupId)||[];events.set(groupId,eventId?list.map(e=>e.id===id?{...e,...entry}:e):[...list,entry]);emit(eventListeners,groupId,events);};
export const cancelEvent=async({groupId,eventId})=>{events.set(groupId,(events.get(groupId)||[]).map(e=>e.id===eventId?{...e,status:'cancelled'}:e));emit(eventListeners,groupId,events);};
export const recordAttendance=async({groupId,eventId,playerId,status,checkIn,verified=false})=>{const id=groupId+':'+eventId,current=responses.get(id)||[],prior=current.find(r=>r.playerId===playerId)||{},row={...prior,playerId,status,confirmedAt:status==='confirmed'?(prior.confirmedAt||Date.now()):null};if(checkIn!==undefined){row.checkedInAt=checkIn?Date.now():null;row.locationVerified=Boolean(checkIn&&verified);}responses.set(id,[...current.filter(r=>r.playerId!==playerId),row]);emit(attendanceListeners,id,responses);};
// The visual preview never requests the user's real location or reaches Google.
export const checkInAtVenue=async({groupId,eventId})=>recordAttendance({groupId,eventId,playerId:'demo-0',status:'confirmed',checkIn:true,verified:true});
export const completePreviewEvent=({groupId,eventId,sessionId})=>{
 if(!eventId)return;
 events.set(groupId,(events.get(groupId)||[]).map(e=>e.id===eventId?{...e,status:'completed',sessionId}:e));
 emit(eventListeners,groupId,events);
};
