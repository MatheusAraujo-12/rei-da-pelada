import {useTranslation as useUiTranslation} from '../../utils/useTranslation';
import React, { lazy, useMemo, useState } from 'react';
import { LucideUserPlus, LucideSearch } from 'lucide-react';
const PlayerCard = lazy(() => import('./PlayerCard'));

const PlayersView = ({ players, isAdminOfActiveGroup, onAddPlayer, onEditPlayer, onDeletePlayer, onOpenPeerReview, t }) => {
    const {t:tr,language:uiLocale}=useUiTranslation();

    const [query, setQuery] = useState('');
    const [position, setPosition] = useState('');
    const positions = useMemo(() => [...new Set(players.map(p => p.position).filter(Boolean))].sort(), [players]);
    const normalize = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const visible = players.filter(p => (!position || p.position === position) && normalize(p.name).includes(normalize(query.trim())));
    return <section className="rdp-roster">
        <header className="rdp-page-heading"><div><h2>{tr("Elenco")}</h2><p>{players.length}{" "+tr("jogadores no grupo")}</p></div>
        {isAdminOfActiveGroup && <button onClick={onAddPlayer} className="rdp-primary"><LucideUserPlus size={19}/>{" "+tr("Adicionar")}</button>}</header>
        <div className="rdp-roster-filters"><label className="rdp-search"><LucideSearch size={19}/><input aria-label={tr("Buscar jogador")} placeholder={tr("Buscar jogador")} value={query} onChange={e => setQuery(e.target.value)}/></label>
        <select aria-label={tr("Filtrar posição")} value={position} onChange={e => setPosition(e.target.value)}><option value="">{tr("Todas as posições")}</option>{positions.map(p => <option key={p} value={p}>{tr(p)}</option>)}</select></div>
        <div className="rdp-player-grid">
        {visible.map((player) => (
            <PlayerCard
                key={player.id}
                player={player}
                onEdit={onEditPlayer}
                onDelete={onDeletePlayer}
                onOpenPeerReview={onOpenPeerReview}
                isAdmin={isAdminOfActiveGroup}
                t={t}
            />
        ))}
        </div>
        {!visible.length && <div className="rdp-empty">{tr("Nenhum jogador encontrado.")}</div>}
    </section>;
};

export default PlayersView;
