import {useTranslation as useUiTranslation} from '../utils/useTranslation';
import React from 'react';
import { LucideX, LucideAlertCircle } from 'lucide-react';

const ConfirmationModal = ({ isOpen, title, message, onConfirm, onClose, t }) => {
    const {t:tr,language:uiLocale}=useUiTranslation();

    if (!isOpen) return null;
    const destructive = /exclus|apagar|sair|encerrar|excluir|delet|cancelar|desmarcar/i.test(title);
    return <div className="rdp-dialog-overlay fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label={tr(title)}>
        <div className="rdp-dialog rdp-confirm-dialog">
            <header className="rdp-action-header"><span className={'rdp-dialog-emblem '+(destructive?'rdp-emblem-danger':'')}><LucideAlertCircle size={27}/></span><div className="rdp-action-header-text"><h2>{tr(title)}</h2></div><button type="button" onClick={onClose} aria-label={tr("Fechar confirmação")} className="rdp-dialog-close"><LucideX size={21}/></button></header>
            <p className="rdp-confirm-message">{tr(message)}</p>
            <footer className="rdp-confirm-footer"><button type="button" onClick={onClose} className="rdp-secondary">{t('Cancelar')}</button><button type="button" onClick={onConfirm} className={destructive?'rdp-danger-button':'rdp-primary'}>{t('Confirmar')}</button></footer>
        </div>
    </div>;
};
export default ConfirmationModal;
