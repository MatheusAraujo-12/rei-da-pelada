import {addDoc,collection,doc,onSnapshot,query,orderBy,limit,serverTimestamp,setDoc,updateDoc,writeBatch,runTransaction} from 'firebase/firestore';
import {db} from '../../services/firebase';
const groupRef=id=>doc(db,'groups',id);
const rows=(id,key)=>collection(groupRef(id),key);
const row=(id,key,item)=>doc(rows(id,key),item);
export const subscribeGroup=(id,cb,err)=>onSnapshot(groupRef(id),s=>cb({...s.data(),id:s.id}),err);
export const subscribeRows=(id,key,cb,err)=>onSnapshot(query(rows(id,key),orderBy('createdAt','desc'),...(key==='clubPosts'?[limit(40)]:[])),s=>cb(s.docs.map(d=>({...d.data(),id:d.id}))),err);
export const subscribeVotes=(id,post,cb,err)=>onSnapshot(collection(row(id,'clubPosts',post),'votes'),s=>cb(s.docs.map(d=>({...d.data(),id:d.id}))),err);
export const createCharges=async(id,uid,charges)=>{
    const batch=writeBatch(db);
    for(const charge of charges)batch.set(doc(rows(id,'financeCharges')),{...charge,status:'open',createdBy:uid,createdAt:serverTimestamp(),updatedBy:uid,updatedAt:serverTimestamp(),paidAt:null});
    await batch.commit();
};
export const transitionCharge=(id,uid,item,status)=>runTransaction(db,async tx=>{
    const ref=row(id,'financeCharges',item),s=await tx.get(ref);
    if(!s.exists()||s.data().status!=='open')throw Error('Cobrança já processada.');
    tx.update(ref,{status,updatedBy:uid,updatedAt:serverTimestamp(),paidAt:status==='paid'?serverTimestamp():null});
});
export const createEntry=(id,uid,entry)=>addDoc(rows(id,'financeEntries'),{...entry,createdBy:uid,createdAt:serverTimestamp()});
export const createPost=(id,uid,post)=>addDoc(rows(id,'clubPosts'),{...post,closed:false,createdBy:uid,createdAt:serverTimestamp(),updatedBy:uid,updatedAt:serverTimestamp()});
export const closePost=(id,uid,item)=>updateDoc(row(id,'clubPosts',item),{closed:true,updatedBy:uid,updatedAt:serverTimestamp()});
export const vote=(id,uid,post,optionIndex)=>setDoc(doc(row(id,'clubPosts',post),'votes',uid),{optionIndex,createdAt:serverTimestamp()});
export const updateSettings=(id,uid,settings)=>updateDoc(groupRef(id),{...settings,clubUpdatedBy:uid,clubUpdatedAt:serverTimestamp()});
export const resolveRequest=(id,uid,item,status)=>updateDoc(row(id,'joinRequests',item),{status,updatedBy:uid,updatedAt:serverTimestamp()});
