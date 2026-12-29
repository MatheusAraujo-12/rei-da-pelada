import {useTranslation as useUiTranslation} from '../../utils/useTranslation';
import React,{useEffect,useMemo,useState} from 'react';
import {LucideSlidersHorizontal,LucidePencil,LucideUsers,LucideBarChart3,LucideChevronRight,LucideSearch,LucideCheck} from 'lucide-react';
import {attendanceIds,attendanceRoster,actualPlayerIds,sessionPlayedAt,sessionTitle,validateSessionAdminPatch} from './sessionAdminModel';

const localInput = ms => {
    if(ms==null)return '';
    const date=new Date(ms);
    return new Date(ms-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
};

export default function SessionAdminPanel({session,players=[],matches=[],onEditMatch,onSave,onLoadContext,loading=false}){
    const {t:tr,language:uiLocale}=useUiTranslation();

    const [tab,setTab]=useState(null);
    const [context,setContext]=useState({});
    const [contextReady,setContextReady]=useState(!onLoadContext);
    const [form,setForm]=useState(null);
    const [ids,setIds]=useState([]);
    const [search,setSearch]=useState('');
    const [saving,setSaving]=useState(false);
    const [error,setError]=useState('');
    const [notice,setNotice]=useState('');
    const roster=useMemo(()=>attendanceRoster(session,players,matches,context),[session,players,matches,context]);
    const played=new Set(actualPlayerIds(session));
    useEffect(()=>{
        if(!tab||tab==='stats'||contextReady)return;
        let live=true;
        setError('');
        Promise.resolve(onLoadContext?.()).then(data=>{if(live){setContext(data||{});setContextReady(true);}}).catch(()=>{if(live)setError('Não foi possível carregar os dados da pelada. Feche e tente novamente.');});
        return ()=>{live=false;};
    },[tab,contextReady,onLoadContext]);
    useEffect(()=>{
        if(!contextReady)return;
        if(tab==='details'&&!form)setForm({title:sessionTitle(session),when:localInput(sessionPlayedAt(session,context)),location:session.location??context.location??''});
        if(tab==='attendance')setIds(attendanceIds(session,context));
    },[tab,contextReady,session,context]); // Reset from persisted values when switching actions.
    const open=next=>{
        if(saving)return;
        setTab(old=>old===next?null:next);setForm(null);setError('');setNotice('');setSearch('');
    };
    const save=async patch=>{
        if(saving)return;
        setSaving(true);setError('');
        try{const clean=validateSessionAdminPatch(patch);await onSave(clean);setNotice('Alterações salvas.');setTab(null);}
        catch(e){setError(e?.message||'Não foi possível salvar.');}
        finally{setSaving(false);}
    };
    const normalize=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    return <section className="rdp-admin-panel" aria-label={tr("Administração da pelada")}>
        <div className="rdp-admin-heading"><span className="rdp-admin-mark"><LucideSlidersHorizontal size={22}/></span><div><h3>{tr("Administrar pelada")}</h3><p>{tr("Disponível apenas para administradores.")}</p></div></div>
        <div className="rdp-admin-actions">
            {[{key:'stats',label:'Estatísticas',icon:LucideBarChart3},{key:'details',label:'Alterar pelada',icon:LucidePencil},{key:'attendance',label:'Alterar presença',icon:LucideUsers}].map(({key,label,icon:Icon})=><button type="button" key={key} aria-expanded={tab===key} disabled={saving} onClick={()=>open(key)}><Icon size={23}/><span>{tr(label)}</span><LucideChevronRight size={15}/></button>)}
        </div>
        {notice&&<p role="status" className="text-sm text-emerald-300">{tr(notice)}</p>}
        {error&&<p role="alert" className="text-sm text-rose-300">{tr(error)}</p>}
        {tab==='stats'&&<div className="rdp-admin-body"><h4>{tr("Escolher partida")}</h4><p className="text-xs text-gray-400">{tr("Edite os números de cada jogador na partida em que foram registrados.")}</p>{loading?<p>{tr("Carregando partidas…")}</p>:matches.length?matches.map((match,index)=><button disabled={!match.id} type="button" key={match.id||index} className="rdp-admin-match" onClick={()=>onEditMatch(match)}><span><strong>{tr("Partida")+" "}{index+1}</strong><small>{tr("Time A × Time B")}</small></span><b>{match.score?.teamA??0} × {match.score?.teamB??0}</b><LucidePencil size={18}/></button>):<p className="text-sm text-gray-400">{tr("Nenhuma partida registrada.")}</p>}</div>}
        {tab==='details'&&<div className="rdp-admin-body"><h4>{tr("Dados da pelada")}</h4>{!form?<p className="text-sm text-gray-400">{tr("Carregando dados…")}</p>:<form className="rdp-admin-form" onSubmit={e=>{e.preventDefault();save({title:form.title,playedAt:new Date(form.when).getTime(),location:form.location});}}><label>{tr("Nome")}<input required maxLength={80} value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label><label>{tr("Data e horário")}<input required type="datetime-local" value={form.when} max={localInput(Date.now())} onChange={e=>setForm({...form,when:e.target.value})}/></label><label>{tr("Local")}<input maxLength={120} value={form.location} onChange={e=>setForm({...form,location:e.target.value})} placeholder={tr("Campo ou arena")}/></label><p className="text-xs text-gray-400">{tr("Corrige os dados do relatório, sem reabrir a pelada ou alterar o horário real das partidas.")}</p><button disabled={saving} className="rdp-primary" type="submit">{saving?tr("Salvando…"):tr("Salvar dados")}</button></form>}</div>}
        {tab==='attendance'&&<div className="rdp-admin-body"><div className="flex items-center justify-between gap-2"><h4>{tr("Presença final")}</h4><span className="text-sm text-yellow-300 font-bold">{ids.length}{" "+tr("presentes")}</span></div><p className="text-xs text-gray-400">{tr("A lista de presença é independente das estatísticas e dos jogadores que efetivamente disputaram as partidas.")}</p>{!contextReady?<p className="text-sm text-gray-400">{tr("Carregando presença…")}</p>:<><label className="rdp-search"><LucideSearch size={18}/><input aria-label={tr("Buscar jogador para presença")} value={search} onChange={e=>setSearch(e.target.value)} placeholder={tr("Buscar jogador")}/></label><div className="rdp-admin-roster">{roster.filter(p=>normalize(p.name).includes(normalize(search))).map(p=>{const checked=ids.includes(p.id);return <label key={p.id} className="rdp-admin-person"><span className="rdp-admin-person-avatar">{p.photoURL?<img src={p.photoURL} alt="" loading="lazy"/>:p.name.slice(0,2).toUpperCase()}</span><span className="flex-1 min-w-0"><strong>{p.name}</strong><small>{played.has(p.id)?tr("Disputou partida"):tr("Elenco / convidado")}</small></span><input type="checkbox" disabled={saving} checked={checked} onChange={()=>setIds(old=>checked?old.filter(id=>id!==p.id):[...old,p.id])} aria-label={tr("Presença de")+" "+p.name}/>{checked&&<LucideCheck size={17} className="text-yellow-300"/>}</label>})}</div><button className="rdp-primary" disabled={saving} onClick={()=>save({attendancePlayerIds:ids})}>{saving?tr("Salvando…"):tr("Salvar presença")}</button></>}</div>}
    </section>;
}