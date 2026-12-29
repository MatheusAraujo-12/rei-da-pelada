import React from 'react';
import MatchFlow from '../features/matches/MatchFlow';
import {loadMatchFlowState,saveMatchFlowConfig} from '../features/matches/services/matchLocalStorage';

export default function PreviewMatchWorkspace({players,groupId,visible,onMatchEnd,onSessionEnd,t}){
    // Only seed the sample roster when the agenda has not supplied a lineup.
    React.useState(()=>{
        if(!loadMatchFlowState(groupId).config)saveMatchFlowConfig(groupId,{
            selectedPlayerIds:players.slice(0,8).map(p=>p.id),numberOfTeams:2,drawType:'self',
            matchDurationMin:10,playersPerTeam:5,setupMode:'auto',streakLimit:2,
        });
    });
    return <MatchFlow players={players} groupId={groupId} currentUserId={players[0].id} visible={visible} onMatchEnd={onMatchEnd} onSessionEnd={onSessionEnd} t={t}/>;
}
