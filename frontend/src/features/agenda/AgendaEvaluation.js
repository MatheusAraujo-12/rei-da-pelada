import {useTranslation} from '../../utils/useTranslation';
import React,{useEffect,useState} from 'react';
import * as sessionApi from '../../services/api/sessionApi';
import EvaluationCard from './EvaluationCard';

const DAY=24*60*60*1000;
const timestamp=value=>{
    if(value==null)return NaN;
    if(typeof value.toMillis==='function')return value.toMillis();
    if(typeof value.seconds==='number')return value.seconds*1000;
    return new Date(value).getTime();
};
const sessionEnd=session=> {
    const ended=timestamp(session.endedAt);
    return Number.isFinite(ended)?ended:timestamp(session.date);
};

function PendingCard({groupId,userId,session,deadline,onEvaluate}){
    const {language:uiLocale}=useTranslation();
    const [pending,setPending]=useState(false);
    useEffect(()=>{
        setPending(false);
        return sessionApi.subscribeToOwnSessionFeedback({groupId,sessionId:session.id,userId,onChange:exists=>setPending(!exists),onError:error=>{setPending(false);console.error('Não foi possível consultar avaliação:',error);}});
    },[groupId,session.id,userId]);
    if(!pending)return null;
    return <EvaluationCard sessionName={new Date(sessionEnd(session)).toLocaleDateString(uiLocale)} deadline={new Date(deadline)} onEvaluate={()=>onEvaluate(session)}/>;
}

export default function AgendaEvaluation({groupId,userId,onEvaluate}){
    const [sessions,setSessions]=useState([]);
    const [now,setNow]=useState(Date.now);
    useEffect(()=>{
        if(!groupId||!userId)return;
        setSessions([]);
        const stop=sessionApi.subscribeToRecentSessions({groupId,since:new Date(Date.now()-DAY),onChange:items=>{setSessions(items);setNow(Date.now());},onError:error=>{setSessions([]);console.error('Não foi possível carregar avaliações:',error);}});
        const refresh=()=>setNow(Date.now());
        const timer=setInterval(refresh,30000);
        window.addEventListener("focus",refresh);window.addEventListener("pageshow",refresh);document.addEventListener("visibilitychange",refresh);
        return ()=>{stop();clearInterval(timer);window.removeEventListener("focus",refresh);window.removeEventListener("pageshow",refresh);document.removeEventListener("visibilitychange",refresh);};
    },[groupId,userId]);
    return <>{sessions.filter(session=>{
        const end=sessionEnd(session);
        return Number.isFinite(end)&&end<=now&&now<end+DAY&&Array.isArray(session.players)&&session.players.includes(userId)&&session.players.some(id=>id!==userId);
    }).map(session=><PendingCard key={session.id} groupId={groupId} userId={userId} session={session} deadline={sessionEnd(session)+DAY} onEvaluate={onEvaluate}/>)}</>;
}