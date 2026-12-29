import React from 'react';
import { LucideX, LucideUsers, LucideChevronRight, LucideHandshake } from 'lucide-react';
import { MatchPlayerAvatar } from './PlayerActionModal';

const AssistSelectorModal = ({ isOpen, onClose, teammates = [], onSelectAssister, t }) => {
    if (!isOpen) return null;
    return <div className="rdp-dialog-overlay rdp-dialog-sheet fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Selecionar assistência">
        <div className="rdp-dialog rdp-action-dialog">
            <header className="rdp-action-header"><span className="rdp-dialog-emblem"><LucideHandshake size={26}/></span><div className="rdp-action-header-text"><small>Registrar gol</small><h2>{t('Quem deu a assistência?')}</h2></div><button type="button" onClick={onClose} aria-label="Fechar assistência" className="rdp-dialog-close"><LucideX size={22}/></button></header>
            <div className="rdp-action-body rdp-selection-list">
                {teammates.map(player=><button type="button" key={player.id} onClick={()=>onSelectAssister(player.id)} className="rdp-selection-row"><MatchPlayerAvatar player={player}/><span><strong>{player.name}</strong><small>{player.position || 'Jogador'}</small></span><LucideChevronRight size={18}/></button>)}
                <button type="button" onClick={()=>onSelectAssister(null)} className="rdp-selection-row rdp-selection-skip"><span className="rdp-dialog-emblem"><LucideUsers size={23}/></span><span><strong>{t('Sem Assistência / Golo Individual')}</strong></span><LucideChevronRight size={18}/></button>
            </div>
        </div>
    </div>;
};
export default AssistSelectorModal;
