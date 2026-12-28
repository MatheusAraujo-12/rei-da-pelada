import { savePeerReview } from './firebasePlayerRepository';

vi.mock('../firebase', () => ({ db: {}, storage: {} }));

const buildTransactionMock = (currentData) => {
    const updates = [];
    const transaction = {
        get: vi.fn(async () => ({
            exists: () => true,
            data: () => currentData,
        })),
        update: vi.fn((ref, payload) => { updates.push(payload); }),
    };
    return { transaction, updates };
};

vi.mock('firebase/firestore', () => ({
    doc: vi.fn(() => ({ id: 'player-1' })),
    runTransaction: vi.fn(async (db, callback) => {
        const { transaction, updates } = buildTransactionMock(globalThis.__peerReviewCurrentData);
        await callback(transaction);
        globalThis.__peerReviewLastUpdate = updates[0];
    }),
}));

describe('savePeerReview average calculation', () => {
    beforeEach(() => {
        globalThis.__peerReviewCurrentData = {};
        globalThis.__peerReviewLastUpdate = null;
    });

    test('a skill rated in every review divides by the total review count', async () => {
        globalThis.__peerReviewCurrentData = {
            peerOverall: {
                ratingsCount: 2,
                skillsSum: { finalizacao: 10 },
                skillsRatingsCount: { finalizacao: 2 },
            },
        };

        await savePeerReview({ groupId: 'g1', playerId: 'p1', newSkills: { finalizacao: 8 } });

        const { peerOverall } = globalThis.__peerReviewLastUpdate;
        expect(peerOverall.ratingsCount).toBe(3);
        expect(peerOverall.skillsSum.finalizacao).toBe(18);
        expect(peerOverall.skillsRatingsCount.finalizacao).toBe(3);
        expect(peerOverall.avgSkills.finalizacao).toBe(6); // 18 / 3, not 18 / 3-review-total (same here, see next test)
    });

    test('a skill rated in only some reviews is NOT deflated by the total review count', async () => {
        // 9 total reviews for the player, but "folego" was only ever rated twice, summing to 10.
        globalThis.__peerReviewCurrentData = {
            peerOverall: {
                ratingsCount: 9,
                skillsSum: { folego: 10 },
                skillsRatingsCount: { folego: 2 },
            },
        };

        await savePeerReview({ groupId: 'g1', playerId: 'p1', newSkills: { folego: 6 } });

        const { peerOverall } = globalThis.__peerReviewLastUpdate;
        // New sum 16 over 3 folego-specific ratings = 5.33 -> rounds to 5.
        // The old (buggy) behavior divided by ratingsCount (10), giving 2.
        expect(peerOverall.skillsRatingsCount.folego).toBe(3);
        expect(peerOverall.avgSkills.folego).toBe(5);
    });
});
