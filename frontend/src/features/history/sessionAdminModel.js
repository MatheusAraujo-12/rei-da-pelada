export const toMillis = value => {
    if(value == null) return NaN;
    if(typeof value.toMillis==='function') return value.toMillis();
    if(typeof value.seconds==='number') return value.seconds*1000;
    return new Date(value).getTime();
};
export const sessionPlayedAt = (session={},context={}) => {
    for(const value of [session.playedAt,context.startsAt,session.date,session.endedAt]){
        const ms=toMillis(value);
        if(Number.isFinite(ms)&&ms>0)return ms;
    }
    return null;
};
export const sessionTitle = session => session?.title || 'Pelada';
export const sessionDateLabel = (session,context,locale='pt-BR') => {
    const ms=sessionPlayedAt(session,context);
    return ms==null?'Data indefinida':new Date(ms).toLocaleDateString(locale,{day:'2-digit',month:'long',year:'numeric'});
};
export const actualPlayerIds = session => [...new Set([...(Array.isArray(session?.players)?session.players:Object.keys(session?.players||{})),...(Array.isArray(session?.matches)?session.matches.flatMap(m=>[...(m.teams?.teamA||[]),...(m.teams?.teamB||[])].map(p=>p?.id)):[])].filter(id=>typeof id==='string'&&id))];
export const attendanceIds = (session={},context={}) => {
    const ids=Array.isArray(session.attendancePlayerIds)?session.attendancePlayerIds:[...actualPlayerIds(session),...(context.checkedInIds||[])];
    return [...new Set(ids.filter(id=>typeof id==='string'&&id))];
};
export const attendanceRoster = (session,players=[],matches=[],context={}) => {
    const byId=new Map();
    const add=p=>{if(p?.id)byId.set(p.id,{...byId.get(p.id),...p});};
    Object.entries(session?.stats||{}).forEach(([id,stats])=>add({id,name:stats?.name}));
    for(const m of matches) for(const roster of [m.teams?.teamA,m.teams?.teamB]) (roster||[]).forEach(add);
    players.forEach(add);
    [...actualPlayerIds(session),...attendanceIds(session,context)].forEach(id=>{if(!byId.has(id))add({id,name:id});});
    return [...byId.values()].map(p=>({...p,name:p.name||'Jogador sem nome'})).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
};
export const validateSessionAdminPatch = patch => {
    if(!patch||typeof patch!=='object')throw Error('Alteração inválida.');
    const out={};
    if(Object.prototype.hasOwnProperty.call(patch,'title')){
        if(typeof patch.title!=='string'||!patch.title.trim()||patch.title.trim().length>80)throw Error('Informe um nome de até 80 caracteres.');
        out.title=patch.title.trim();
    }
    if(Object.prototype.hasOwnProperty.call(patch,'playedAt')){
        if(!Number.isSafeInteger(patch.playedAt)||patch.playedAt<=0||patch.playedAt>Date.now())throw Error('Informe uma data e hora já ocorridas.');
        out.playedAt=patch.playedAt;
    }
    if(Object.prototype.hasOwnProperty.call(patch,'location')){
        if(typeof patch.location!=='string'||patch.location.trim().length>120)throw Error('Local deve ter até 120 caracteres.');
        out.location=patch.location.trim();
    }
    if(Object.prototype.hasOwnProperty.call(patch,'attendancePlayerIds')){
        const ids=patch.attendancePlayerIds;
        if(!Array.isArray(ids)||ids.length>200||ids.some(id=>typeof id!=='string'||!id.trim()||id.length>128))throw Error('Lista de presença inválida.');
        out.attendancePlayerIds=[...new Set(ids)];
    }
    if(!Object.keys(out).length)throw Error('Nenhuma alteração informada.');
    return out;
};