import React from 'react';
import { LucideUser, LucideEdit, LucideTrash2, LucideStar } from 'lucide-react';
import { calculateOverall } from '../../utils/players/calculateOverall';

const GK_DEFAULT_SKILLS = { reflexo: 50, posicionamento: 50, lancamento: 50, folego: 50, reposicao: 50, habilidade: 50, impulsao: 50 };
const LINE_DEFAULT_SKILLS = { finalizacao: 50, drible: 50, velocidade: 50, folego: 50, passe: 50, desarme: 50 };

const fallbackSkillLabels = ['PAC', 'SHO', 'PAS', 'DRI', 'DEF', 'PHY'];

const skillAliasMap = {
  chute: 'finalizacao', chutes: 'finalizacao', finalizacao: 'finalizacao',
  cruzamento: 'passe', cruzamentos: 'passe',
};

const normalizeSkillKey = (rawKey) =>
  String(rawKey || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const formatSkillLabel = (rawKey) => {
  const key = String(rawKey || '').trim();
  if (!key) return '-';
  const normalized = key.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  if (!normalized) return '-';
  if (normalized.length <= 4) return normalized.toUpperCase();
  return normalized.split(' ').map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
};

const buildSkillList = (selfOverall) => {
  const aggregated = new Map();
  Object.entries(selfOverall || {}).forEach(([key, value]) => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return;
    const normalizedKey = normalizeSkillKey(key);
    if (!normalizedKey) return;
    const canonical = skillAliasMap[normalizedKey] || normalizedKey;
    const rounded = Math.round(numeric);
    const current = aggregated.get(canonical);
    if (current) { current.value = Math.max(current.value, rounded); }
    else { aggregated.set(canonical, { rawLabel: canonical, value: rounded }); }
  });
  if (aggregated.size > 0) {
    return Array.from(aggregated.values())
      .map(({ rawLabel, value }) => ({ label: formatSkillLabel(rawLabel), value }))
      .sort((a, b) => (b.value - a.value) || a.label.localeCompare(b.label))
      .slice(0, 6);
  }
  return fallbackSkillLabels.map(label => ({ label, value: 0 }));
};

