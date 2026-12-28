import { httpsCallable } from 'firebase/functions';

import { functions } from '../firebase';

const callFunction = async (name, payload) => {
    const callable = httpsCallable(functions, name);
    const response = await callable(payload);
    return response.data;
};

export const applyMatchProgression = (payload) => callFunction('applyMatchProgression', payload);
export const applyRatingPenalties = (payload) => callFunction('applyRatingPenalties', payload);
export const recalculatePlayerOverall = (payload) => callFunction('recalculatePlayerOverall', payload);
