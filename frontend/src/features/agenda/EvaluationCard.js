import {useTranslation as useUiTranslation} from '../../utils/useTranslation';
import React from 'react';
import {LucideStar,LucideChevronRight} from 'lucide-react';

export default function EvaluationCard({sessionName,deadline,onEvaluate}) {
    const {t:tr,language:uiLocale}=useUiTranslation();

    return <button type="button" className="rdp-evaluation-card" onClick={onEvaluate}>
        <span className="rdp-evaluation-icon"><LucideStar size={25}/></span>
        <span className="rdp-evaluation-copy"><strong>{tr("Avaliação da pelada")}</strong><span>{sessionName}{" "+tr("· Escolha o craque e avalie seus companheiros.")}</span>{deadline&&<small>{tr("Disponível até")+" "}{deadline.toLocaleString(uiLocale,{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</small>}</span>
        <LucideChevronRight size={22} className="shrink-0"/>
    </button>;
}