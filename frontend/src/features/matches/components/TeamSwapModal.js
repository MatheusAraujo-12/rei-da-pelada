import {useTranslation as useUiTranslation} from '../../../utils/useTranslation';
import React from 'react';
import { LucideX, LucideArrowLeftRight, LucideChevronRight } from 'lucide-react';
import { MatchPlayerAvatar } from '../../match/PlayerActionModal';

const TeamSwapModal = ({isOpen,onClose,playerToSwap,availableTargets=[],onConfirm,t})=>{
    const {t:tr,language:uiLocale}=useUiTranslation();

    if(!isOpen)return null;
    return <div className="rdp-dialog-overlay rdp-dialog-sheet fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={tr("Trocar jogadores de time")}><div className="rdp-dialog rdp-action-dialog">
        <header className="rdp-action-header"><span className="rdp-dialog-emblem"><LucideArrowLeftRight size={25}/></span><div className="rdp-action-header-text"><small>{tr("Troca entre times")}</small><h2>{playerToSwap?.player?.name}</h2></div><button type="button" onClick={onClose} aria-label={tr("Fechar troca de time")} className="rdp-dialog-close"><LucideX size={22}/></button></header>
        <div className="rdp-action-body rdp-selection-list"><h3>{t('Escolha quem vai trocar de lugar:')}</h3>{availableTargets.length ? availableTargets.map(player=><button type="button" key={player.id} onClick={()=>onConfirm(playerToSwap?.player,player)} className="rdp-selection-row"><MatchPlayerAvatar player={player}/><span><strong>{player.name}</strong><small>{player.position || tr("Jogador")}</small></span><LucideChevronRight size={18}/></button>):<p className="rdp-empty">{t('Nao ha jogadores disponiveis para troca entre times.')}</p>}</div>
    </div></div>;
};
export default TeamSwapModal;
