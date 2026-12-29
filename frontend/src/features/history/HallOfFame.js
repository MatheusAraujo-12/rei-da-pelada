import {useTranslation as useUiTranslation} from '../../utils/useTranslation';
import React, { useMemo, useState } from 'react';
import { LucideTrophy, LucideCalendarDays, LucideSlidersHorizontal, LucideX } from 'lucide-react';
import AwardFormation from './AwardFormation';
import { aggregateRankings, aggregatePeladaAwards, filterMatchesByPeriod, rankByMetric, RANKING_METRICS } from './hallOfFameStats';

const PERIODS = [{key: 'week', label: 'Semana'}, {key: 'month', label: 'Mês'}, {key: 'quarter', label: 'Trimestre'}, {key: 'semester', label: 'Semestre'}, {key: 'year', label: 'Ano'}, {key: 'all', label: 'Geral'}];
const formatSession = (entry,locale) => new Date(entry.timestamp).toLocaleString(locale,{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})+(entry.title?' · '+entry.title:'');
const initials = name => (name || '?').trim().split(/\s+/).slice(0,2).map(word => word[0]).join('').toUpperCase();

function Avatar({player, large = false}) {
    return <div className={`${large ? 'h-14 w-14 sm:h-16 sm:w-16' : 'h-10 w-10'} shrink-0 overflow-hidden rounded-xl border border-yellow-400/30 bg-gray-800 flex items-center justify-center font-bold text-yellow-300`}>
        {player.photoURL ? <img src={player.photoURL} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" onError={e => {e.currentTarget.style.display = 'none';}} /> : initials(player.name)}
    </div>;
}

function Leaderboard({ranking, metric, query, t}) {
    const {t:tr,language:uiLocale}=useUiTranslation();

    const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const visible = ranking.filter(player => normalize(player.name).includes(normalize(query.trim())));
    const leaders = ranking.filter(player => player.rank <= 3);
    const leadingValue = ranking[0]?.value || 1;
    return <>
        {leaders.length > 0 && !query.trim() && <div className="rdp-leaders mb-4">
            {leaders.map(player => <div key={player.id} className={`rdp-leader ${player.rank === 1 ? 'is-first' : ''}`}>
                <Avatar player={player} large/><div className="min-w-0 flex-1"><div className="flex gap-2 items-center text-xs text-yellow-300 font-bold">{player.rank}º {player.rank === 1 && <LucideTrophy className="h-4 w-4"/>}</div><div className="font-bold break-words text-white">{player.name}</div><div className="text-2xl font-black tabular-nums text-white">{player.value}<span className="ml-1 text-xs text-gray-400 font-normal">{t(metric.unit)}</span></div></div>
            </div>)}
        </div>}
        <div className="rdp-panel">
            <div className="flex justify-between px-4 py-3 text-xs text-gray-400 font-bold uppercase tracking-wide"><span>{tr("Posição / jogador")}</span><span>{t(metric.label)}</span></div>
            {visible.length ? <ol className="divide-y divide-gray-700/70">{visible.map(player => <li key={player.id} className="px-3 sm:px-4 py-3 flex gap-3 items-center">
                <span className={`text-sm shrink-0 font-bold w-7 ${player.rank <= 3 ? 'text-yellow-300' : 'text-gray-400'}`}>{player.rank}º</span><Avatar player={player}/>
                <div className="flex-1 min-w-0"><div className="text-sm font-bold text-white break-words">{player.name}</div><div className="mt-2 h-1 rounded-full bg-gray-700"><div className="h-full rounded-full bg-yellow-400" style={{width:`${player.value / leadingValue * 100}%`}}/></div></div>
                <span className="font-black tabular-nums text-white text-lg ml-2">{player.value}</span>
            </li>)}</ol> : <p className="p-6 text-center text-gray-400 text-sm">{t(query.trim() ? 'Nenhum jogador encontrado.' : 'Ainda não há registros neste ranking.')}</p>}
        </div>
    </>;
}

export default function HallOfFame({players = [], matches = [], sessions, groupName, t = value => value}) {
    const {t:tr,language:uiLocale}=useUiTranslation();

    const [filters,setFilters]=useState({period:'week',metricKey:'goals',selectedSession:'',query:''});
    const [draft,setDraft]=useState(null);
    const {period,metricKey,selectedSession,query}=filters;
    const filteredMatches=useMemo(()=>filterMatchesByPeriod(matches,period),[matches,period]);
    const {totals}=useMemo(()=>aggregateRankings(players,filteredMatches),[players,filteredMatches]);
    const peladas=useMemo(()=>aggregatePeladaAwards(players,matches,sessions??matches.map((match,index)=>({id:match.id||`legacy-${index}`,matches:[match],date:match.date}))),[players,matches,sessions]);
    const day=peladas.find(entry=>entry.id===selectedSession)||peladas[0];
    const metric=RANKING_METRICS.find(item=>item.key===metricKey);
    const ranking=useMemo(()=>rankByMetric(totals,metricKey),[totals,metricKey]);
    const periodLabel=PERIODS.find(item=>item.key===period)?.label;
    return <div className="space-y-6 max-w-5xl mx-auto pb-4">
        <header className="rdp-rank-heading">
            <div className="bg-yellow-400/15 text-yellow-300 rounded-full p-3"><LucideTrophy size={26}/></div>
            <div className="flex-1 min-w-0"><h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">{t('Hall da Fama')}</h2><p className="text-sm text-gray-300">{filteredMatches.length} {t('partidas')} • {t(periodLabel)}</p></div>
            <button type="button" className="rdp-rank-filter-button" aria-label={tr("Filtros")} aria-expanded={Boolean(draft)} aria-controls="rdp-ranking-filters" onClick={()=>setDraft(old=>old?null:{...filters})}><LucideSlidersHorizontal size={19}/><span>{tr("Filtros")}</span></button>
        </header>
        {draft&&<form id="rdp-ranking-filters" className="rdp-panel rdp-ranking-filters" onSubmit={e=>{e.preventDefault();setFilters(draft);setDraft(null);}}>
            <div className="flex items-center justify-between"><h3 className="text-lg font-black">{tr("Filtros do ranking")}</h3><button type="button" onClick={()=>setDraft(null)} aria-label={tr("Fechar filtros")} className="p-2 rounded-full bg-white/10"><LucideX size={20}/></button></div>
            <div className="rdp-ranking-filter-grid">
                <label>{tr("Período")}<select value={draft.period} onChange={e=>setDraft({...draft,period:e.target.value})}>{PERIODS.map(item=><option key={item.key} value={item.key}>{t(item.label)}</option>)}</select></label>
                <label>{tr("Estatística")}<select value={draft.metricKey} onChange={e=>setDraft({...draft,metricKey:e.target.value})}>{RANKING_METRICS.map(item=><option key={item.key} value={item.key}>{t(item.label)}</option>)}</select></label>
                <label>{tr("Pelada dos destaques")}<select value={draft.selectedSession} onChange={e=>setDraft({...draft,selectedSession:e.target.value})}><option value="">{tr("Mais recente")}</option>{peladas.map(entry=><option key={entry.id} value={entry.id}>{formatSession(entry,uiLocale)}</option>)}</select></label>
                <label>{tr("Buscar jogador")}<input value={draft.query} onChange={e=>setDraft({...draft,query:e.target.value})} placeholder={tr("Nome no ranking")}/></label>
            </div>
            <div className="flex flex-wrap gap-2 justify-end"><button type="button" className="rdp-secondary" onClick={()=>setDraft({period:'week',metricKey:'goals',selectedSession:'',query:''})}>{tr("Limpar")}</button><button type="submit" className="rdp-primary">{tr("Aplicar filtros")}</button></div>
        </form>}
        <section aria-label={tr("Destaques da pelada")}>
            <div className="flex flex-wrap gap-2 items-center justify-between mb-3"><div><h3 className="text-xl font-black text-white">{t('Destaques da pelada')}</h3>{day&&<p className="text-sm text-gray-400 flex items-center gap-1.5 mt-1"><LucideCalendarDays size={15}/>{formatSession(day,uiLocale)} · {day.matchCount} {tr(day.matchCount===1?'partida concluída':'partidas concluídas')}</p>}</div></div>
            {day ? <AwardFormation key={day.id} day={day} date={formatSession(day,uiLocale)} groupName={groupName}/> : <div className="rdp-panel p-5 text-gray-400 text-sm">{tr('Nenhuma pelada concluída para exibir os destaques.')}</div>}
        </section>
        <section aria-label={tr("Ranking por estatística")}>
            <div className="flex flex-wrap gap-2 items-center justify-between mb-3"><h3 className="text-xl font-black text-white">{t('Ranking do período')}</h3><span className="text-sm text-yellow-300 font-semibold">{t(metric.label)} · {t(periodLabel)}{query.trim()?' · '+query.trim():''}</span></div>
            <Leaderboard ranking={ranking} metric={metric} query={query} t={t}/>
        </section>
    </div>;
}
