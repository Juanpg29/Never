import type { CapacitorConfig } from '@capacitor/cli'
// appId no puede cambiarse después de publicar. Confírmalo antes del primer envío a las tiendas.
const config: CapacitorConfig = {
  appId: 'app.quotepro.mobile', appName: 'QuotePro', webDir: 'dist-native', backgroundColor: '#F7F8F5',
  plugins: { SplashScreen: { launchShowDuration: 700, launchAutoHide: true, backgroundColor: '#F7F8F5', showSpinner: false } },
}
export default config
