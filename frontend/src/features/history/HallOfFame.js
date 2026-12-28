import React, { useMemo, useState } from 'react';
import { LucideTrophy, LucideCalendarDays, LucideTarget, LucideHandshake, LucideShieldCheck, LucideHand, LucideZap, LucideFlag, LucideCircleAlert, LucideSearch } from 'lucide-react';
import { aggregateRankings, filterMatchesByPeriod, rankByMetric, RANKING_METRICS } from './hallOfFameStats';

const PERIODS = [{key: 'week', label: 'Semana'}, {key: 'month', label: 'Mês'}, {key: 'quarter', label: 'Trimestre'}, {key: 'semester', label: 'Semestre'}, {key: 'year', label: 'Ano'}, {key: 'all', label: 'Geral'}];
const metricIcons = { goals: LucideTarget, assists: LucideHandshake, tackles: LucideShieldCheck, saves: LucideHand, dribbles: LucideZap, failures: LucideCircleAlert, ownGoals: LucideFlag, yellowCards: LucideFlag, redCards: LucideFlag };
const formatDay = value => value ? new Date(`${value}T12:00:00`).toLocaleDateString('pt-BR', {day:'2-digit', month:'short', year:'numeric'}) : '';
const initials = name => (name || '?').trim().split(/\s+/).slice(0,2).map(word => word[0]).join('').toUpperCase();

function Avatar({player, large = false}) {
    return <div className={`${large ? 'h-14 w-14 sm:h-16 sm:w-16' : 'h-10 w-10'} shrink-0 overflow-hidden rounded-full border border-yellow-400/30 bg-gray-800 flex items-center justify-center font-bold text-yellow-300`}>
        {player.photoURL ? <img src={player.photoURL} alt="" className="h-full w-full object-cover" loading="lazy" onError={e => {e.currentTarget.style.display = 'none';}} /> : initials(player.name)}
    </div>;
}

function DailyAwards({day, t}) {
    if (!day) return null;
    const awards = RANKING_METRICS.filter(metric => metric.award).map(metric => ({metric, winners: rankByMetric(day.players, metric.key).filter(p => p.rank === 1)}));
    return <div className="grid grid-cols-1 min-[370px]:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
        {awards.map(({metric, winners}) => {
            const Icon = metricIcons[metric.key];
            return <div key={metric.key} className="rounded-xl border border-gray-700/70 bg-gray-900/70 p-3 sm:p-4 min-w-0">
                <div className="flex items-center gap-2 text-yellow-300 text-xs sm:text-sm font-semibold mb-3"><Icon className="h-4 w-4 shrink-0" />{t(metric.award)}</div>
                {winners.length > 0 ? <div className="space-y-2">{winners.map(player => <div key={player.id} className="flex items-center gap-2 min-w-0"><Avatar player={player}/><div className="min-w-0 flex-1"><p className="font-bold text-white text-sm break-words">{player.name}</p><p className="text-gray-400 text-xs">{player.value} {t(metric.label.toLowerCase())}</p></div></div>)}</div> : <p className="text-gray-400 text-sm">{t('Sem registros')}</p>}
            </div>;
        })}
    </div>;
}

function Leaderboard({ranking, metric, query, t}) {
    const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const visible = ranking.filter(player => normalize(player.name).includes(normalize(query.trim())));
    const leaders = ranking.filter(player => player.rank <= 3);
    const leadingValue = ranking[0]?.value || 1;
    return <>
        {leaders.length > 0 && !query.trim() && <div className="grid grid-cols-1 min-[480px]:grid-cols-3 gap-2 mb-4">
            {leaders.map(player => <div key={player.id} className={`flex min-w-0 gap-3 items-center rounded-2xl border p-3 ${player.rank === 1 ? 'border-yellow-400/50 bg-yellow-400/10' : 'border-gray-700 bg-gray-900/70'}`}>
                <Avatar player={player} large/><div className="min-w-0 flex-1"><div className="flex gap-2 items-center text-xs text-yellow-300 font-bold">{player.rank}º {player.rank === 1 && <LucideTrophy className="h-4 w-4"/>}</div><div className="font-bold break-words text-white">{player.name}</div><div className="text-2xl font-black tabular-nums text-white">{player.value}<span className="ml-1 text-xs text-gray-400 font-normal">{t(metric.unit)}</span></div></div>
            </div>)}
        </div>}
        <div className="rounded-2xl border border-gray-700/80 overflow-hidden bg-gray-900/50">
            <div className="flex justify-between px-4 py-3 text-xs text-gray-400 font-bold uppercase tracking-wide"><span>Posição / jogador</span><span>{t(metric.label)}</span></div>
            {visible.length ? <ol className="divide-y divide-gray-700/70">{visible.map(player => <li key={player.id} className="px-3 sm:px-4 py-3 flex gap-3 items-center">
                <span className={`text-sm shrink-0 font-bold w-7 ${player.rank <= 3 ? 'text-yellow-300' : 'text-gray-400'}`}>{player.rank}º</span><Avatar player={player}/>
                <div className="flex-1 min-w-0"><div className="text-sm font-bold text-white break-words">{player.name}</div><div className="mt-2 h-1 rounded-full bg-gray-700"><div className="h-full rounded-full bg-yellow-400" style={{width:`${player.value / leadingValue * 100}%`}}/></div></div>
                <span className="font-black tabular-nums text-white text-lg ml-2">{player.value}</span>
            </li>)}</ol> : <p className="p-6 text-center text-gray-400 text-sm">{t(query.trim() ? 'Nenhum jogador encontrado.' : 'Ainda não há registros neste ranking.')}</p>}
        </div>
    </>;
}

