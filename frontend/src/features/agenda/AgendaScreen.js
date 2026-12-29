import {useTranslation as useUiTranslation} from '../../utils/useTranslation';
import ConfirmationModal from '../../components/ConfirmationModal';
import React, {useEffect,useMemo,useState,useRef} from 'react';
import {LucideCalendar,LucideMapPin,LucideUsers,LucideCheckCircle,LucideClock,LucideShare2,LucidePlus,LucideEdit,LucideSearch,LucideUndo2} from 'lucide-react';
import {buildAttendance,getDraftPlayerIds,getArrivalPlayerIds,validateEvent,canSelfCheckIn,attendanceMillis} from './agendaModel';
import * as api from './agendaRepository';
import {subscribeGroup} from '../club/clubRepository';
import {hasResumableSession,loadMatchFlowState,saveMatchFlowConfig} from '../matches/services/matchLocalStorage';
import {agendaErrorMessage} from './geoCheckIn';

const input='w-full rounded-xl bg-gray-950 border border-gray-700 text-white px-3 py-3 min-w-0';
const secondary='rdp-secondary';
const primary='rdp-primary';
const localDate = value => {const d=new Date(value);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);};
const formatDate = (value, locale='pt-BR') => new Date(value).toLocaleString(locale,{weekday:'long',day:'2-digit',month:'long',hour:'2-digit',minute:'2-digit'});
const Avatar=({player})=><span className="w-10 h-10 rounded-full overflow-hidden bg-gray-700 flex shrink-0 items-center justify-center text-xs font-extrabold text-yellow-200">{player?.photoURL?<img src={player.photoURL} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async"/>:(player?.name||'?').slice(0,2).toUpperCase()}</span>;
const GoogleAttribution=()=> <span translate="no" className="block text-xs text-gray-300 font-normal whitespace-nowrap mt-2">Google Maps</span>;

export default function AgendaScreen({groupId,userId,groupName,players=[],isAdmin,onStartMatch,onManageSession,evaluation,groupSettings}){
    const {t:tr,language:uiLocale}=useUiTranslation();

    const [events,setEvents]=useState([]);
    const [cancelEventId,setCancelEventId]=useState(null);
    const [priority,setPriority]=useState({});
    useEffect(()=>{if(groupSettings!==undefined){setPriority(groupSettings||{});return;}setPriority({});if(groupId)return subscribeGroup(groupId,setPriority,()=>setPriority({}));},[groupId,groupSettings]);
    const [rows,setRows]=useState([]);
    const [selected,setSelected]=useState('');
    const [form,setForm]=useState(null);
    const [venue,setVenue]=useState(null);
    const [placeQuery,setPlaceQuery]=useState('');
    const [placeResults,setPlaceResults]=useState(null);
    const [searchBusy,setSearchBusy]=useState(false);
    const searchRevision=useRef(0);
    const [busy,setBusy]=useState(false);
    const [loading,setLoading]=useState(true);
    const [error,setError]=useState('');
    const [notice,setNotice]=useState('');
    const [addPlayerId,setAddPlayerId]=useState('');
    const [now,setNow]=useState(Date.now);
    useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),15000);return()=>clearInterval(timer);},[]);
    useEffect(()=>api.subscribeEvents(groupId,list=>{setEvents(list);setLoading(false);},e=>{setError('Não foi possível carregar a agenda. Confira a conexão e as permissões.');setLoading(false);console.error(e);}),[groupId]);
    const event=events.find(item=>item.id===selected)||events.find(item=>item.status==='scheduled' && item.startsAt>=Date.now()-86400000);
    useEffect(()=>{
        setVenue(null);
        if(!event?.id||!event.googlePlaceId)return;
        let current=true;
        api.getVenue({groupId,eventId:event.id}).then(place=>{if(current)setVenue(place);}).catch(()=>{});
        return()=>{current=false;};
    },[groupId,event?.id,event?.googlePlaceId]);
    useEffect(()=>{
        setRows([]);
        if (!event?.id) return;
        return api.subscribeAttendance(groupId,event.id,list=>{
            setRows(list);
            // Keep an already prepared lineup up to date when the administrator
            // records another arrival, without restarting an active session.
            const draft=loadMatchFlowState(groupId).config;
            if(draft?.scheduledEventId!==event.id||hasResumableSession(groupId))return;
            const ids=getArrivalPlayerIds({confirmed:list.filter(row=>row.status==='confirmed'),waiting:[]});
            if(JSON.stringify(ids)!==JSON.stringify(draft.arrivalPlayerIds||[])){
                saveMatchFlowConfig(groupId,{...draft,arrivalPlayerIds:ids,scheduledDraftRevision:Math.max(Date.now(),(draft.scheduledDraftRevision||0)+1)});
            }
        },e=>{setError('Não foi possível carregar a lista.');console.error(e);});
    },[groupId,event?.id]);
    const profiles=useMemo(()=>new Map(players.map(p=>[p.id,p])),[players]);
    const attendance=useMemo(()=>buildAttendance(event||{capacity:0},rows,[...profiles.keys()],priority),[event,rows,profiles,priority]);
    const own=rows.find(row=>row.playerId===userId);
    const responded=new Set(rows.filter(row=>['confirmed','declined'].includes(row.status)).map(row=>row.playerId));
    const pending=players.filter(player=>!responded.has(player.id));
    const arrivalIds=getArrivalPlayerIds(attendance);
    const checkedIn=arrivalIds.length;
    const active=event?.status==='scheduled';
    const selfCheckInOpen=canSelfCheckIn(event,now);
    const act=async(fn,message)=>{
        if (busy) return;
        setBusy(true);setError('');setNotice('');
        try{await fn();if(message)setNotice(message);}
        catch(e){setError(agendaErrorMessage(e));}
        finally{setBusy(false);}
    };
    const closeForm=()=>{searchRevision.current++;setSearchBusy(false);setForm(null);setPlaceResults(null);setPlaceQuery('');};
    const openForm=(item)=>{
        searchRevision.current++;setSearchBusy(false);setPlaceResults(null);setPlaceQuery(item?.location||'');
        setForm(item?{id:item.id,when:localDate(item.startsAt),location:item.location,capacity:item.capacity,googlePlaceId:item.googlePlaceId||'',place:venue?.id===item.googlePlaceId?venue:null}:{when:localDate(Date.now()+3600000),location:'',capacity:20,googlePlaceId:'',place:null});
    };
    const searchPlaces=async()=>{
        if(searchBusy||placeQuery.trim().length<3)return;
        const revision=++searchRevision.current;
        setSearchBusy(true);setPlaceResults(null);setError('');
        try{const places=await api.searchPlaces({groupId,query:placeQuery.trim()});if(revision===searchRevision.current)setPlaceResults(places);}
        catch(e){if(revision===searchRevision.current)setError(agendaErrorMessage(e));}
        finally{if(revision===searchRevision.current)setSearchBusy(false);}
    };
    const submit=e=>{
        e.preventDefault();
        const payload={startsAt:new Date(form.when).getTime(),location:form.location,capacity:Number(form.capacity),googlePlaceId:form.googlePlaceId};
        const problem=validateEvent(payload);if(problem){setError(problem);return;}
        void act(async()=>{await api.saveEvent({groupId,eventId:form.id,userId,...payload});closeForm();},'Pelada agendada!');
    };
    const updateAttendance=(id,status,checkIn)=>act(()=>api.recordAttendance({groupId,eventId:event.id,playerId:id,status,current:rows.find(r=>r.playerId===id),checkIn}), 'Lista atualizada.');
    const prepare=(mode)=>{
        if(hasResumableSession(groupId)){onStartMatch();return;}
        const ids=getDraftPlayerIds(attendance);
        if((mode==='arrival'?arrivalIds:ids).length<2){setError('São necessários pelo menos dois jogadores para a escalação.');return;}
        const old=loadMatchFlowState(groupId).config||{};
        saveMatchFlowConfig(groupId,{...old,setupMode:mode==='arrival'?'arrival':old.setupMode==='manual'?'manual':'auto',selectedPlayerIds:ids,arrivalPlayerIds:arrivalIds,benchPreferenceIds:[],scheduledEventId:event.id,scheduledDraftRevision:Date.now()});
        onStartMatch();
    };
    const share=()=>act(async()=>{
        const text='Rei da Pelada · '+groupName+'\n'+formatDate(event.startsAt,uiLocale)+'\nLocal: '+event.location+(event.googlePlaceId?'\nGoogle Maps: https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(event.location)+'&query_place_id='+encodeURIComponent(event.googlePlaceId):'')+'\nConfirmados: '+attendance.confirmed.length+'/'+event.capacity+'\nConfirme sua presença no aplicativo.';
        if(navigator.share) await navigator.share({title:'Próxima pelada',text});
        else {await navigator.clipboard.writeText(text);setNotice('Convite copiado. Cole no grupo do WhatsApp.');}
    });
    const renderRow=(row,waiting=false)=><div key={row.playerId} className="flex items-center gap-3 px-3 py-3 border-b border-gray-800 last:border-0">
        <Avatar player={profiles.get(row.playerId)}/><div className="flex-1 min-w-0"><p className="font-semibold truncate">{row.checkedInAt?`${arrivalIds.indexOf(row.playerId)+1}. `:''}{profiles.get(row.playerId)?.name}</p><p className="text-xs text-gray-400">{row.checkedInAt?`${tr("Chegou ao campo")} · ${new Date(attendanceMillis(row.checkedInAt)).toLocaleTimeString(uiLocale,{hour:'2-digit',minute:'2-digit',second:'2-digit'})}`:waiting?tr("Lista de espera"):profiles.get(row.playerId)?.position||tr("Confirmado")}</p></div>
        {row.locationVerified&&<span className="text-xs text-emerald-300 flex items-center gap-1"><LucideCheckCircle size={16}/>{tr("GPS verificado")}</span>}
        {row.checkedInAt&&!row.locationVerified&&<span className="text-xs text-amber-300">{tr(row.locationVerified===false?"Registro do administrador":"Chegada sem verificação GPS")}</span>}
        {isAdmin&&active&&<button type="button" aria-label={tr(row.checkedInAt?"Desfazer chegada":"Registrar chegada manual")+" "+profiles.get(row.playerId)?.name} disabled={busy} onClick={()=>updateAttendance(row.playerId,'confirmed',!row.checkedInAt)} className="rounded-lg border border-gray-700 text-gray-300 p-2">{row.checkedInAt?<LucideUndo2 size={20}/>:<LucideCheckCircle size={20}/>}</button>}
    </div>;
    return <section className="rdp-agenda text-white space-y-4">
        <ConfirmationModal isOpen={Boolean(cancelEventId)} title={tr("Desmarcar pelada?")} message={tr("Confirma o cancelamento desta pelada?")} onClose={()=>setCancelEventId(null)} onConfirm={()=>{const id=cancelEventId;setCancelEventId(null);if(id)void act(()=>api.cancelEvent({groupId,eventId:id}),'Pelada cancelada.');}} t={value=>value}/><header className="rdp-page-heading"><div><h2>{tr("Agenda")}</h2><p>{groupName||tr("Seu grupo")}</p></div>{isAdmin&&<button onClick={()=>openForm()} className={primary+' flex items-center gap-2'}><LucidePlus size={18}/>{" "+tr("Marcar pelada")}</button>}</header>
        {evaluation}
        {error&&<div role="alert" className="rounded-xl bg-rose-950 border border-rose-700 text-rose-200 p-3 text-sm">{tr(error)}</div>}
        {notice&&<div role="status" className="rounded-xl bg-emerald-950 text-emerald-200 p-3 text-sm">{tr(notice)}</div>}
        {form&&<form onSubmit={submit} className="p-4 rounded-2xl border border-gray-700 bg-gray-900 space-y-3"><h3 className="font-bold text-lg">{form.id?tr("Alterar pelada"):tr("Nova pelada")}</h3>
            <label className="block text-sm font-semibold">{tr("Data e horário")}<input type="datetime-local" required value={form.when} onChange={e=>setForm({...form,when:e.target.value})} className={input}/></label>
            <label className="block text-sm font-semibold">{tr("Nome do campo ou da pelada")}<input required maxLength={120} value={form.location} onChange={e=>setForm({...form,location:e.target.value})} placeholder={tr("Nome do campo ou da pelada")} className={input}/></label>
            <div className="space-y-2"><label className="block text-sm font-semibold">{tr("Buscar endereço no Google Maps")}<input value={placeQuery} onChange={e=>{setPlaceQuery(e.target.value);searchRevision.current++;setSearchBusy(false);setPlaceResults(null);}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();void searchPlaces();}}} maxLength={160} placeholder={tr("Nome do campo ou endereço")} className={input}/></label><button type="button" disabled={busy||searchBusy||placeQuery.trim().length<3} onClick={searchPlaces} className={secondary+' w-full flex items-center justify-center gap-2'}><LucideSearch size={17}/>{tr(searchBusy?'Buscando endereços…':'Buscar endereço')}</button>
                {placeResults!==null&&<div className="rounded-xl border border-gray-600 bg-gray-950 p-2 space-y-1">{placeResults.length?placeResults.map(place=><button key={place.id} type="button" className="w-full text-left rounded-lg p-3 hover:bg-gray-800 border border-gray-700" onClick={()=>{setForm(previous=>({...previous,location:previous.location||placeQuery.trim().slice(0,120),googlePlaceId:place.id,place}));setPlaceResults(null);}}><strong className="block">{place.name||place.address}</strong><span className="text-xs text-gray-300">{place.address}</span></button>):<p className="p-2 text-sm text-gray-400">{tr("Nenhum endereço encontrado.")}</p>}<GoogleAttribution/></div>}
                {form.googlePlaceId?<div className="rounded-xl border border-emerald-700 bg-emerald-950/40 p-3"><strong className="flex gap-2 items-center text-sm text-emerald-200"><LucideCheckCircle size={17}/>{tr("Local selecionado")}</strong>{form.place&&<><p className="text-sm mt-1">{form.place.name}</p><p className="text-xs text-gray-300">{form.place.address}</p><GoogleAttribution/></>}<p className="mt-2 text-xs text-emerald-200">{tr("Check-in por GPS • raio máximo de 30 m")}</p></div>:<p className="text-xs text-gray-400">{tr("Selecione o endereço exato do local de jogo para habilitar o check-in.")}</p>}
            </div>
            <label className="block text-sm font-semibold">{tr("Vagas")}<input type="number" min="2" max="200" required value={form.capacity} onChange={e=>setForm({...form,capacity:e.target.value})} className={input}/></label>
            <div className="flex gap-2"><button type="button" onClick={closeForm} className={secondary+' flex-1'}>{tr("Cancelar")}</button><button disabled={busy||!form.googlePlaceId} type="submit" className={primary+' flex-1'}>{tr("Salvar")}</button></div></form>}
        {loading?<p role="status" className="rdp-loading">{tr("Carregando agenda…")}</p>:!event?<div className="rdp-panel p-8 text-center"><LucideCalendar size={42} className="mx-auto mb-4 text-yellow-400"/><h3 className="font-bold text-lg">{tr("Nenhuma pelada marcada")}</h3><p className="text-gray-400 mt-2 text-sm">{tr("As próximas partidas do grupo aparecerão aqui.")}</p></div>:<div className="rdp-agenda-grid">
            <div className="space-y-3"><article className="rdp-event space-y-4">
                <div className="relative flex justify-between items-center gap-2"><span className="text-xs font-bold uppercase tracking-wide text-emerald-200">{active?tr("Próxima pelada"):event.status==='completed'?tr("Pelada concluída"):tr("Pelada cancelada")}</span><button aria-label={tr("Compartilhar convite")} className="p-2 rounded-full bg-white/10" onClick={share} disabled={busy}><LucideShare2 size={20}/></button></div>
                <h3 className="rdp-event-title capitalize">{formatDate(event.startsAt,uiLocale)}</h3><p className="relative flex items-center gap-2 text-emerald-100"><LucideMapPin size={19}/>{event.location}</p>
                {venue&&<div className="relative rounded-xl bg-black/20 border border-white/10 p-3"><p className="text-sm font-semibold">{venue.name}</p><p className="text-xs text-emerald-100">{venue.address}</p><GoogleAttribution/></div>}
                <div className="rdp-event-progress" role="progressbar" aria-label={tr("Vagas preenchidas")} aria-valuemin={0} aria-valuemax={event.capacity} aria-valuenow={attendance.confirmed.length}><div style={{width:(attendance.confirmed.length/event.capacity*100)+'%'}}/></div>
                <div className="rdp-event-score relative grid grid-cols-3 text-center"><div className="rdp-event-score-cell p-3"><p className="text-2xl font-black tabular-nums">{attendance.confirmed.length}<span className="text-sm text-gray-400">/{event.capacity}</span></p><p className="text-xs text-gray-300">{tr("Confirmados")}</p></div><div className="rdp-event-score-cell p-3"><p className="text-2xl font-black tabular-nums">{attendance.waiting.length}</p><p className="text-xs text-gray-300">{tr("Espera")}</p></div><div className="rdp-event-score-cell p-3"><p className="text-2xl font-black tabular-nums">{checkedIn}</p><p className="text-xs text-gray-300">{tr("Check-in")}</p></div></div>
                {active&&profiles.has(userId)&&<div className="relative flex gap-2"><button disabled={busy||Boolean(own?.checkedInAt)} aria-pressed={own?.status==='confirmed'} onClick={()=>updateAttendance(userId,'confirmed')} className={primary+' flex-1'}>{own?.status==='confirmed'?tr("Presença confirmada"):tr("Confirmar presença")}</button><button disabled={busy||Boolean(own?.checkedInAt)} aria-pressed={own?.status==='declined'} onClick={()=>updateAttendance(userId,'declined')} className={secondary+' flex-1'}>{tr("Não vou")}</button></div>}
                {active&&profiles.has(userId)&&<div className="relative space-y-1"><button type="button" disabled={busy||Boolean(own?.checkedInAt)||!selfCheckInOpen||!event.googlePlaceId} onClick={()=>act(()=>api.checkInAtVenue({groupId,eventId:event.id}),'Chegada registrada.')} className={primary+' w-full flex items-center justify-center gap-2'}><LucideMapPin size={21}/>{own?.checkedInAt?`${tr("Chegada registrada")} · ${arrivalIds.indexOf(userId)+1}º`:tr("Cheguei!")}</button>{!event.googlePlaceId?<p className="text-xs text-emerald-100">{tr("Aguardando o endereço verificado pelo administrador.")}</p>:!selfCheckInOpen&&!own?.checkedInAt?<p className="text-xs text-emerald-100">{tr("O check-in abre uma hora antes da pelada.")}</p>:!own?.checkedInAt&&<p className="text-xs text-emerald-100">{tr("Ative a localização precisa. O check-in só é possível dentro de 30 m do local de jogo.")}</p>}</div>}
                {isAdmin&&active&&<div className="relative flex gap-2"><button className={secondary+' flex-1 flex justify-center items-center gap-2'} onClick={()=>openForm(event)}><LucideEdit size={16}/>{" "+tr("Alterar")}</button><button disabled={busy} className={secondary+' flex-1 text-rose-300'} onClick={()=>setCancelEventId(event.id)}>{tr("Desmarcar")}</button></div>}
                {isAdmin&&event.status==='completed'&&event.sessionId&&onManageSession&&<button type="button" className={primary+' w-full'} disabled={busy} onClick={()=>act(()=>onManageSession(event.sessionId))}>{tr("Administrar pelada encerrada")}</button>}
            </article>
            {isAdmin&&active&&<div className="space-y-2"><button disabled={busy} onClick={()=>prepare('auto')} className={primary+' w-full'}>{hasResumableSession(groupId)?tr("Retomar pelada em andamento"):tr("Preparar escalação e sortear times")}</button>{!hasResumableSession(groupId)&&<button disabled={busy||checkedIn<2} onClick={()=>prepare('arrival')} className={secondary+' w-full'}>{tr("Preparar por ordem de chegada")}</button>}<p className="text-xs text-gray-400 text-center">{tr("Cada jogador registra sua chegada com GPS. O administrador pode registrar exceções manualmente.")}</p></div>}
            </div>
            <section className="rdp-panel"><h3 className="rdp-attendance-heading"><LucideUsers size={18} className="text-yellow-400"/> {active?tr("Lista de presença"):tr("Lista original da agenda")}</h3>
                {priority.priorityPolicy==='monthly'&&<p className="p-3 text-xs text-gray-300">{tr("Vagas priorizam mensalistas; a ordem de confirmação vale dentro de cada categoria.")}</p>}
                {checkedIn>0&&<><h4 className="px-4 py-3 bg-gray-950 font-semibold text-emerald-300">{tr("Ordem de chegada")}</h4>{arrivalIds.map(id=>renderRow([...attendance.confirmed,...attendance.waiting].find(row=>row.playerId===id)))}</>}
                {attendance.confirmed.some(row=>!row.checkedInAt)&&<><h4 className="px-4 py-3 bg-gray-950 font-semibold text-gray-300">{tr("Confirmados — aguardando chegada")}</h4>{attendance.confirmed.filter(row=>!row.checkedInAt).map(row=>renderRow(row))}</>}
                {!attendance.confirmed.length&&!checkedIn&&<p className="p-4 text-sm text-gray-400">{tr("Nenhum jogador confirmou ainda.")}</p>}
                {attendance.waiting.some(row=>!row.checkedInAt)&&<><h4 className="px-4 py-3 bg-gray-950 font-semibold text-amber-300 flex items-center gap-2"><LucideClock size={17}/>{" "+tr("Lista de espera")}</h4>{attendance.waiting.filter(row=>!row.checkedInAt).map(row=>renderRow(row,true))}</>}
                <div className="grid grid-cols-2 border-t border-gray-700 text-sm"><div className="px-4 py-3"><span className="block text-gray-400 text-xs">{tr("Não vão")}</span><strong className="tabular-nums">{attendance.declined.length}</strong></div><div className="px-4 py-3 border-l border-gray-700"><span className="block text-gray-400 text-xs">{tr("Sem resposta")}</span><strong className="tabular-nums">{pending.length}</strong></div></div>
                {isAdmin&&pending.length>0&&<details className="px-4 py-3 border-t border-gray-700"><summary className="cursor-pointer font-semibold text-sm">{tr("Ver quem ainda não respondeu")}</summary><ul className="mt-2 space-y-2 text-sm text-gray-300">{pending.map(player=><li key={player.id} className="flex items-center gap-2"><Avatar player={player}/>{player.name}</li>)}</ul></details>}
                {isAdmin&&active&&<div className="p-3 border-t border-gray-700 space-y-2"><select aria-label={tr("Adicionar jogador")} className={input} value={addPlayerId} onChange={e=>setAddPlayerId(e.target.value)}><option value="">{tr("Adicionar jogador do elenco")}</option>{players.filter(player=>!rows.some(row=>row.playerId===player.id&&row.status==='confirmed')).map(player=><option key={player.id} value={player.id}>{player.name}</option>)}</select><div className="flex gap-2"><button disabled={busy||!addPlayerId} onClick={()=>{void updateAttendance(addPlayerId,'confirmed');setAddPlayerId('');}} className={secondary+' flex-1 flex items-center justify-center gap-2'}><LucidePlus size={18}/>{tr("Confirmar presença")}</button><button disabled={busy||!addPlayerId} onClick={()=>{void updateAttendance(addPlayerId,'confirmed',true);setAddPlayerId('');}} className={secondary+' flex-1 flex items-center justify-center gap-2'}><LucideCheckCircle size={18}/>{tr("Registrar chegada manual")}</button></div></div>}
            </section>
        </div>}
        {events.length>0&&<div className="rounded-xl border border-gray-700 bg-gray-900 p-3"><label className="text-xs text-gray-400">{tr("Outras peladas")}<select aria-label={tr("Outras peladas")} value={event?.id||''} onChange={e=>setSelected(e.target.value)} className={input+' mt-1'}><option value="">{tr("Próxima pelada")}</option>{events.map(e=><option value={e.id} key={e.id}>{formatDate(e.startsAt,uiLocale)} · {e.status==='cancelled'?tr("Cancelada"):e.status==='completed'?tr("Concluída"):e.location}</option>)}</select></label></div>}
    </section>;
}
