import { db } from './firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';

export interface BattlecardData {
  competitorName: string;
  threatLevel?: 'Direct' | 'Incumbent' | 'Emerging' | 'Alternative' | string;
  marketPosition?: string;
  oneLiner: string;
  strengths: string[];
  weaknesses: string[];
  ourAdvantage: string;
  pricing: string;
  objections: {
    objection: string;
    response: string;
  }[];
  autoDiscovered?: boolean;
  companyId?: string;
  companyName?: string;
}

export function getCompanyBattlecardsStorageKey(companyId?: string | null): string {
  if (!companyId) return 'rm_battlecards_history_default';
  return `rm_battlecards_history_${companyId}`;
}

export function getCompanyMarketSummaryStorageKey(companyId?: string | null): string {
  if (!companyId) return 'rm_battlecards_market_summary_default';
  return `rm_battlecards_market_summary_${companyId}`;
}

const DEFAULT_APEX_GUARDRAILS_CARD: BattlecardData = {
  competitorName: 'Guardrails AI',
  threatLevel: 'Direct',
  marketPosition: 'Open-Source Mindshare Leader',
  oneLiner: 'Open-source runtime validation framework for LLM inputs and outputs.',
  strengths: ['Strong developer mindshare', 'Broad ecosystem connectors', 'Active open-source community'],
  weaknesses: ['High latency overhead (>45ms)', 'Lacks native air-gapped VPC deployment', 'Requires complex manual rule configuration'],
  ourAdvantage: 'Sub-4.8ms zero-latency neural firewall with 3 granted patents and out-of-the-box SOC2/HIPAA compliance for regulated enterprise stacks.',
  pricing: 'Open-core tier with opaque enterprise contract pricing ($40k+ ARR).',
  autoDiscovered: false,
  companyName: 'Apex AI',
  objections: [
    {
      objection: 'Why not use open-source Guardrails AI for free?',
      response: 'Open-source solutions impose a 45ms+ latency penalty and require internal engineering teams to maintain adversarial rules. Apex deploys deterministically in <4.8ms inside your VPC with continuous automated red-teaming, backed by enterprise SLA and compliance guarantees.'
    }
  ]
};

export function loadCompanyBattlecards(
  companyId?: string | null, 
  companyName?: string | null
): { cards: BattlecardData[]; marketSummary: string | null } {
  if (typeof window === 'undefined') {
    return { cards: [], marketSummary: null };
  }

  const key = getCompanyBattlecardsStorageKey(companyId);
  const sumKey = getCompanyMarketSummaryStorageKey(companyId);
  const cNameLower = (companyName || '').toLowerCase().trim();
  const isEarthapro = cNameLower.includes('eartha');

  // 1. Check company-scoped local storage
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cardsText = JSON.stringify(parsed).toLowerCase();
        
        // Cross-contamination safeguard:
        // If current active company is NOT Earthapro (e.g. Foundrie AI), but cards mention Earthapro, purge them!
        if (!isEarthapro && cardsText.includes('eartha')) {
          console.warn(`[Battlecards] Purging cross-profile Earthapro battlecards from storage key: ${key}`);
          localStorage.removeItem(key);
          localStorage.removeItem(sumKey);
        } else if (cNameLower.includes('foundrie') && (cardsText.includes('guardrails ai') || cardsText.includes('cybersecurity') || cardsText.includes('crowdstrike') || cardsText.includes('firewall'))) {
          console.warn(`[Battlecards] Purging contaminated cybersecurity battlecards from Foundrie AI storage key: ${key}`);
          localStorage.removeItem(key);
          localStorage.removeItem(sumKey);
        } else {
          const sum = localStorage.getItem(sumKey) || null;
          return { cards: parsed, marketSummary: sum };
        }
      }
    }
  } catch (e) {
    console.warn("[Battlecards] Error reading company battlecards storage:", e);
  }

  // 2. Check legacy un-scoped storage for migration
  try {
    const legacyRaw = localStorage.getItem('rm_battlecards_history') || localStorage.getItem('cc_battlecards_history');
    if (legacyRaw) {
      const legacyParsed: BattlecardData[] = JSON.parse(legacyRaw);
      if (Array.isArray(legacyParsed) && legacyParsed.length > 0) {
        const legacyText = JSON.stringify(legacyParsed).toLowerCase();
        const legacyMentionsEarthapro = legacyText.includes('eartha');

        // If the legacy cards were generated for Earthapro
        if (legacyMentionsEarthapro) {
          if (isEarthapro) {
            // Persist to Earthapro's key
            localStorage.setItem(key, JSON.stringify(legacyParsed));
            const legacySummary = localStorage.getItem('rm_battlecards_market_summary') || localStorage.getItem('cc_battlecards_market_summary');
            if (legacySummary) {
              localStorage.setItem(sumKey, legacySummary);
            }
            return { cards: legacyParsed, marketSummary: legacySummary };
          }
          // If the current company is NOT Earthapro (e.g. Foundrie AI), DO NOT load Earthapro cards!
          return { cards: [], marketSummary: null };
        }

        // If company is Apex AI (the initial template company)
        if (cNameLower.includes('apex')) {
          localStorage.setItem(key, JSON.stringify(legacyParsed));
          return { cards: legacyParsed, marketSummary: null };
        }

        // If legacy cards mention this company specifically
        if (cNameLower && legacyText.includes(cNameLower)) {
          localStorage.setItem(key, JSON.stringify(legacyParsed));
          const legacySummary = localStorage.getItem('rm_battlecards_market_summary') || localStorage.getItem('cc_battlecards_market_summary');
          if (legacySummary) {
            localStorage.setItem(sumKey, legacySummary);
          }
          return { cards: legacyParsed, marketSummary: legacySummary };
        }
      }
    }
  } catch (e) {
    console.warn("[Battlecards] Legacy migration check error:", e);
  }

  // 3. If default template company (Apex AI / demo-company-1) and no cards yet, provide initial template
  if (companyId === 'demo-company-1' || companyId === 'company-apex-demo' || cNameLower.includes('apex')) {
    return {
      cards: [DEFAULT_APEX_GUARDRAILS_CARD],
      marketSummary: null
    };
  }

  // For any new profile like "Foundrie AI", return clean empty state so they can generate their own
  return { cards: [], marketSummary: null };
}

