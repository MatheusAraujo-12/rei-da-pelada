const validateAuthContext = ({ auth }) => Boolean(auth?.uid);

module.exports = {
    validateAuthContext,
};
