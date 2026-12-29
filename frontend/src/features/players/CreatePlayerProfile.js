import {useTranslation as useUiTranslation} from '../../utils/useTranslation';
import {showAppAlert} from '../../components/AppNoticeHost';
import React, { useState } from 'react';
import { LucideCamera } from 'lucide-react';

const CreatePlayerProfile = ({ user, onSave, t }) => {
    const {t:tr,language:uiLocale}=useUiTranslation();

    const [name, setName] = useState('');
    const [age, setAge] = useState('');
    const [position, setPosition] = useState('Meio-Campo');
    const [preferredFoot, setPreferredFoot] = useState('Direita');

    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState(null);

    const handleImageChange = (e) => {
        if (e.target.files[0]) {
            const file = e.target.files[0];
            setImageFile(file);
            setImagePreview(URL.createObjectURL(file));
        }
    };

    const handleSave = async () => {
       if (name && age && position) {
            const isGoalkeeper = position === 'Goleiro';
            const baseSkills = isGoalkeeper
                ? { reflexo: 50, posicionamento: 50, lancamento: 50, folego: 50, reposicao: 50, habilidade: 50, impulsao: 50 }
                : { finalizacao: 50, drible: 50, velocidade: 50, folego: 50, passe: 50, desarme: 50 };

            const playerData = {
                name,
                age: Number(age),
                position: isGoalkeeper ? 'Goleiro' : 'Linha',
                detailedPosition: isGoalkeeper ? null : position,
                preferredFoot,
                selfOverall: baseSkills,
                progression: { matchesPlayed: 0 },
                createdBy: user.uid,
            };

            onSave(playerData, imageFile);
        } else {
            showAppAlert(t("Por favor, preencha nome, idade e posição."));
        }
    };

    return (
        <div className="flex items-center justify-center min-h-screen">
            <div className="rdp-legacy-page w-full max-w-md p-5 sm:p-8 space-y-6">
                <h2 className="text-3xl font-bold text-yellow-400 text-center">{t('Crie seu Perfil de Jogador')}</h2>

                <div className="flex justify-center">
                    <label className="relative cursor-pointer">
                        <input type="file" className="hidden" accept="image/*" onChange={handleImageChange} />
                        <div className="w-32 h-32 rounded-full bg-gray-800 border-2 border-dashed border-gray-600 flex items-center justify-center text-gray-500 hover:bg-gray-700 hover:border-yellow-400 transition-colors">
                            {imagePreview ? (
                                <img src={imagePreview} alt={tr("Pré-visualização")} className="w-full h-full rounded-full object-cover" />
                            ) : (
                                <LucideCamera size={48} />
                            )}
                        </div>
                    </label>
                </div>

                <div className="grid grid-cols-1 gap-4">
                    <input type="text" placeholder={t("Seu Nome ou Apelido")} value={name} onChange={e => setName(e.target.value)} className="w-full bg-gray-800 border border-gray-600 rounded-lg p-3 text-white focus:ring-2 focus:ring-yellow-500 focus:outline-none" />
                    <input type="number" placeholder={t("Sua Idade")} value={age} onChange={e => setAge(e.target.value)} className="w-full bg-gray-800 border border-gray-600 rounded-lg p-3 text-white focus:ring-2 focus:ring-yellow-500 focus:outline-none" />
                    <select value={position} onChange={e => setPosition(e.target.value)} className="w-full bg-gray-800 border border-gray-600 rounded-lg p-3 text-white focus:ring-2 focus:ring-yellow-500 focus:outline-none">
                        <option value="Atacante">{t('Atacante')}</option> <option value="Ponta">{t('Ponta')}</option> <option value="Meio-Campo">{t('Meio-Campo')}</option> <option value="Volante">{t('Volante')}</option> <option value="Lateral">{t('Lateral')}</option> <option value="Zagueiro">{t('Zagueiro')}</option> <option value="Goleiro">{t('Goleiro')}</option>
                    </select>
                    <select value={preferredFoot} onChange={e => setPreferredFoot(e.target.value)} className="w-full bg-gray-800 border border-gray-600 rounded-lg p-3 text-white focus:ring-2 focus:ring-yellow-500 focus:outline-none">
                        <option value="Direita">{t('Direita')}</option> <option value="Esquerda">{t('Esquerda')}</option> <option value="Ambidestro">{t('Ambidestro')}</option>
                    </select>
                </div>
                <div className="mt-6">
                    <button onClick={handleSave} className="w-full bg-yellow-400 hover:bg-yellow-300 text-black font-bold py-3 px-6 rounded-lg text-lg active:scale-95 transition-all">
                        {t('Finalizar e Criar Perfil')}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default CreatePlayerProfile;
