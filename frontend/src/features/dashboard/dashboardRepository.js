import {collection,doc,getDocs,onSnapshot,orderBy,query,where} from 'firebase/firestore';
import {db} from '../../services/firebase';
export const watchGroup=(id,cb,err)=>onSnapshot(doc(db,'groups',id),s=>cb(s.exists()?{...s.data(),id}:null),err);
export const watchEvents=(id,cb,err)=>onSnapshot(query(collection(db,'groups',id,'scheduledEvents'),where('startsAt','>=',Date.now()),orderBy('startsAt','asc')),s=>cb(s.docs.map(d=>({...d.data(),id:d.id}))),err);
export const watchOwn=(groupId,eventId,uid,cb,err)=>onSnapshot(doc(db,'groups',groupId,'scheduledEvents',eventId,'attendance',uid),s=>cb(s.exists()?s.data():null),err);
export const loadMatches=async id=>(await getDocs(collection(db,'groups',id,'matches'))).docs.map(d=>({...d.data(),id:d.id}));