export default function HallOfFame({players = [], matches = [], t = value => value}) {
    const [period, setPeriod] = useState('week');
    const [metricKey, setMetricKey] = useState('goals');
    const [selectedDay, setSelectedDay] = useState('');
    const [query, setQuery] = useState('');
    const filteredMatches = useMemo(() => filterMatchesByPeriod(matches, period), [matches, period]);
    const {totals, days} = useMemo(() => aggregateRankings(players, filteredMatches), [players, filteredMatches]);
    const day = days.find(entry => entry.date === selectedDay) || days[0];
    const metric = RANKING_METRICS.find(item => item.key === metricKey);
    const ranking = useMemo(() => rankByMetric(totals, metricKey), [totals, metricKey]);
    return <div className="space-y-6 max-w-5xl mx-auto pb-4">
        <header className="rounded-2xl bg-gradient-to-br from-gray-900 via-gray-900 to-yellow-950 border border-yellow-400/25 p-4 sm:p-6 flex gap-3 items-center">
            <div className="bg-yellow-400/15 text-yellow-300 rounded-xl p-3"><LucideTrophy size={26}/></div><div><h2 className="text-xl sm:text-2xl font-black text-white">{t('Hall da Fama')}</h2><p className="text-sm text-gray-300">{filteredMatches.length} {t('partidas no período')}</p></div>
        </header>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5" aria-label="Período do ranking">{PERIODS.map(item => <button key={item.key} aria-pressed={item.key === period} onClick={() => {setPeriod(item.key); setSelectedDay('');}} className={`rounded-lg px-2 py-2.5 font-bold text-xs sm:text-sm border ${period === item.key ? 'bg-yellow-400 text-black border-yellow-400' : 'bg-gray-900 text-gray-300 border-gray-700'}`}>{t(item.label)}</button>)}</div>
        <section aria-label="Destaques por dia">
            <div className="flex flex-wrap gap-3 items-center justify-between mb-3"><h3 className="text-xl font-black text-white">{t('Destaques da pelada')}</h3>{day && <label className="flex gap-2 items-center text-sm text-yellow-300"><LucideCalendarDays size={17}/><select aria-label="Dia dos destaques" className="max-w-full bg-gray-800 border border-gray-700 rounded-lg px-2 py-2 text-white" value={day.date} onChange={e => setSelectedDay(e.target.value)}>{days.map(entry => <option key={entry.date} value={entry.date}>{formatDay(entry.date)}</option>)}</select></label>}</div>
            {day ? <DailyAwards day={day} t={t}/> : <div className="rounded-xl border border-gray-700 p-5 text-gray-400 text-sm">{t('Nenhuma partida registrada no período.')}</div>}
        </section>
        <section aria-label="Ranking por estatística">
            <h3 className="text-xl font-black text-white mb-3">{t('Ranking do período')}</h3>
            <div className="flex flex-wrap gap-2 mb-4">{RANKING_METRICS.map(item => {const Icon = metricIcons[item.key]; return <button key={item.key} aria-pressed={item.key === metricKey} onClick={() => setMetricKey(item.key)} className={`flex gap-1.5 items-center rounded-full px-3 py-2 text-xs sm:text-sm font-semibold border ${item.key === metricKey ? 'border-yellow-300 bg-yellow-400/15 text-yellow-200' : 'border-gray-700 text-gray-300 bg-gray-900'}`}><Icon size={15}/>{t(item.label)}</button>;})}</div>
            <label className="flex items-center gap-2 mb-4 px-3 py-2.5 rounded-xl border border-gray-700 bg-gray-900 text-gray-400"><LucideSearch size={18}/><input aria-label="Buscar jogador no ranking" value={query} onChange={e => setQuery(e.target.value)} placeholder={t('Buscar jogador')} className="bg-transparent text-white flex-1 min-w-0 outline-none"/></label>
            <Leaderboard ranking={ranking} metric={metric} query={query} t={t}/>
        </section>
    </div>;
}
