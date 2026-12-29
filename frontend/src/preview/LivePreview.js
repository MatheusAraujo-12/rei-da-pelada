import React,{useState} from 'react';
import {getRemainingSeconds,useMatchClock} from '../features/matches/hooks/useMatchClock';
import LiveMatchTracker from '../features/match/LiveMatchTracker';
import SubstitutionModal from '../features/match/SubstitutionModal';
import TeamSwapModal from '../features/matches/components/TeamSwapModal';
import LatePlayerModal from '../features/matches/components/LatePlayerModal';
import ReservePanel from '../features/match/ReservePanel';
import QueuePanel from '../features/match/active/QueuePanel';
export default function LivePreview({players,initialIds,duration,onEnd,t,visible=true}){
    const selected=players.filter(p=>initialIds.has(p.id)),mid=Math.ceil(selected.length/2);
    const [teams,setTeams]=useState(()=>({teamA:selected.slice(0,mid),teamB:selected.slice(mid)}));
    const [score,setScore]=useState({teamA:0,teamB:0}),[stats,setStats]=useState({}),[events,setEvents]=useState([]),[history,setHistory]=useState([]),[action,setAction]=useState(null),[assist,setAssist]=useState(false),[sub,setSub]=useState(null),[bench,setBench]=useState(false),[queue,setQueue]=useState(false),[notes,setNotes]=useState(''),[swap,setSwap]=useState(null),[late,setLate]=useState(false),[extra,setExtra]=useState([]);
    const reserves=[...players,...extra].filter(p=>![...teams.teamA,...teams.teamB].some(q=>q.id===p.id));
    const {clock,timeLeft:timer,isPaused:paused,toggle,addMinute,setDuration}=useMatchClock(duration*60,visible);
    const save=()=>setHistory(old=>[...old,{score,stats,teams,events}]);
    const register=(assisterId,key,cancel=false)=>{
        if(cancel||!key){setAssist(false);setAction(null);return;}
        if(!action?.player)return;
        save();const {player,teamKey}=action;
        const next={...stats,[player.id]:{...stats[player.id],[key]:(stats[player.id]?.[key]||0)+1}};
        if(assisterId)next[assisterId]={...stats[assisterId],assists:(stats[assisterId]?.assists||0)+1};
        setStats(next);
        if(key==='goals'||key==='ownGoals'){const team=key==='goals'?teamKey:teamKey==='teamA'?'teamB':'teamA';setScore(old=>({...old,[team]:old[team]+1}));}
        const types={goals:'goal',ownGoals:'ownGoal',assists:'assist',tackles:'tackle',saves:'save',dribbles:'dribble',failures:'failure'};
        setEvents(old=>[{id:Date.now()+'-'+old.length,type:types[key]||key,playerName:player.name,teamKey,minute:Math.floor(Math.max(0,duration*60-getRemainingSeconds(clock))/60),assistName:players.find(p=>p.id===assisterId)?.name},...old]);setAction(null);setAssist(false);
    };
    const replace=(out,incoming)=>{const p=typeof incoming==='string'?players.find(p=>p.id===incoming):incoming;if(!p)return;save();setTeams(old=>Object.fromEntries(Object.entries(old).map(([k,list])=>[k,list.map(q=>q.id===out.id?p:q)])));setSub(null);};
    return <><LiveMatchTracker teams={teams} score={score} timeLeft={timer} isPaused={paused} history={history} playerStats={stats} playerForAction={action} isAssistModalOpen={assist} teammates={(teams[action?.teamKey]||[]).filter(p=>p.id!==action?.player?.id)} notes={notes} onNotesChange={setNotes} onTogglePause={toggle} onAddMinute={addMinute} onSetTimer={setDuration} onUndo={()=>{const h=history.at(-1);if(h){setScore(h.score);setStats(h.stats);setTeams(h.teams);setEvents(h.events);setHistory(old=>old.slice(0,-1));}}} onEndMatch={onEnd} onPlayerAction={(player,teamKey)=>setAction(player?{player,teamKey}:null)} onGoal={()=>setAssist(true)} onSelectAssister={register} onInitiateSubstitution={p=>{setSub(p);setAction(null);}} onInitiateTeamSwap={(player,teamKey)=>{setSwap({player,teamKey});setAction(null);}} timelineEvents={events} waitingTeams={reserves.length?[reserves]:[]} onReplaceTeam={(key)=>{if(reserves.length){save();setTeams(old=>({...old,[key]:reserves}));}}} openBench={()=>setBench(true)} openQueue={()=>setQueue(true)} openCreatePlayer={()=>setLate(true)} t={t}/>
    <SubstitutionModal isOpen={!!sub} playerOut={sub} availableSubs={reserves} onClose={()=>setSub(null)} onConfirm={(out,incoming)=>replace(out,incoming)} t={t}/>
    <TeamSwapModal isOpen={Boolean(swap)} playerToSwap={swap} availableTargets={swap?teams[swap.teamKey==='teamA'?'teamB':'teamA']:[]} onClose={()=>setSwap(null)} onConfirm={(out,incoming)=>{save();setTeams(old=>Object.fromEntries(Object.entries(old).map(([k,list])=>[k,list.map(p=>p.id===out.id?incoming:p.id===incoming.id?out:p)])));setSwap(null);}} t={t}/>
    <LatePlayerModal isOpen={late} onClose={()=>setLate(false)} availablePlayers={reserves} currentTeams={[teams.teamA,teams.teamB,[]]} numberOfTeams={2} onSubmit={async({targetIndex,playerId,playerData})=>{const p=playerId?reserves.find(r=>r.id===playerId):{...playerData,id:'demo-late-'+Date.now()};if(!p)return;save();if(!playerId)setExtra(old=>[...old,p]);if(targetIndex===0||targetIndex===1)setTeams(old=>({...old,[targetIndex===0?'teamA':'teamB']:[...old[targetIndex===0?'teamA':'teamB'],p]}));}} t={t}/>
    <ReservePanel isOpen={bench} onClose={()=>setBench(false)} reserves={reserves} teamLabels={['Time A','Time B']} onAddToTeam={(p,index)=>{save();setTeams(old=>({...old,[index===0?'teamA':'teamB']:[...old[index===0?'teamA':'teamB'],p]}));setBench(false);}}/>
    <QueuePanel isOpen={queue} onClose={()=>setQueue(false)} waitingTeams={reserves.length?[reserves]:[]}/></>;
}
