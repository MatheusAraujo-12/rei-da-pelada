export const toDate = (value) => {
    if (!value) return null;
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : value;
    }
    if (typeof value?.seconds === 'number') {
        return new Date(value.seconds * 1000);
    }
    const parsedDate = new Date(value);
    return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
};

export const isSameCalendarDay = (left, right = new Date()) => {
    const leftDate = toDate(left);
    const rightDate = toDate(right);
    if (!leftDate || !rightDate) return false;
    return (
        leftDate.getFullYear() === rightDate.getFullYear() &&
        leftDate.getMonth() === rightDate.getMonth() &&
        leftDate.getDate() === rightDate.getDate()
    );
};

export const toIsoString = (value = new Date()) => {
    const parsedDate = toDate(value);
    return parsedDate ? parsedDate.toISOString() : new Date().toISOString();
};
