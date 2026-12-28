import { Capacitor } from '@capacitor/core';

// Everything here is a no-op on the web build (Netlify): these plugins only do
// something real inside the Android WebView, and Capacitor.isNativePlatform()
// is false there, so this file has zero effect on the existing web app.
export const initNativeApp = async () => {
    if (!Capacitor.isNativePlatform()) return;

    const [{ StatusBar, Style }, { Keyboard }, { App }] = await Promise.all([
        import('@capacitor/status-bar'),
        import('@capacitor/keyboard'),
        import('@capacitor/app'),
    ]);

    try {
        await StatusBar.setOverlaysWebView({ overlay: false });
        await StatusBar.setStyle({ style: Style.Dark });
        await StatusBar.setBackgroundColor({ color: '#0D1117' });
    } catch (error) {
        console.error('[native] Falha ao configurar a status bar:', error);
    }

    try {
        await Keyboard.setResizeMode({ mode: 'body' });
    } catch (error) {
        console.error('[native] Falha ao configurar o teclado:', error);
    }

    // Default Capacitor behavior kills the app on the very first back press.
    // Instead: walk back through the app's own navigation history first, and
    // only exit when there is nowhere left to go back to.
    App.addListener('backButton', ({ canGoBack }) => {
        if (canGoBack) {
            window.history.back();
        } else {
            App.exitApp();
        }
    });
};

export default initNativeApp;
