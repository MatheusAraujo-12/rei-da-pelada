import validateParticipants from './validateParticipants';

export const countParticipants = (teams = {}) => validateParticipants(teams).count;

export default countParticipants;
