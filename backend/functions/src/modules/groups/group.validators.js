const validateGroupId = (groupId) => typeof groupId === 'string' && groupId.trim().length > 0;

module.exports = {
    validateGroupId,
};
