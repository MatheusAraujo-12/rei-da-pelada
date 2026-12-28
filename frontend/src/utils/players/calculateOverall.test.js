import calculateOverall from './calculateOverall';

describe('calculateOverall', () => {
    test('gives low weight to folego', () => {
        const overall = calculateOverall({
            finalizacao: 80,
            passe: 80,
            folego: 99,
        });

        expect(overall).toBe(82);
    });

    test('returns zero when no valid skills are present', () => {
        expect(calculateOverall(null)).toBe(0);
        expect(calculateOverall({ velocidade: 'abc' })).toBe(0);
    });

    test('returns zero for empty object', () => {
        expect(calculateOverall({})).toBe(0);
    });

    test('returns zero for undefined', () => {
        expect(calculateOverall(undefined)).toBe(0);
    });

    test('returns the value itself for a single skill', () => {
        expect(calculateOverall({ finalizacao: 60 })).toBe(60);
        expect(calculateOverall({ passe: 75 })).toBe(75);
    });

    test('folego alone has 0.25 weight — result equals its value', () => {
        expect(calculateOverall({ folego: 80 })).toBe(80);
    });

    test('folego pulls average down less than regular skills', () => {
        const withFolego = calculateOverall({ finalizacao: 80, folego: 0 });
        const withRegular = calculateOverall({ finalizacao: 80, passe: 0 });
        expect(withFolego).toBeGreaterThan(withRegular);
    });

    test('accepts string numeric values', () => {
        expect(calculateOverall({ finalizacao: '60' })).toBe(60);
    });

    test('ignores non-numeric values and averages only the valid ones', () => {
        expect(calculateOverall({ finalizacao: 80, velocidade: 'abc', passe: 40 })).toBe(60);
    });

    test('rounds to nearest integer', () => {
        const overall = calculateOverall({ finalizacao: 70, passe: 71 });
        expect(Number.isInteger(overall)).toBe(true);
    });

    test('full goalkeeper skill set returns weighted average', () => {
        const skills = {
            reflexo: 80,
            posicionamento: 70,
            lancamento: 60,
            reposicao: 60,
            habilidade: 50,
            impulsao: 70,
            folego: 99,
        };
        const overall = calculateOverall(skills);
        expect(overall).toBeGreaterThan(0);
        expect(overall).toBeLessThanOrEqual(99);
    });
});