const PlayerCard = ({ player, onEdit, onDelete, onOpenPeerReview, isAdmin, t }) => {
  const isGoalkeeper = (player.position || '').trim() === 'Goleiro';
  const baseSkills = isGoalkeeper ? GK_DEFAULT_SKILLS : LINE_DEFAULT_SKILLS;
  const mergedSkills = React.useMemo(() => ({ ...baseSkills, ...(player.selfOverall || {}) }), [baseSkills, player.selfOverall]);
  const overall = calculateOverall(mergedSkills);
  const peerOverall = player.peerOverall ? calculateOverall(player.peerOverall.avgSkills) : null;
  const adminOverall = isAdmin && player.adminOverall ? calculateOverall(player.adminOverall) : null;
  const position = player.detailedPosition || player.position || '-';
  const skillEntries = React.useMemo(() => buildSkillList(mergedSkills), [mergedSkills]);

  return (
    <div className="relative w-full mx-auto">
      <div className="relative flex h-full w-full flex-col rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-b from-[#0a0a0a] via-[#111111]/95 to-black border border-[#222222]">
        {/* Overlay decorativo */}
        <div className="pointer-events-none absolute inset-0 opacity-20" style={{
          background: 'radial-gradient(80% 50% at 50% 0%, rgba(251,191,36,0.18) 0%, rgba(0,0,0,0) 70%)'
        }} />
        <div className="pointer-events-none absolute inset-0 opacity-10" style={{
          backgroundImage: 'repeating-linear-gradient(135deg, rgba(255,255,255,0.04) 0 8px, rgba(255,255,255,0) 8px 16px)'
        }} />

        {/* Topo: retrato + badges */}
        <div className="relative h-36 sm:h-48 flex items-center justify-center">
          <div className="relative w-20 h-20 sm:w-28 sm:h-28 rounded-full overflow-hidden ring-2 sm:ring-4 ring-yellow-400/70 ring-offset-2 sm:ring-offset-4 ring-offset-[#0a0a0a] shadow-xl">
            {player.photoURL ? (
              <img
                src={player.photoURL + (player.photoURL.includes('?') ? '&' : '?') + 'v=' + (player.updatedAt?.seconds || player.updatedAt || 0)}
                alt={player.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-[#111111] flex items-center justify-center">
                <LucideUser className="w-10 h-10 sm:w-14 sm:h-14 text-yellow-300/70" />
              </div>
            )}
          </div>

          {/* OVR */}
          <div className="absolute top-2 left-2 sm:top-3 sm:left-4 text-white/95">
            <div className="text-[8px] sm:text-[11px] tracking-widest text-yellow-400 font-semibold">OVR</div>
            <div className="text-2xl sm:text-4xl leading-none font-black drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)]">{overall}</div>
          </div>

          {/* Posição */}
          <div className="absolute top-2 right-2 sm:top-3 sm:right-3 px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-xs font-semibold border border-gray-600 bg-gray-800/60 text-white truncate max-w-[70px] sm:max-w-none text-center">
            {position}
          </div>

          {/* Nome */}
          <div className="absolute bottom-1 sm:bottom-2 left-1/2 -translate-x-1/2 w-[90%]">
            <div className="bg-yellow-400 text-black rounded-md px-2 sm:px-3 py-1 sm:py-1.5 text-center shadow">
              <p className="text-[10px] sm:text-base font-extrabold uppercase tracking-wide truncate" title={player.name}>
                {player.name}
              </p>
            </div>
          </div>
        </div>

        {/* Atributos */}
        <div className="px-2 sm:px-4 mt-2 sm:mt-4 flex-1">
          <div className="grid grid-cols-3 gap-1 sm:gap-2">
            {skillEntries.map(skill => (
              <div
                key={skill.label}
                className="flex min-h-[44px] sm:min-h-[64px] flex-col items-center justify-center rounded-lg border border-[#222222] bg-[#111111]/70 px-1 py-1 sm:py-2 text-center"
              >
                <span className="text-[7px] sm:text-[10px] font-semibold tracking-wider text-gray-400 leading-tight">{skill.label}</span>
                <span className="text-sm sm:text-lg font-extrabold text-white leading-tight">{skill.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Ações */}
        <div className="px-2 sm:px-4 mt-2 sm:mt-4 mb-3 sm:mb-5">
          <div className={`flex items-center gap-2 ${isAdmin ? 'justify-between' : 'justify-center'}`}>
            <button
              onClick={() => onOpenPeerReview(player)}
              className="flex-1 rounded-lg bg-yellow-400 hover:bg-yellow-300 py-1.5 sm:py-2 px-2 sm:px-3 text-[11px] sm:text-sm font-semibold text-black shadow-lg transition-transform hover:-translate-y-0.5 active:scale-95"
            >
              {t('Avaliar')}
            </button>
            {isAdmin && (
              <div className="flex shrink-0 gap-1 sm:gap-2">
                <button
                  onClick={() => onEdit(player)}
                  className="rounded-lg bg-blue-600 p-1.5 sm:p-2 text-white shadow transition hover:bg-blue-500 active:scale-95"
                  title={t("Editar Jogador")}
                >
                  <LucideEdit size={14} />
                </button>
                <button
                  onClick={() => onDelete(player)}
                  className="rounded-lg bg-rose-600 p-1.5 sm:p-2 text-white shadow transition hover:bg-rose-500 active:scale-95"
                  title={t("Apagar Jogador")}
                >
                  <LucideTrash2 size={14} />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Badge peer overall */}
        {peerOverall && (
          <div
            className="absolute top-[38px] sm:top-[52px] right-1.5 sm:right-3 bg-yellow-900/60 border border-yellow-400/50 text-white rounded-xl px-1.5 sm:px-2 py-0.5 sm:py-1 flex items-center gap-0.5 sm:gap-1 shadow"
            title={`${t('Overall da Galera')} (${player.peerOverall.ratingsCount} ${t('votos')})`}
          >
            <LucideStar className="w-3 h-3 sm:w-4 sm:h-4 text-yellow-300" />
            <span className="text-xs sm:text-sm font-bold">{peerOverall}</span>
          </div>
        )}

        {/* Badge admin overall */}
        {adminOverall && (
          <div
            className="absolute top-[82px] sm:top-[110px] right-1.5 sm:right-3 bg-blue-900/60 border border-blue-400/50 text-white rounded-xl px-1.5 sm:px-2 py-0.5 sm:py-1 flex items-center gap-0.5 sm:gap-1 shadow"
            title={t("Overall do administrador")}
          >
            <LucideStar className="w-3 h-3 sm:w-4 sm:h-4 text-blue-300" />
            <span className="text-xs sm:text-sm font-bold">{adminOverall}</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default PlayerCard;
