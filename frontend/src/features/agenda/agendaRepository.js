import {addDoc,collection,doc,onSnapshot,orderBy,query,serverTimestamp,setDoc,updateDoc} from 'firebase/firestore';
import {db} from '../../services/firebase';
const eventRef=(groupId,eventId)=>doc(db,'groups',groupId,'scheduledEvents',eventId);
const responsesRef=(groupId,eventId)=>collection(eventRef(groupId,eventId),'attendance');
export const subscribeEvents=(groupId,callback,onError)=>onSnapshot(
    query(collection(db,'groups',groupId,'scheduledEvents'),orderBy('startsAt','asc')),
    snapshot=>callback(snapshot.docs.map(item=>({...item.data(),id:item.id}))),onError);
export const subscribeAttendance=(groupId,eventId,callback,onError)=>onSnapshot(responsesRef(groupId,eventId),
    snapshot=>callback(snapshot.docs.map(item=>({...item.data(),playerId:item.id}))),onError);
export const saveEvent=async({groupId,eventId,startsAt,location,capacity,userId})=>{
    const data={startsAt,location:location.trim(),capacity,updatedAt:serverTimestamp()};
    if (eventId) return updateDoc(eventRef(groupId,eventId),data);
    return addDoc(collection(db,'groups',groupId,'scheduledEvents'),{...data,status:'scheduled',createdBy:userId,createdAt:serverTimestamp()});
};
export const cancelEvent=({groupId,eventId})=>updateDoc(eventRef(groupId,eventId),{status:'cancelled',updatedAt:serverTimestamp()});
export const recordAttendance=({groupId,eventId,playerId,status,current,checkIn})=>{
    const fields={status,updatedAt:serverTimestamp()};
    if (status==='confirmed' && current?.status!=='confirmed') fields.confirmedAt=serverTimestamp();
    if (status==='declined') fields.confirmedAt=null;
    if (checkIn!==undefined) fields.checkedInAt=checkIn?serverTimestamp():null;
    return setDoc(doc(responsesRef(groupId,eventId),playerId),fields,{merge:true});
};
