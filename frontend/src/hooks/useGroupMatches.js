import { useEffect, useState } from 'react';
import { MATCH_DATA_VIEWS } from '../app/views';
import * as matchApi from '../services/api/matchApi';
export const useGroupMatches = ({user,activeGroupId,currentView}) => {
    const scope=user?.uid && activeGroupId ? `${user.uid}:${activeGroupId}` : null;
    const [data,setData]=useState({scope:null,items:[]});
    const matches=data.scope===scope?data.items:[];
    const setMatches=value=>setData(previous=>({scope,items:typeof value==='function'?value(previous.scope===scope?previous.items:[]):value}));
    useEffect(()=>{
        if(!scope||!MATCH_DATA_VIEWS.has(currentView)) return;
        let active=true;
        const unsubscribe=matchApi.subscribeToMatches(activeGroupId,items=>{if(active)setData({scope,items});},error=>console.error('Falha ao carregar partidas:',error));
        return ()=>{active=false;unsubscribe();};
    },[scope,activeGroupId,currentView]);
    return {matches,setMatches};
};
