import {useTranslation as useUiTranslation} from '../../utils/useTranslation';
import React from 'react';
import { LucideX, LucideGoal, LucideHandshake, LucideMove, LucideShield, LucideReplace, LucideFrown, LucideHand, LucideFlag, LucideArrowLeftRight, LucideChevronRight } from 'lucide-react';

const initials = name => (name || '?').trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
export const MatchPlayerAvatar = ({player}) => <span className="rdp-action-avatar">{initials(player?.name)}{player?.photoURL || player?.avatarURL ? <img src={player.photoURL || player.avatarURL} alt="" onError={e=>{e.currentTarget.style.display='none';}}/> : null}</span>;

const PlayerActionModal = ({ isOpen, onClose, player, onStat, onSubstitute, onSwap, onGoal, t }) => {
    const {t:tr,language:uiLocale}=useUiTranslation();

    if (!isOpen || !player) return null;
    const groups = [
        { title: 'Lances da partida', actions: [
            { label:t('Gol'), icon:LucideGoal, action:onGoal, tone:'goal' },
            { label:t('Assistencia')==='Assistencia'?'Assistência':t('Assistencia'), icon:LucideHandshake, action:()=>onStat('assists'), tone:'play' },
            { label:t('Desarme'), icon:LucideShield, action:()=>onStat('tackles'), tone:'play' },
            { label:t('Drible'), icon:LucideMove, action:()=>onStat('dribbles'), tone:'play' },
            ...(player.position === 'Goleiro' ? [{label:t('Defesa'), icon:LucideHand, action:()=>onStat('saves'), tone:'play'}] : [])
        ] },
        { title: 'Ocorrências', actions: [
            { label:t('Gol Contra'), icon:LucideGoal, action:()=>onStat('ownGoals'), tone:'risk' },
            { label:t('Falha'), icon:LucideFrown, action:()=>onStat('failures'), tone:'risk' },
            { label:t('Cartão amarelo'), icon:LucideFlag, action:()=>onStat('yellowCards'), tone:'warning' },
            { label:t('Cartão vermelho'), icon:LucideFlag, action:()=>onStat('redCards'), tone:'risk' },
        ] },
        { title: 'Equipe', actions: [
            { label:t('Substituir'), icon:LucideReplace, action:onSubstitute, tone:'team' },
            ...(onSwap ? [{label:'Trocar de time', icon:LucideArrowLeftRight, action:onSwap, tone:'team'}] : [])
        ] }
    ];
    return <div className="rdp-dialog-overlay rdp-dialog-sheet fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={tr("Registrar evento de")+" "+player.name}>
        <div className="rdp-dialog rdp-action-dialog">
            <header className="rdp-action-header">
                <MatchPlayerAvatar player={player}/>
                <div className="rdp-action-header-text"><small>{tr("Registrar evento")}</small><h2>{player.name}</h2><p>{player.detailedPosition || player.position || tr("Jogador")}</p></div>
                <button type="button" onClick={onClose} aria-label={tr("Fechar ações")} className="rdp-dialog-close"><LucideX size={22}/></button>
            </header>
            <div className="rdp-action-body">{groups.map(group=><section key={group.title}>
                <h3>{tr(group.title)}</h3>
                <div className="rdp-action-grid">{group.actions.map(({label,icon:Icon,action,tone})=><button type="button" key={label} data-tone={tone} onClick={action} className="rdp-event-action">
                    <span className="rdp-event-action-icon"><Icon size={22} strokeWidth={2.1}/></span><span>{tr(label)}</span><LucideChevronRight className="rdp-event-action-chevron" size={15}/>
                </button>)}</div>
            </section>)}</div>
        </div>
    </div>;
};

export default PlayerActionModal;