export async function fetchCompanyBattlecardsFromFirestore(
  companyId: string
): Promise<{ cards: BattlecardData[]; marketSummary: string | null } | null> {
  if (typeof window === 'undefined' || !companyId || !db) return null;
  try {
    const snap = await getDoc(doc(db, 'companies', companyId, 'intelligence', 'battlecards'));
    if (snap.exists()) {
      const data = snap.data();
      if (Array.isArray(data?.cards)) {
        return {
          cards: data.cards,
          marketSummary: data.marketSummary || null
        };
      }
    }
  } catch (err) {
    console.warn("[Battlecards] Could not fetch battlecards from Firestore:", err);
  }
  return null;
}

export async function saveCompanyBattlecards(
  companyId: string | null | undefined,
  cards: BattlecardData[],
  marketSummary?: string | null
): Promise<void> {
  if (typeof window === 'undefined') return;

  const key = getCompanyBattlecardsStorageKey(companyId);
  const sumKey = getCompanyMarketSummaryStorageKey(companyId);

  try {
    localStorage.setItem(key, JSON.stringify(cards));
    if (marketSummary !== undefined) {
      if (marketSummary) {
        localStorage.setItem(sumKey, marketSummary);
      } else {
        localStorage.removeItem(sumKey);
      }
    }
  } catch (e) {
    console.warn("[Battlecards] Could not write battlecards to local storage:", e);
  }

  // Sync to Firestore if authenticated & online
  if (companyId && db) {
    try {
      await setDoc(doc(db, 'companies', companyId, 'intelligence', 'battlecards'), {
        cards: JSON.parse(JSON.stringify(cards)),
        marketSummary: marketSummary || null,
        updatedAt: new Date().toISOString()
      }, { merge: true });
    } catch (e) {
      console.warn("[Battlecards] Could not sync battlecards to Firestore:", e);
    }
  }
}

export function clearCompanyBattlecards(companyId?: string | null): void {
  if (typeof window === 'undefined') return;

  const key = getCompanyBattlecardsStorageKey(companyId);
  const sumKey = getCompanyMarketSummaryStorageKey(companyId);

  try {
    localStorage.setItem(key, JSON.stringify([]));
    localStorage.removeItem(sumKey);
  } catch (e) {
    console.warn("[Battlecards] Could not clear battlecards storage:", e);
  }

  if (companyId && db) {
    try {
      setDoc(doc(db, 'companies', companyId, 'intelligence', 'battlecards'), {
        cards: [],
        marketSummary: null,
        clearedAt: new Date().toISOString()
      }, { merge: true }).catch(() => {});
    } catch (e) {}
  }
}
