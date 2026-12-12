import { collection, addDoc, getDocs, query, orderBy, limit, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

export interface AuditLogEvent {
  id?: string;
  timestamp: string;
  actorUid: string;
  actorEmail: string;
  category: 'AUTH' | 'DATA_CURATION' | 'AI_ENGINE' | 'USER_MANAGEMENT' | 'SYSTEM' | 'SECURITY';
  action: string;
  details: string;
  status: 'success' | 'warning' | 'error' | 'info';
  metadata?: Record<string, any>;
}

const LOCAL_STORAGE_LOGS_KEY = 'capital_compass_audit_logs';

export async function logAuditEvent(event: Omit<AuditLogEvent, 'timestamp'>): Promise<void> {
  const timestamp = new Date().toISOString();
  const fullEvent: AuditLogEvent = {
    ...event,
    timestamp,
  };

  // 1. Persist to Firestore if available
  try {
    await addDoc(collection(db, 'systemAuditLogs'), {
      ...fullEvent,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn("Could not push audit log to Firestore (falling back to local):", err);
  }

  // 2. Cache in local storage buffer for offline / instant viewing
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_LOGS_KEY);
    const existing: AuditLogEvent[] = raw ? JSON.parse(raw) : [];
    const updated = [fullEvent, ...existing.slice(0, 99)]; // Keep latest 100
    localStorage.setItem(LOCAL_STORAGE_LOGS_KEY, JSON.stringify(updated));
  } catch (e) {
    // Ignore storage issues
  }
}

export async function getAuditLogs(): Promise<AuditLogEvent[]> {
  try {
    const q = query(collection(db, 'systemAuditLogs'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const logs: AuditLogEvent[] = [];
      snap.forEach(doc => {
        const data = doc.data();
        logs.push({
          id: doc.id,
          timestamp: data.timestamp || new Date().toISOString(),
          actorUid: data.actorUid || 'system',
          actorEmail: data.actorEmail || 'system@capitalcompass.ai',
          category: data.category || 'SYSTEM',
          action: data.action || 'Event',
          details: data.details || '',
          status: data.status || 'info',
          metadata: data.metadata || {},
        });
      });
      return logs;
    }
  } catch (err) {
    console.warn("Failed to fetch Firestore audit logs, loading local fallback:", err);
  }

  // Fallback to local storage
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_LOGS_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {}

  // Initial Seed logs if empty
  return [
    {
      id: 'init_1',
      timestamp: new Date(Date.now() - 3600000).toISOString(),
      actorUid: 'sys_admin',
      actorEmail: 'system@capitalcompass.ai',
      category: 'SYSTEM',
      action: 'Platform Bootstrapped',
      details: 'RainMaker AI multi-tenant architecture and Gemini 3.8 Flash initialized.',
      status: 'success',
    },
    {
      id: 'init_2',
      timestamp: new Date(Date.now() - 1800000).toISOString(),
      actorUid: 'sys_admin',
      actorEmail: 'RobertKWilliams.DC@gmail.com',
      category: 'AUTH',
      action: 'Admin Session Authenticated',
      details: 'Super administrator session active with full platform access privileges.',
      status: 'info',
    }
  ];
}
