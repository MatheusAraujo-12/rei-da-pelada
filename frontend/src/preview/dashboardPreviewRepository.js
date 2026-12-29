import {group,players,matches} from './designPreviewFixtures';
import {subscribeEvents,subscribeAttendance} from './agendaPreviewRepository';
export const demoGroups=[{...group,createdBy:players[0].id,members:players.map(p=>p.id)},{id:'demo-sunday',name:'Pelada de domingo',createdBy:players[1].id,members:players.slice(0,9).map(p=>p.id)}];
let currentGroups=demoGroups;
export const setPreviewGroups=groups=>{currentGroups=groups;};
export const watchGroup=(id,cb)=>{cb(currentGroups.find(g=>g.id===id)||null);return()=>{};};
export const watchEvents=(id,cb)=>subscribeEvents(id,cb);
export const watchOwn=(groupId,eventId,uid,cb)=>subscribeAttendance(groupId,eventId,rows=>cb(rows.find(r=>r.playerId===uid)||null));
export const loadMatches=async id=>id===group.id?matches:[];
