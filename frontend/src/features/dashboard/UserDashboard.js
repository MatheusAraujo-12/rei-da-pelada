import {useTranslation as useUiTranslation} from '../../utils/useTranslation';
import React,{useEffect,useState} from 'react';
import {LucideArrowRight,LucideCalendar,LucideCheck,LucideChevronRight,LucideDoorOpen,LucideLogOut,LucideMapPin,LucidePlus,LucideSettings,LucideShield,LucideUser,LucideUsers,LucideX,LucidePlay} from 'lucide-react';
import UserSettingsPanel from '../settings/UserSettingsPanel';
import {APP_VIEWS} from '../../app/views';
import {hasResumableSession} from '../matches/services/matchLocalStorage';
import * as repository from './dashboardRepository';
import {recordAttendance} from '../agenda/agendaRepository';
import {isGroupAdmin,personalStats} from './dashboardModel';

const labels={matches:'Partidas',goals:'Gols',assists:'Assistências',tackles:'Desarmes',saves:'Defesas',dribbles:'Dribles'};
const dateLabel = (ts, locale='pt-BR') =>new Date(ts).toLocaleString(locale,{weekday:'short',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
function Upcoming({event,group,uid,onEnter}){
    const {t:tr,language:uiLocale}=useUiTranslation();

  const [own,setOwn]=useState(undefined),[busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>{setOwn(undefined);setError('');return repository.watchOwn(group.id,event.id,uid,setOwn,()=>setError('Não foi possível consultar sua resposta.'));},[group.id,event.id,uid]);
  const answer=async status=>{setBusy(true);setError('');try{await recordAttendance({groupId:group.id,eventId:event.id,playerId:uid,status,current:own});}catch{setError('Não foi possível salvar a resposta. Tente novamente.');}finally{setBusy(false);}};
  const disabled=busy||own===undefined||Boolean(own?.checkedInAt)||event.startsAt<Date.now();
  return <article className="rdp-home-event"><div className="rdp-home-calendar"><LucideCalendar size={22}/><b>{new Date(event.startsAt).getDate()}</b><small>{new Date(event.startsAt).toLocaleDateString(uiLocale,{month:'short'})}</small></div><div className="rdp-home-event-content"><strong>{group.name}</strong><span>{dateLabel(event.startsAt,uiLocale)}</span><span><LucideMapPin size={13}/> {event.location||tr("Local a definir")}</span><div className="rdp-home-response" role="status">{own?.checkedInAt?tr("Presença registrada"):own?.status==='confirmed'?tr("Resposta: vou"):own?.status==='declined'?tr("Resposta: não vou"):own===undefined?tr("Consultando resposta…"):tr("Aguardando sua resposta")}</div><div className="rdp-home-answer"><button className={own?.status==='confirmed'?'rdp-primary':'rdp-secondary'} disabled={disabled||own?.status==='confirmed'} onClick={()=>answer('confirmed')}><LucideCheck size={15}/>{" "+tr("Vou")}</button><button className={own?.status==='declined'?'rdp-primary':'rdp-secondary'} disabled={disabled||own?.status==='declined'} onClick={()=>answer('declined')}><LucideX size={15}/>{" "+tr("Não vou")}</button><button className="rdp-home-link" onClick={()=>onEnter(group.id,APP_VIEWS.AGENDA)}>{tr("Agenda do grupo")+" "}<LucideChevronRight size={15}/></button></div>{error&&<p role="alert" className="text-sm text-red-300">{tr(error)}</p>}</div></article>;
}
export default function UserDashboard({playerProfile,uid=playerProfile?.id,groups=[],onEnterGroup,onGoToGroupGate,onLogout,onLeaveGroup,onEditProfile,preview=false}){
    const {t:tr,language:uiLocale}=useUiTranslation();

  const [settings,setSettings]=useState(false),[liveGroups,setLiveGroups]=useState({}),[events,setEvents]=useState({}),[history,setHistory]=useState({}),[refresh,setRefresh]=useState(0),[expanded,setExpanded]=useState(false);
  const ids=JSON.stringify([...new Set(groups.map(g=>g.id).filter(Boolean))].sort());
  useEffect(()=>{
    let active=true;setLiveGroups({});setEvents({});setHistory({});
    const update=(setter,id,value)=>{if(active)setter(old=>({...old,[id]:value}));};
    const clean=JSON.parse(ids).flatMap(id=>[
      repository.watchGroup(id,g=>update(setLiveGroups,id,g),()=>update(setLiveGroups,id,null)),
      repository.watchEvents(id,e=>update(setEvents,id,e),()=>update(setEvents,id,null))
    ]);
    JSON.parse(ids).forEach(id=>repository.loadMatches(id).then(m=>update(setHistory,id,m),()=>update(setHistory,id,null)));
    return()=>{active=false;clean.forEach(fn=>fn());};
  },[ids,uid,refresh]);
  const current=groups.filter(g=>liveGroups[g.id]!==null).map(g=>({...g,...liveGroups[g.id]}));
  const adminGroups=current.filter(g=>isGroupAdmin(liveGroups[g.id],uid));
  const upcoming=current.flatMap(g=>(events[g.id]||[]).filter(e=>e.status==='scheduled'&&e.startsAt>=Date.now()).map(e=>({event:e,group:g}))).sort((a,b)=>a.event.startsAt-b.event.startsAt);
  const result=personalStats(current.map(g=>history[g.id]||[]),uid);
  const statsLoading=current.some(g=>history[g.id]===undefined),statsError=current.some(g=>history[g.id]===null);
  const eventsLoading=current.some(g=>events[g.id]===undefined),eventsError=current.some(g=>events[g.id]===null);
  return <main className="rdp-home">
    <section className="rdp-home-hero"><div className="rdp-home-profile"><button className="rdp-home-avatar" onClick={onEditProfile} aria-label={tr("Editar perfil")}>{playerProfile.photoURL?<img src={playerProfile.photoURL} alt=""/>:<LucideUser size={34}/>}</button><div><p>{tr("Seu futebol, em um só lugar")}</p><h1>{tr("Olá,")+" "}{playerProfile.name?.split(' ')[0]}!</h1><button className="rdp-home-link" onClick={onEditProfile}>{tr("Meu perfil")+" "}<LucideChevronRight size={16}/></button></div><div className="rdp-home-tools"><button aria-label={tr("Configurações")} onClick={()=>setSettings(true)}><LucideSettings size={20}/></button><button aria-label={tr("Sair da conta")} onClick={onLogout}><LucideLogOut size={20}/></button></div></div><div className="rdp-home-ctas"><button className="rdp-primary" onClick={()=>onGoToGroupGate('create')}><LucidePlus size={21}/>{" "+tr("Criar pelada")}</button><button className="rdp-secondary" onClick={()=>onGoToGroupGate('join')}><LucideUsers size={20}/>{" "+tr("Entrar em grupo")}</button></div></section>
    <div className="rdp-home-columns"><div className="rdp-home-column">
      <section className="rdp-home-section"><header><h2>{tr("Minha agenda")}</h2><span>{upcoming.length}{" "+tr("próximas")}</span></header>{eventsLoading&&<p className="rdp-home-empty" role="status">{tr("Carregando agenda…")}</p>}{eventsError&&<p className="rdp-home-empty" role="alert">{tr("Não foi possível consultar todos os grupos.")+" "}<button className="rdp-home-link" onClick={()=>setRefresh(n=>n+1)}>{tr("Tentar novamente")}</button></p>}{!eventsLoading&&!upcoming.length&&<p className="rdp-home-empty">{tr("Nenhuma pelada agendada por enquanto.")}</p>}{upcoming.slice(0,expanded?undefined:3).map(({event,group})=><Upcoming key={group.id+':'+event.id} event={event} group={group} uid={uid} onEnter={onEnterGroup}/>)}{upcoming.length>3&&<button className="rdp-secondary w-full" onClick={()=>setExpanded(v=>!v)}>{expanded?tr("Mostrar menos"):tr("Ver todas as próximas peladas")}</button>}</section>
      <section className="rdp-home-section"><header><h2>{tr("Minha carreira")}</h2><span>{tr("Todos os grupos atuais")}</span></header><div className="rdp-home-stats">{Object.entries(labels).map(([key,label])=><div key={key}><b>{statsLoading||statsError?'—':result[key]}</b><small>{tr(label)}</small></div>)}</div>{statsLoading?<p className="rdp-home-empty">{tr("Carregando partidas registradas…")}</p>:statsError?<p className="rdp-home-empty" role="alert">{tr("Estatísticas indisponíveis.")+" "}<button className="rdp-home-link" onClick={()=>setRefresh(n=>n+1)}>{tr("Atualizar")}</button></p>:null}</section>
    </div><div className="rdp-home-column">
      <section className="rdp-home-section"><header><h2>{tr("Meus grupos")}</h2><span>{groups.length}{" "+tr("grupos")}</span></header>{!groups.length&&<p className="rdp-home-empty">{tr("Crie sua pelada ou entre com o convite de um grupo.")}</p>}{current.map(g=><article className="rdp-home-group" key={g.id}><button className="rdp-home-group-main" onClick={()=>onEnterGroup(g.id)}><span className="rdp-home-crest">{g.crestURL?<img src={g.crestURL} alt=""/>:<LucideShield size={25}/>}</span><span><strong>{g.name}</strong><small>{g.members?.length||0}{" "+tr("membros ·")+" "}{liveGroups[g.id]===undefined?tr("Verificando acesso"):isGroupAdmin(liveGroups[g.id],uid)?tr("Administrador"):tr("Jogador")}</small></span><LucideArrowRight size={19}/></button><button className="rdp-home-leave" aria-label={tr("Sair de")+" "+g.name} onClick={()=>onLeaveGroup(g)}><LucideDoorOpen size={17}/></button></article>)}</section>
      {adminGroups.length>0&&<section className="rdp-home-section rdp-home-admin"><header><h2><LucideShield size={20}/>{" "+tr("Gestão das peladas")}</h2><span>{adminGroups.length}{" "+tr("sob sua gestão")}</span></header>{adminGroups.map(g=><article className="rdp-home-management" key={g.id}><strong>{g.name}</strong><div><button className="rdp-secondary" onClick={()=>onEnterGroup(g.id,APP_VIEWS.AGENDA)}><LucideCalendar size={16}/>{" "+tr("Agenda")}</button><button className="rdp-secondary" onClick={()=>onEnterGroup(g.id,APP_VIEWS.MATCH)}><LucidePlay size={16}/>{hasResumableSession(g.id)?tr("Retomar jogo"):tr("Iniciar jogo")}</button><button className="rdp-secondary" onClick={()=>onEnterGroup(g.id,APP_VIEWS.ADMIN)}><LucideSettings size={16}/>{" "+tr("Gestão")}</button></div></article>)}</section>}
    </div></div><UserSettingsPanel isOpen={settings} onClose={()=>setSettings(false)} preview={preview}/></main>;
}
