import { getSetting, setSetting } from '@/db/db'

function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${pin}`)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return toHex(digest)
}

export async function setPin(pin: string): Promise<void> {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)).buffer)
  const hash = await hashPin(pin, salt)
  await setSetting('app', { ...(await getSetting<Record<string, unknown>>('app', {})), pin_hash: hash, pin_salt: salt })
}

export async function verifyPin(pin: string): Promise<boolean> {
  const st = await getSetting<Record<string, unknown>>('app', {})
  if (!st.pin_hash || !st.pin_salt) return false
  const hash = await hashPin(pin, st.pin_salt as string)
  return hash === st.pin_hash
}

export async function clearPin(): Promise<void> {
  const st = await getSetting<Record<string, unknown>>('app', {})
  delete st.pin_hash
  delete st.pin_salt
  delete st.webauthn_credential_id
  await setSetting('app', st)
}

export function webauthnSupported(): boolean {
  return typeof window !== 'undefined' && 'PublicKeyCredential' in window && Boolean(navigator.credentials?.create)
}

async function platformAuthenticatorAvailable(): Promise<boolean> {
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
  } catch {
    return false
  }
}

function bufToB64(buf: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buf)))
}

function b64ToBuf(b64: string): ArrayBuffer {
  const bin = atob(b64)
  const arr = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i)
  return arr.buffer
}

export async function registerWebAuthn(): Promise<boolean> {
  if (!webauthnSupported() || !(await platformAuthenticatorAvailable())) return false
  try {
    const credential = await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: 'My Finance' },
        user: {
          id: crypto.getRandomValues(new Uint8Array(16)),
          name: 'local-user',
          displayName: 'My Finance User',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
        attestation: 'none',
      },
    })
    if (!credential) return false
    await setSetting('app', {
      ...(await getSetting<Record<string, unknown>>('app', {})),
      webauthn_credential_id: bufToB64((credential as PublicKeyCredential).rawId),
    })
    return true
  } catch {
    return false
  }
}

export async function authenticateWebAuthn(): Promise<boolean> {
  const st = await getSetting<Record<string, unknown>>('app', {})
  const credentialId = st.webauthn_credential_id as string | undefined
  if (!credentialId || !webauthnSupported()) return false
  try {
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rpId: location.hostname,
        allowCredentials: [{ id: b64ToBuf(credentialId), type: 'public-key' }],
        userVerification: 'required',
        timeout: 60000,
      },
    })
    return assertion !== null
  } catch {
    return false
  }
}

export async function isPinSet(): Promise<boolean> {
  const st = await getSetting<Record<string, unknown>>('app', {})
  return Boolean(st.pin_hash)
}

export async function isLocked(): Promise<boolean> {
  return getSetting<boolean>('lock_state', false)
}

export async function setLockState(locked: boolean): Promise<void> {
  await setSetting('lock_state', locked)
}

export async function touchActivity(): Promise<void> {
  await setSetting('last_active', Date.now())
}

export async function checkAutoLock(autoLockMinutes: number, lockEnabled: boolean): Promise<boolean> {
  if (!lockEnabled || autoLockMinutes <= 0) return false
  const last = await getSetting<number>('last_active', 0)
  if (last > 0 && Date.now() - last > autoLockMinutes * 60000) {
    await setLockState(true)
    return true
  }
  return false
}

export async function unlock(): Promise<void> {
  await setLockState(false)
  await touchActivity()
}
