import React from 'react';
import {LucideStar,LucideChevronRight} from 'lucide-react';

export default function EvaluationCard({sessionName,deadline,onEvaluate}) {
    return <button type="button" className="rdp-evaluation-card" onClick={onEvaluate}>
        <span className="rdp-evaluation-icon"><LucideStar size={25}/></span>
        <span className="rdp-evaluation-copy"><strong>Avaliação da pelada</strong><span>{sessionName} · Escolha o craque e avalie seus companheiros.</span>{deadline&&<small>Disponível até {deadline.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</small>}</span>
        <LucideChevronRight size={22} className="shrink-0"/>
    </button>;
}