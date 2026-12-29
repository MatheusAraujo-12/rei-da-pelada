import {useTranslation as useUiTranslation} from '../../utils/useTranslation';
import React from 'react';
import {LucideArrowLeft,LucideX} from 'lucide-react';
import {legalDocuments} from './legalDocuments';
import {localizedLegalSections} from './legalTranslations';
export function LegalContent({kind}){
    const {t:tr,language:uiLocale}=useUiTranslation();

  const legal=legalDocuments[kind];
  if(!legal)return null;
  return <article className="rdp-legal-content"><p className="rdp-legal-draft">{tr("Versão de homologação · 29/12/2026")}</p>{uiLocale!=='pt-BR'&&<p className="rdp-legal-draft">{tr("Tradução informativa. Consulte a versão original em português.")}</p>}{localizedLegalSections(kind,uiLocale).map(([title,body])=><section key={title}><h3>{title}</h3><p>{body}</p></section>)}</article>;
}
export function LegalDialog({kind,onClose}){
    const {t:tr,language:uiLocale}=useUiTranslation();

  const legal=legalDocuments[kind];
  if(!legal)return null;
  return <div className="rdp-dialog-overlay rdp-settings-overlay fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label={tr(legal.title)}><div className="rdp-dialog rdp-settings-dialog"><header className="rdp-settings-header"><h2>{tr(legal.title)}</h2><button type="button" className="rdp-settings-icon" onClick={onClose} aria-label={tr("Fechar documento")}><LucideX size={20}/></button></header><div className="rdp-settings-body"><LegalContent kind={kind}/></div><footer className="rdp-settings-footer"><button type="button" className="rdp-secondary w-full" onClick={onClose}><LucideArrowLeft size={17}/>{" "+tr("Voltar")}</button></footer></div></div>;
}
