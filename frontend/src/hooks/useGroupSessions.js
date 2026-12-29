import { useEffect, useState } from 'react';
import { APP_VIEWS } from '../app/views';
import * as sessionApi from '../services/api/sessionApi';
export const useGroupSessions = ({user,activeGroupId,currentView}) => {
    const scope=user?.uid&&activeGroupId?`${user.uid}:${activeGroupId}`:null;
    const [data,setData]=useState({scope:null,items:[]});
    const savedSessions=data.scope===scope?data.items:[];
    const setSavedSessions=value=>setData(previous=>({scope,items:typeof value==='function'?value(previous.scope===scope?previous.items:[]):value}));
    useEffect(()=>{
        if(!scope||![APP_VIEWS.SESSIONS,APP_VIEWS.HALL_OF_FAME].includes(currentView))return;
        let active=true;
        const unsubscribe=sessionApi.subscribeToSessions(activeGroupId,items=>{if(active)setData({scope,items});},error=>console.error('Falha ao carregar sessões:',error));
        return ()=>{active=false;unsubscribe();};
    },[scope,activeGroupId,currentView]);
    return {savedSessions,setSavedSessions};
};
