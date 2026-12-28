import { toDate } from './timestamps';

export const formatDateLabel = (
    value,
    locale = 'pt-BR',
    options = { day: '2-digit', month: 'long', year: 'numeric' }
) => {
    const parsedDate = toDate(value);
    if (!parsedDate) return '';
    return parsedDate.toLocaleDateString(locale, options);
};

export const formatDateTimeLabel = (
    value,
    locale = 'pt-BR',
    options = { dateStyle: 'short', timeStyle: 'short' }
) => {
    const parsedDate = toDate(value);
    if (!parsedDate) return '';
    return parsedDate.toLocaleString(locale, options);
};

export const formatMinuteLabel = (minute) => `${Math.max(Number(minute) || 0, 0)}'`;

export const safePlayerName = (player, fallback = 'Desconhecido') => player?.name || fallback;
