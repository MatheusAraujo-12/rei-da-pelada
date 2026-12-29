import React,{useContext,useEffect,useState} from 'react';
import {LucideArrowRight,LucideCalendar,LucideCheck,LucideChevronRight,LucideDoorOpen,LucideLogOut,LucideMapPin,LucidePlus,LucideSettings,LucideShield,LucideUser,LucideUsers,LucideX,LucidePlay} from 'lucide-react';
import UserSettingsPanel from '../settings/UserSettingsPanel';
import {SettingsContext} from '../../context/SettingsContext';
import {APP_VIEWS} from '../../app/views';
import {hasResumableSession} from '../matches/services/matchLocalStorage';
import * as repository from './dashboardRepository';
import {recordAttendance} from '../agenda/agendaRepository';
import {isGroupAdmin,personalStats} from './dashboardModel';

const labels={matches:'Partidas',goals:'Gols',assists:'Assistências',tackles:'Desarmes',saves:'Defesas',dribbles:'Dribles'};
const dateLabel=ts=>new Date(ts).toLocaleString('pt-BR',{weekday:'short',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
function Upcoming({event,group,uid,onEnter}){
  const [own,setOwn]=useState(undefined),[busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>{setOwn(undefined);setError('');return repository.watchOwn(group.id,event.id,uid,setOwn,()=>setError('Não foi possível consultar sua resposta.'));},[group.id,event.id,uid]);
  const answer=async status=>{setBusy(true);setError('');try{await recordAttendance({groupId:group.id,eventId:event.id,playerId:uid,status,current:own});}catch{setError('Não foi possível salvar a resposta. Tente novamente.');}finally{setBusy(false);}};
  const disabled=busy||own===undefined||Boolean(own?.checkedInAt)||event.startsAt<Date.now();
  return <article className="rdp-home-event"><div className="rdp-home-calendar"><LucideCalendar size={22}/><b>{new Date(event.startsAt).getDate()}</b><small>{new Date(event.startsAt).toLocaleDateString('pt-BR',{month:'short'})}</small></div><div className="rdp-home-event-content"><strong>{group.name}</strong><span>{dateLabel(event.startsAt)}</span><span><LucideMapPin size={13}/> {event.location||'Local a definir'}</span><div className="rdp-home-response" role="status">{own?.checkedInAt?'Presença registrada':own?.status==='confirmed'?'Resposta: vou':own?.status==='declined'?'Resposta: não vou':own===undefined?'Consultando resposta…':'Aguardando sua resposta'}</div><div className="rdp-home-answer"><button className={own?.status==='confirmed'?'rdp-primary':'rdp-secondary'} disabled={disabled||own?.status==='confirmed'} onClick={()=>answer('confirmed')}><LucideCheck size={15}/> Vou</button><button className={own?.status==='declined'?'rdp-primary':'rdp-secondary'} disabled={disabled||own?.status==='declined'} onClick={()=>answer('declined')}><LucideX size={15}/> Não vou</button><button className="rdp-home-link" onClick={()=>onEnter(group.id,APP_VIEWS.AGENDA)}>Agenda do grupo <LucideChevronRight size={15}/></button></div>{error&&<p role="alert" className="text-sm text-red-300">{error}</p>}</div></article>;
}
export default function UserDashboard({playerProfile,uid=playerProfile?.id,groups=[],onEnterGroup,onGoToGroupGate,onLogout,onLeaveGroup,onEditProfile}){
  const [settings,setSettings]=useState(false),[liveGroups,setLiveGroups]=useState({}),[events,setEvents]=useState({}),[history,setHistory]=useState({}),[refresh,setRefresh]=useState(0),[expanded,setExpanded]=useState(false);
  const {preferences,setPreferences}=useContext(SettingsContext);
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
    <section className="rdp-home-hero"><div className="rdp-home-profile"><button className="rdp-home-avatar" onClick={onEditProfile} aria-label="Editar perfil">{playerProfile.photoURL?<img src={playerProfile.photoURL} alt=""/>:<LucideUser size={34}/>}</button><div><p>Seu futebol, em um só lugar</p><h1>Olá, {playerProfile.name?.split(' ')[0]}!</h1><button className="rdp-home-link" onClick={onEditProfile}>Meu perfil <LucideChevronRight size={16}/></button></div><div className="rdp-home-tools"><button aria-label="Configurações" onClick={()=>setSettings(true)}><LucideSettings size={20}/></button><button aria-label="Sair da conta" onClick={onLogout}><LucideLogOut size={20}/></button></div></div><div className="rdp-home-ctas"><button className="rdp-primary" onClick={()=>onGoToGroupGate('create')}><LucidePlus size={21}/> Criar pelada</button><button className="rdp-secondary" onClick={()=>onGoToGroupGate('join')}><LucideUsers size={20}/> Entrar em grupo</button></div></section>
    <div className="rdp-home-columns"><div className="rdp-home-column">
      <section className="rdp-home-section"><header><h2>Minha agenda</h2><span>{upcoming.length} próximas</span></header>{eventsLoading&&<p className="rdp-home-empty" role="status">Carregando agenda…</p>}{eventsError&&<p className="rdp-home-empty" role="alert">Não foi possível consultar todos os grupos. <button className="rdp-home-link" onClick={()=>setRefresh(n=>n+1)}>Tentar novamente</button></p>}{!eventsLoading&&!upcoming.length&&<p className="rdp-home-empty">Nenhuma pelada agendada por enquanto.</p>}{upcoming.slice(0,expanded?undefined:3).map(({event,group})=><Upcoming key={group.id+':'+event.id} event={event} group={group} uid={uid} onEnter={onEnterGroup}/>)}{upcoming.length>3&&<button className="rdp-secondary w-full" onClick={()=>setExpanded(v=>!v)}>{expanded?'Mostrar menos':'Ver todas as próximas peladas'}</button>}</section>
      <section className="rdp-home-section"><header><h2>Minha carreira</h2><span>Todos os grupos atuais</span></header><div className="rdp-home-stats">{Object.entries(labels).map(([key,label])=><div key={key}><b>{statsLoading||statsError?'—':result[key]}</b><small>{label}</small></div>)}</div>{statsLoading?<p className="rdp-home-empty">Carregando partidas registradas…</p>:statsError?<p className="rdp-home-empty" role="alert">Estatísticas indisponíveis. <button className="rdp-home-link" onClick={()=>setRefresh(n=>n+1)}>Atualizar</button></p>:null}</section>
    </div><div className="rdp-home-column">
      <section className="rdp-home-section"><header><h2>Meus grupos</h2><span>{groups.length} grupos</span></header>{!groups.length&&<p className="rdp-home-empty">Crie sua pelada ou entre com o convite de um grupo.</p>}{current.map(g=><article className="rdp-home-group" key={g.id}><button className="rdp-home-group-main" onClick={()=>onEnterGroup(g.id)}><span className="rdp-home-crest">{g.crestURL?<img src={g.crestURL} alt=""/>:<LucideShield size={25}/>}</span><span><strong>{g.name}</strong><small>{g.members?.length||0} membros · {liveGroups[g.id]===undefined?'Verificando acesso':isGroupAdmin(liveGroups[g.id],uid)?'Administrador':'Jogador'}</small></span><LucideArrowRight size={19}/></button><button className="rdp-home-leave" aria-label={'Sair de '+g.name} onClick={()=>onLeaveGroup(g)}><LucideDoorOpen size={17}/></button></article>)}</section>
      {adminGroups.length>0&&<section className="rdp-home-section rdp-home-admin"><header><h2><LucideShield size={20}/> Gestão das peladas</h2><span>{adminGroups.length} sob sua gestão</span></header>{adminGroups.map(g=><article className="rdp-home-management" key={g.id}><strong>{g.name}</strong><div><button className="rdp-secondary" onClick={()=>onEnterGroup(g.id,APP_VIEWS.AGENDA)}><LucideCalendar size={16}/> Agenda</button><button className="rdp-secondary" onClick={()=>onEnterGroup(g.id,APP_VIEWS.MATCH)}><LucidePlay size={16}/>{hasResumableSession(g.id)?'Retomar jogo':'Iniciar jogo'}</button><button className="rdp-secondary" onClick={()=>onEnterGroup(g.id,APP_VIEWS.ADMIN)}><LucideSettings size={16}/> Gestão</button></div></article>)}</section>}
    </div></div><UserSettingsPanel isOpen={settings} onClose={()=>setSettings(false)} onApply={setPreferences} preferences={preferences}/></main>;
}
