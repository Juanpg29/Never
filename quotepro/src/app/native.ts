/** Puente con funciones nativas (Capacitor). En la web todo este código se elimina al compilar. */
export const NATIVE = !!import.meta.env.VITE_NATIVE
export const API = NATIVE ? (import.meta.env.VITE_API_BASE as string) : ''
const SERVER = 'app.quotepro'
let token: string | null = null
export const getToken = () => token
const bio = async () => (await import('@capgo/capacitor-native-biometric')).NativeBiometric
export async function setToken(v: string | null) { token = v; if (!NATIVE) return; const b = await bio(); if (v) await b.setCredentials({ username: 'session', password: v, server: SERVER }); else await b.deleteCredentials({ server: SERVER }).catch(() => {}) }
export const bioOn = () => localStorage.getItem('qp-bio') === '1'
export async function bioAvailable() { if (!NATIVE) return false; return (await bio()).isAvailable().then((r) => r.isAvailable).catch(() => false) }
/** Recupera la sesión del llavero del sistema; con el bloqueo activo exige huella o rostro. */
export async function unlock(reason: string): Promise<boolean> {
  if (!NATIVE) return true
  const b = await bio()
  if (bioOn()) try { await b.verifyIdentity({ reason, title: 'QuotePro' }) } catch { return false }
  token = await b.getCredentials({ server: SERVER }).then((c) => c.password).catch(() => null); return true
}
export async function takePhoto(): Promise<File | null> {
  const { Camera, CameraResultType, CameraSource } = await import('@capacitor/camera')
  const p = await (Camera as any).getPhoto({ resultType: (CameraResultType as any).Uri, source: (CameraSource as any).Prompt, quality: 85, width: 1600, correctOrientation: true }).catch(() => null)
  return p?.webPath ? new File([await (await fetch(p.webPath)).blob()], 'foto.jpg', { type: 'image/jpeg' }) : null
}
export async function shareFile(blob: Blob, name: string, title: string, text?: string): Promise<boolean> {
  if (NATIVE) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')])
    const data = await new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.readAsDataURL(blob) })
    const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache }); await Share.share({ title, text, files: [uri] }).catch(() => {}); return true
  }
  const f = new File([blob], name, { type: blob.type })
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title, text }) } catch {} return true }
  return false
}
export async function shareText(title: string, text: string, url: string): Promise<boolean> {
  if (NATIVE) { const { Share } = await import('@capacitor/share'); await Share.share({ title, text, url }).catch(() => {}); return true }
  if (navigator.share) { try { await navigator.share({ title, text, url }) } catch {} return true }
  return false
}
/** Recordatorio local de una tarea a las 9:00 de su fecha. No depende de ningún servidor de notificaciones. */
export async function remind(id: string, title: string, due: string) {
  if (!NATIVE) return
  const { LocalNotifications } = await import('@capacitor/local-notifications'), at = new Date(due + 'T09:00:00')
  if (at < new Date() || (await LocalNotifications.requestPermissions()).display !== 'granted') return
  await LocalNotifications.schedule({ notifications: [{ id: parseInt(id.replace(/\D/g, '').slice(0, 8) || '1'), title: 'QuotePro', body: title, schedule: { at } }] })
}
