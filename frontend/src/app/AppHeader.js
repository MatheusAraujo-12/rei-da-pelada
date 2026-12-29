import {useTranslation as useUiTranslation} from '../utils/useTranslation';
import React from 'react';
import { LucideChevronDown, LucideUser } from 'lucide-react';
export default function AppHeader({group,playerProfile,onGroups,onProfile}) {
    const {t:tr,language:uiLocale}=useUiTranslation();

    const ready = group && playerProfile;
    return (
            <header className="rdp-header">
                <div className="rdp-header-inner">
                    <div className="rdp-brand"><img src="/logo192.png" alt="" width="38" height="38"/><span>rei da<span className="rdp-brand-accent"> pelada</span></span></div>
                    {ready && <div className="rdp-header-actions">
                        <button type="button" className="rdp-group-switch" onClick={() => onGroups()} aria-label={tr("Meus grupos")}>
                            {group.crestURL && <img src={group.crestURL} alt="" width="28" height="28"/>}<span>{group.name}</span><LucideChevronDown size={16}/>
                        </button>
                        <button type="button" className="rdp-profile-button" aria-label={tr("Meu perfil")} onClick={onProfile}>{playerProfile.photoURL ? <img src={playerProfile.photoURL} alt=""/> : <LucideUser size={19}/>}</button>
                    </div>}
                </div>
            </header>
    );
}
