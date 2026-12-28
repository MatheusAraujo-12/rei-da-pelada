import { Capacitor, registerPlugin } from '@capacitor/core';

// Native counterpart of android/app/src/main/java/com/reidapelada/app/ReportPrinterPlugin.java
const ReportPrinter = registerPlugin('ReportPrinter');

const base64Of = (dataUrl) => (dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl);

// Shares one or more PNG report images. Inside the Android app this uses the native
// share sheet (so WhatsApp/etc. receive real image attachments, not just text/links).
// On the web build it falls back to the Web Share API, then to plain downloads.
export const shareReportImages = async ({ title, text, images }) => {
    if (Capacitor.isNativePlatform()) {
        const [{ Filesystem, Directory }, { Share }] = await Promise.all([
            import('@capacitor/filesystem'),
            import('@capacitor/share'),
        ]);

        const fileUris = [];
        for (const { filename, dataUrl } of images) {
            await Filesystem.writeFile({
                path: filename,
                data: base64Of(dataUrl),
                directory: Directory.Cache,
            });
            const { uri } = await Filesystem.getUri({ path: filename, directory: Directory.Cache });
            fileUris.push(uri);
        }

        await Share.share({ title, text, files: fileUris, dialogTitle: title });
        return { method: 'native-share' };
    }

    const files = await Promise.all(images.map(async ({ filename, dataUrl }) => {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        return new File([blob], filename, { type: 'image/png' });
    }));
    const shareData = { title, text, files };
    if (navigator.canShare && navigator.canShare(shareData)) {
        await navigator.share(shareData);
        return { method: 'web-share' };
    }

    images.forEach(({ filename, dataUrl }) => {
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = filename;
        link.click();
    });
    return { method: 'download' };
};

// Prints report images via Android's native print framework (system print dialog:
// physical printers, "Save as PDF", etc). Returns null on the web build so the caller
// can keep using the existing window.open()+print() HTML flow, which works in real browsers.
export const printReportImages = async (images) => {
    if (!Capacitor.isNativePlatform()) return null;

    for (const { filename, dataUrl } of images) {
        await ReportPrinter.printImage({ base64Image: dataUrl, jobName: filename });
    }
    return { method: 'native-print' };
};
