import {collection,doc,onSnapshot,orderBy,query,serverTimestamp,setDoc,updateDoc} from 'firebase/firestore';
import {httpsCallable} from 'firebase/functions';
import {db,functions} from '../../services/firebase';
import {getFreshPosition} from './geoCheckIn';
const eventRef=(groupId,eventId)=>doc(db,'groups',groupId,'scheduledEvents',eventId);
const responsesRef=(groupId,eventId)=>collection(eventRef(groupId,eventId),'attendance');
export const subscribeEvents=(groupId,callback,onError)=>onSnapshot(
    query(collection(db,'groups',groupId,'scheduledEvents'),orderBy('startsAt','asc')),
    snapshot=>callback(snapshot.docs.map(item=>({...item.data(),id:item.id}))),onError);
export const subscribeAttendance=(groupId,eventId,callback,onError)=>onSnapshot(responsesRef(groupId,eventId),
    snapshot=>callback(snapshot.docs.map(item=>({...item.data(),playerId:item.id}))),onError);
const geoCall=async data=>(await httpsCallable(functions,'agendaGeo')(data)).data;
export const searchPlaces=async({groupId,query})=>(await geoCall({action:'search',groupId,query})).places||[];
export const getVenue=async({groupId,eventId})=>(await geoCall({action:'venue',groupId,eventId})).place;
export const saveEvent=async({groupId,eventId,startsAt,location,capacity,googlePlaceId})=>geoCall({action:'save',groupId,eventId:eventId||null,startsAt,location,capacity,googlePlaceId});
export const checkInAtVenue=async({groupId,eventId})=>{
    const position=await getFreshPosition();
    return geoCall({action:'checkIn',groupId,eventId,position});
};
export const cancelEvent=({groupId,eventId})=>updateDoc(eventRef(groupId,eventId),{status:'cancelled',updatedAt:serverTimestamp()});
export const recordAttendance=({groupId,eventId,playerId,status,current,checkIn})=>{
    const fields={status,updatedAt:serverTimestamp()};
    if (status==='confirmed' && current?.status!=='confirmed') fields.confirmedAt=serverTimestamp();
    if (status==='declined') fields.confirmedAt=null;
    // This path is administrative only; Firestore rules reject manual arrival
    // writes from ordinary members. Self check-in uses the callable above.
    if(checkIn!==undefined){fields.checkedInAt=checkIn?serverTimestamp():null;fields.locationVerified=false;}
    return setDoc(doc(responsesRef(groupId,eventId),playerId),fields,{merge:true});
};
