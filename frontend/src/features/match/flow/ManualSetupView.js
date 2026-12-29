import {useTranslation as useUiTranslation} from '../../../utils/useTranslation';
import React from 'react';
import Times from '../Times';

const ManualSetupView = ({
    availablePlayersForSetup = [],
    numberOfTeams,
    playersPerTeam,
    teams = [],
    onChangeTeams = () => {},
    onConfirm = () => {},
    onBack,
    t = (s) => s,
}) => {
    const {t:tr,language:uiLocale}=useUiTranslation();

    return (
        <div className="rdp-legacy-page p-4 sm:p-6">
            <h2 className="text-2xl font-bold text-yellow-400 mb-4">{tr("Montagem Manual dos Times")}</h2>
            <Times
                players={availablePlayersForSetup}
                numberOfTeams={numberOfTeams}
                playersPerTeam={playersPerTeam}
                mode="manual"
                teams={teams}
                onChange={onChangeTeams}
                t={t}
            />
            <div className="text-center mt-6 flex flex-wrap justify-center gap-3">
                {onBack&&<button type="button" className="rdp-secondary" onClick={onBack}>{t("Voltar")}</button>}
                <button
                    onClick={onConfirm}
                    className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-8 rounded-lg text-lg"
                >{tr("Confirmar Times e Iniciar")}</button>
            </div>
        </div>
    );
};

export default ManualSetupView;
