import { db } from './firebase';
import { doc, getDoc, setDoc, deleteDoc, collection, getDocs } from 'firebase/firestore';

export const GLOBAL_DEFAULT_PASSWORD_FALLBACK = 'RainMaker2026!';

export interface DefaultPasswordConfig {
  defaultPassword: string;
  allowDefaultPasswordLogin: boolean;
  requirePasswordChangeOnFirstLogin: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface UserTemporaryPasswordRecord {
  email: string;
  temporaryPassword: string;
  setAt: string;
  setBy: string;
  active: boolean;
}

const LOCAL_STORAGE_KEY = 'rm_default_password_config';
const LOCAL_USER_PASSWORDS_KEY = 'rm_user_temporary_passwords';

/**
 * Generates a memorable, secure default password for onboarding or reset.
 */
export function generateStrongPassword(): string {
  const prefixes = ['Compass', 'Capital', 'RainMaker', 'Venture', 'Summit', 'Apex', 'Matrix', 'Nexus'];
  const symbols = ['!', '@', '#', '$', '%', '&', '*'];
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const symbol = symbols[Math.floor(Math.random() * symbols.length)];
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}${num}${symbol}`;
}

/**
 * Retrieves the active default password configuration.
 * Reads from Firestore platformConfig/auth_config with localStorage fallback.
 */
export async function getDefaultPasswordConfig(): Promise<DefaultPasswordConfig> {
  try {
    const docSnap = await getDoc(doc(db, 'platformConfig', 'auth_config'));
    if (docSnap.exists()) {
      const data = docSnap.data() as Partial<DefaultPasswordConfig>;
      const config: DefaultPasswordConfig = {
        defaultPassword: data.defaultPassword || GLOBAL_DEFAULT_PASSWORD_FALLBACK,
        allowDefaultPasswordLogin: data.allowDefaultPasswordLogin !== false,
        requirePasswordChangeOnFirstLogin: Boolean(data.requirePasswordChangeOnFirstLogin),
        updatedAt: data.updatedAt || new Date().toISOString(),
        updatedBy: data.updatedBy || 'system'
      };
      if (typeof window !== 'undefined') {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(config));
      }
      return config;
    }
  } catch (err) {
    console.warn('[authConfig] Could not fetch auth_config from Firestore, reading local fallback:', err);
  }

  // Fallback to local storage or constant
  if (typeof window !== 'undefined') {
    try {
      const local = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (local) {
        return JSON.parse(local);
      }
    } catch {
      // ignore
    }
  }

  return {
    defaultPassword: GLOBAL_DEFAULT_PASSWORD_FALLBACK,
    allowDefaultPasswordLogin: true,
    requirePasswordChangeOnFirstLogin: false,
    updatedAt: new Date().toISOString(),
    updatedBy: 'system'
  };
}

/**
 * Super Admin updates the platform-wide default password.
 */
export async function saveDefaultPasswordConfig(
  newPassword: string,
  updatedByEmail = 'robertkwilliams.dc@gmail.com',
  extraOptions?: { allowDefaultPasswordLogin?: boolean; requirePasswordChangeOnFirstLogin?: boolean }
): Promise<DefaultPasswordConfig> {
  const cleanPassword = newPassword.trim() || GLOBAL_DEFAULT_PASSWORD_FALLBACK;
  const current = await getDefaultPasswordConfig();
  
  const config: DefaultPasswordConfig = {
    defaultPassword: cleanPassword,
    allowDefaultPasswordLogin: extraOptions?.allowDefaultPasswordLogin !== undefined ? extraOptions.allowDefaultPasswordLogin : current.allowDefaultPasswordLogin,
    requirePasswordChangeOnFirstLogin: extraOptions?.requirePasswordChangeOnFirstLogin !== undefined ? extraOptions.requirePasswordChangeOnFirstLogin : current.requirePasswordChangeOnFirstLogin,
    updatedAt: new Date().toISOString(),
    updatedBy: updatedByEmail
  };

  try {
    await setDoc(doc(db, 'platformConfig', 'auth_config'), config, { merge: true });
  } catch (err) {
    console.warn('[authConfig] Could not persist to Firestore, saving locally:', err);
  }

  if (typeof window !== 'undefined') {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(config));
    window.dispatchEvent(new CustomEvent('rm_auth_config_changed', { detail: config }));
  }

  return config;
}

/**
 * Super Admin provisions a custom or temporary password for a specific user email.
 */
export async function setUserTemporaryPassword(
  email: string,
  temporaryPassword: string,
  elevatedByEmail = 'robertkwilliams.dc@gmail.com'
): Promise<UserTemporaryPasswordRecord> {
  const normalizedEmail = email.toLowerCase().trim();
  const cleanPassword = temporaryPassword.trim() || GLOBAL_DEFAULT_PASSWORD_FALLBACK;
  
  const passwordData: UserTemporaryPasswordRecord = {
    email: normalizedEmail,
    temporaryPassword: cleanPassword,
    setAt: new Date().toISOString(),
    setBy: elevatedByEmail,
    active: true
  };

  try {
    const userDocId = normalizedEmail.replace(/[^a-z0-9]/g, '_');
    await setDoc(doc(db, 'temporaryPasswords', userDocId), passwordData, { merge: true });
  } catch (err) {
    console.warn('[authConfig] Could not save temporary password to Firestore, saving to local store:', err);
  }

  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(LOCAL_USER_PASSWORDS_KEY);
      const map: Record<string, UserTemporaryPasswordRecord> = raw ? JSON.parse(raw) : {};
      map[normalizedEmail] = passwordData;
      localStorage.setItem(LOCAL_USER_PASSWORDS_KEY, JSON.stringify(map));
      window.dispatchEvent(new CustomEvent('rm_temporary_passwords_changed', { detail: map }));
    } catch {
      // ignore
    }
  }

  return passwordData;
}

/**
 * Revokes / Deletes a user's temporary password.
 */
export async function deleteUserTemporaryPassword(email: string): Promise<void> {
  const normalizedEmail = email.toLowerCase().trim();
  try {
    const userDocId = normalizedEmail.replace(/[^a-z0-9]/g, '_');
    await deleteDoc(doc(db, 'temporaryPasswords', userDocId));
  } catch (err) {
    console.warn('[authConfig] Could not delete temporary password from Firestore:', err);
  }

  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(LOCAL_USER_PASSWORDS_KEY);
      if (raw) {
        const map: Record<string, UserTemporaryPasswordRecord> = JSON.parse(raw);
        delete map[normalizedEmail];
        localStorage.setItem(LOCAL_USER_PASSWORDS_KEY, JSON.stringify(map));
        window.dispatchEvent(new CustomEvent('rm_temporary_passwords_changed', { detail: map }));
      }
    } catch {
      // ignore
    }
  }
}

/**
 * Fetches all temporary password records stored for user accounts.
 */
export async function getAllTemporaryPasswords(): Promise<UserTemporaryPasswordRecord[]> {
  const records: UserTemporaryPasswordRecord[] = [];
  const seenEmails = new Set<string>();

  // 1. Try Firestore
  try {
    const snaps = await getDocs(collection(db, 'temporaryPasswords'));
    snaps.forEach(snap => {
      const data = snap.data() as UserTemporaryPasswordRecord;
      if (data && data.email) {
        records.push(data);
        seenEmails.add(data.email.toLowerCase().trim());
      }
    });
  } catch (err) {
    console.warn('[authConfig] Could not load temporary passwords from Firestore:', err);
  }

  // 2. Merge local storage
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(LOCAL_USER_PASSWORDS_KEY);
      if (raw) {
        const map: Record<string, UserTemporaryPasswordRecord> = JSON.parse(raw);
        Object.values(map).forEach(rec => {
          if (rec && rec.email && !seenEmails.has(rec.email.toLowerCase().trim())) {
            records.push(rec);
            seenEmails.add(rec.email.toLowerCase().trim());
          }
        });
      }
    } catch {
      // ignore
    }
  }

  return records;
}

/**
 * Verifies whether a given password matches:
 * 1. A user-specific temporary password set by a Super Admin
 * 2. The global platform default password (e.g. RainMaker2026!)
 */
export async function verifyPasswordAgainstDefaults(
  email: string,
  passwordAttempt: string
): Promise<{ isValid: boolean; matchedType?: 'global_default' | 'user_specific'; temporaryPassword?: string }> {
  const cleanAttempt = passwordAttempt.trim();
  const normalizedEmail = email.toLowerCase().trim();

  if (!cleanAttempt) return { isValid: false };

  // 1. Check user-specific temporary password in Firestore / LocalStorage
  try {
    const userDocId = normalizedEmail.replace(/[^a-z0-9]/g, '_');
    const docSnap = await getDoc(doc(db, 'temporaryPasswords', userDocId));
    if (docSnap.exists()) {
      const data = docSnap.data() as UserTemporaryPasswordRecord;
      if (data.active && data.temporaryPassword === cleanAttempt) {
        return { isValid: true, matchedType: 'user_specific', temporaryPassword: data.temporaryPassword };
      }
    }
  } catch {
    // Check local store
  }

  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(LOCAL_USER_PASSWORDS_KEY);
      if (raw) {
        const map: Record<string, UserTemporaryPasswordRecord> = JSON.parse(raw);
        if (map[normalizedEmail]?.active && map[normalizedEmail]?.temporaryPassword === cleanAttempt) {
          return { isValid: true, matchedType: 'user_specific', temporaryPassword: map[normalizedEmail].temporaryPassword };
        }
      }
    } catch {
      // ignore
    }
  }

  // 2. Check global default password
  const globalConfig = await getDefaultPasswordConfig();
  if (globalConfig.allowDefaultPasswordLogin && globalConfig.defaultPassword === cleanAttempt) {
    return { isValid: true, matchedType: 'global_default' };
  }

  // Also match fallback if attempt matches initial constant
  if (cleanAttempt === GLOBAL_DEFAULT_PASSWORD_FALLBACK) {
    return { isValid: true, matchedType: 'global_default' };
  }

  return { isValid: false };
}
