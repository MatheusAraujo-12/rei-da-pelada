import React from 'react';
import { LucideX, LucideArrowLeftRight, LucideChevronRight } from 'lucide-react';
import { MatchPlayerAvatar } from './PlayerActionModal';

const SubstitutionModal = ({ isOpen, onClose, playerOut, availableSubs = [], onConfirm, t }) => {
    if (!isOpen) return null;
    return <div className="rdp-dialog-overlay rdp-dialog-sheet fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Substituir jogador">
        <div className="rdp-dialog rdp-action-dialog">
            <header className="rdp-action-header"><span className="rdp-dialog-emblem"><LucideArrowLeftRight size={25}/></span><div className="rdp-action-header-text"><small>Substituição</small><h2>{t('Substituir')} {playerOut?.name}</h2></div><button type="button" onClick={onClose} aria-label="Fechar substituição" className="rdp-dialog-close"><LucideX size={22}/></button></header>
            <div className="rdp-action-body rdp-selection-list"><h3>{t('Escolha quem vai entrar:')}</h3>
                {availableSubs.length ? availableSubs.map(playerIn=><button type="button" key={playerIn.id} onClick={()=>onConfirm(playerOut,playerIn)} className="rdp-selection-row"><MatchPlayerAvatar player={playerIn}/><span><strong>{playerIn.name}</strong><small>{playerIn.position || 'Jogador'}</small></span><LucideChevronRight size={18}/></button>) : <p className="rdp-empty">{t('Não há jogadores disponíveis para substituição.')}</p>}
            </div>
        </div>
    </div>;
};
export default SubstitutionModal;
