import {useTranslation as useUiTranslation} from '../../utils/useTranslation';
import React, {useEffect, useMemo, useState} from 'react';
import {LucideMinus, LucidePlus, LucideSearch, LucideX, LucideRotateCcw} from 'lucide-react';
import {changeMatchStat, count, EDITABLE_STATS, getEditableMatchPlayers, initialMatchStats, possibleScoreFromStats} from './editMatchStatsModel';

function Stepper({label, value, onChange, disabled = false}) {
    return <div className="flex items-center gap-2 w-full justify-between">
        <button type="button" aria-label={`Diminuir ${label}`} disabled={disabled || value === 0} onClick={() => onChange(-1)} className="p-2 bg-gray-700 rounded-lg text-white disabled:opacity-40"><LucideMinus size={17}/></button>
        <span className="font-black text-white tabular-nums text-lg min-w-[1.4rem] text-center" aria-label={label}>{value}</span>
        <button type="button" aria-label={`Aumentar ${label}`} disabled={disabled} onClick={() => onChange(1)} className="p-2 bg-yellow-400 text-black rounded-lg disabled:opacity-40"><LucidePlus size={17}/></button>
    </div>;
}

export default function EditMatchModal({isOpen, onClose, match, players = [], onSave, t = value => value}) {
    const {t:tr,language:uiLocale}=useUiTranslation();

    const [localStats, setLocalStats] = useState({});
    const [localScore, setLocalScore] = useState({teamA: 0, teamB: 0});
    const [selectedId, setSelectedId] = useState('');
    const [teamFilter, setTeamFilter] = useState('all');
    const [search, setSearch] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const roster = useMemo(() => getEditableMatchPlayers(match || {}, players), [match, players]);
    useEffect(() => {
        if (!isOpen || !match) return;
        setLocalStats(initialMatchStats(match));
        setLocalScore({teamA: count(match.score?.teamA), teamB: count(match.score?.teamB)});
        setSelectedId(''); setTeamFilter('all'); setSearch(''); setError(''); setSaving(false);
    }, [isOpen, match]);
    if (!isOpen || !match) return null;

    const normalized = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const visible = roster.filter(player => (teamFilter === 'all' || player.teams.includes(teamFilter)) && normalized(player.name).includes(normalized(search.trim())));
    const active = visible.find(p => p.id === selectedId) || visible[0];
    const suggestedScore = possibleScoreFromStats(roster, localStats);
    const scoreMismatch = suggestedScore && (suggestedScore.teamA !== localScore.teamA || suggestedScore.teamB !== localScore.teamB);
    const save = async () => {
        if (saving) return;
        setSaving(true); setError('');
        try { await onSave({matchId: match.id, playerStats: localStats, score: localScore}); }
        catch { setError(t('Não foi possível salvar. Confira a conexão e tente novamente.')); }
        finally { setSaving(false); }
    };
    return <div className="rdp-dialog-overlay rdp-dialog-sheet fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2 sm:p-4" role="dialog" aria-modal="true" aria-label={tr("Editar estatísticas da partida")}>
            <div className="rdp-dialog rdp-dialog-legacy flex max-h-[94dvh] w-full max-w-2xl flex-col rounded-2xl border border-yellow-400/30 bg-gray-900 text-white overflow-hidden shadow-2xl">
            <header className="flex items-center justify-between px-4 py-3 border-b border-gray-700"><div><h2 className="text-lg sm:text-xl font-black text-yellow-300">{t('Editar partida')}</h2><p className="text-xs text-gray-400">{roster.length} {t('participantes')}</p></div><button disabled={saving} aria-label={tr("Fechar edição")} onClick={onClose} className="rounded-full p-2 text-gray-300 hover:bg-gray-700"><LucideX size={22}/></button></header>
            <div className="overflow-y-auto min-h-0 p-3 sm:p-5 space-y-4">
                <section className="rounded-xl bg-black/40 border border-gray-700 p-3">
                    <h3 className="text-sm font-bold text-gray-300 mb-3">{t('Placar final')}</h3>
                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                        {['teamA','teamB'].map((key,i) => <React.Fragment key={key}>{i === 1 && <span className="text-gray-500 pt-4 font-black">×</span>}<div className="min-w-0"><p className="text-center text-xs text-gray-400 mb-2">{i === 0 ? tr("Time A") : tr("Time B")}</p><Stepper label={`placar Time ${i === 0 ? 'A' : 'B'}`} value={localScore[key]} disabled={saving} onChange={delta => setLocalScore(prev => ({...prev, [key]:count(prev[key]+delta)}))}/></div></React.Fragment>)}
                    </div>
                    {scoreMismatch && <div className="mt-3 rounded-lg border border-yellow-400/30 bg-yellow-400/10 p-2.5 text-xs text-yellow-200 flex flex-wrap gap-2 items-center justify-between"><span>{t('Gols anotados:')} {suggestedScore.teamA} × {suggestedScore.teamB}</span><button disabled={saving} onClick={() => setLocalScore(suggestedScore)} className="font-bold underline">{t('Usar este placar')}</button></div>}
                    {!suggestedScore && <p className="mt-3 text-xs text-gray-400">{t('Há gols com equipe ambígua; mantenha o placar manual.')}</p>}
                </section>
                <section>
                    <h3 className="font-bold mb-2">{t('Jogadores')}</h3>
                    <div className="grid grid-cols-3 gap-1.5 mb-2">{[['all','Todos'],['teamA','Time A'],['teamB','Time B']].map(([key,label]) => <button key={key} aria-pressed={teamFilter===key} onClick={()=>setTeamFilter(key)} className={`rounded-lg text-xs font-bold py-2 border ${teamFilter===key?'bg-yellow-400 text-black border-yellow-400':'bg-gray-800 text-gray-300 border-gray-700'}`}>{t(label)}</button>)}</div>
                    <label className="flex items-center gap-2 rounded-lg bg-gray-800 border border-gray-600 px-3 py-2"><LucideSearch size={17} className="text-gray-400"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder={t('Buscar jogador')} aria-label={tr("Buscar jogador para editar")} className="bg-transparent flex-1 min-w-0 outline-none text-sm"/></label>
                    <div className="flex gap-2 mt-3 overflow-x-auto pb-2" aria-label={tr("Selecionar jogador")}>{visible.map(player => <button key={player.id} aria-pressed={active?.id===player.id} onClick={()=>setSelectedId(player.id)} className={`shrink-0 rounded-lg px-3 py-2 text-sm border ${active?.id===player.id?'border-yellow-400 bg-yellow-400/10 text-yellow-300':'border-gray-700 bg-gray-800 text-white'}`}>{player.name}</button>)}</div>
                    {!visible.length && <p className="text-sm text-gray-400 mt-3">{t('Nenhum jogador encontrado.')}</p>}
                </section>
                {active && <section className="rounded-xl border border-gray-700 bg-gray-800/50 p-3 sm:p-4"><h3 className="font-black text-white text-lg mb-3 break-words">{active.name}</h3><div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">{EDITABLE_STATS.map(([key,label]) => <div key={key} className="rounded-lg bg-gray-900 p-2.5 min-w-0"><p className="text-xs text-gray-300 font-semibold min-h-[2rem]">{t(label)}</p><Stepper label={`${label} de ${active.name}`} value={count(localStats[active.id]?.[key])} disabled={saving} onChange={delta=>setLocalStats(prev=>changeMatchStat(prev,active.id,key,delta))}/></div>)}</div></section>}
                {error && <p role="alert" className="text-sm text-red-300 bg-red-950/50 rounded-lg p-3">{tr(error)}</p>}
            </div>
            <footer className="px-3 py-3 sm:px-5 border-t border-gray-700 flex gap-2 items-center"><button disabled={saving} onClick={()=>{setLocalStats(initialMatchStats(match));setLocalScore({teamA:count(match.score?.teamA),teamB:count(match.score?.teamB)});}} className="rounded-lg p-3 border border-gray-700 text-gray-300" aria-label={tr("Restaurar edição original")}><LucideRotateCcw size={18}/></button><button disabled={saving} onClick={onClose} className="rounded-lg px-3 py-3 text-sm font-bold bg-gray-700 flex-1">{t('Cancelar')}</button><button disabled={saving} onClick={save} className="rounded-lg px-3 py-3 text-sm font-bold bg-yellow-400 text-black flex-[2] disabled:opacity-60">{saving ? t('Salvando…') : t('Salvar alterações')}</button></footer>
        </div>
    </div>;
}
