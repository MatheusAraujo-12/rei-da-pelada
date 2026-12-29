export const isGroupAdmin=(group,uid)=>Boolean(uid&&group&&(group.createdBy===uid||(group.members?.includes(uid)&&group.admins?.includes(uid))));
export const personalStats=(groupMatches,uid)=>{
  const totals={matches:0,goals:0,assists:0,tackles:0,saves:0,dribbles:0};
  for(const matches of groupMatches){
    const seen=new Set();
    for(const match of matches){
      if(match.id&&seen.has(match.id))continue;
      if(match.id)seen.add(match.id);
      const stats=match.playerStats?.[uid];
      const participated=stats||match.resultsPerPlayer?.[uid]||Object.values(match.teams||{}).some(team=>Array.isArray(team)&&team.some(p=>p?.id===uid));
      if(!participated)continue;
      totals.matches++;
      for(const key of Object.keys(totals).filter(k=>k!=='matches')){const n=Number(stats?.[key]||0);if(Number.isFinite(n)&&n>=0)totals[key]+=n;}
    }
  }
  return totals;
};
