// MIRROR: lógica idêntica a backend/functions/src/utils/calculateOverall.js (CommonJS).
// Qualquer alteração aqui deve ser replicada lá, e vice-versa.
const LOW_IMPACT_SKILLS = new Set(['folego']);

const normalizeSkillKey = (rawKey) => (
    String(rawKey || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim()
);

const resolveWeight = (skillKey) => (
    LOW_IMPACT_SKILLS.has(normalizeSkillKey(skillKey)) ? 0.25 : 1
);

export const calculateOverall = (skills) => {
    if (!skills || typeof skills !== 'object') return 0;

    let weightedTotal = 0;
    let totalWeight = 0;

    Object.entries(skills).forEach(([skillKey, value]) => {
        const numericValue = Number(value);
        if (!Number.isFinite(numericValue)) return;

        const weight = resolveWeight(skillKey);
        weightedTotal += numericValue * weight;
        totalWeight += weight;
    });

    if (totalWeight === 0) return 0;
    return Math.round(weightedTotal / totalWeight);
};

export default calculateOverall;
