import dns from "node:dns/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export type WebsiteAuditStatus =
  | "live"
  | "live_waf"
  | "parked"
  | "dead"
  | "missing_url"
  | "fabricated";

export interface InvestorAuditInput {
  id: string;
  canonicalName: string;
  website?: string;
  headquarters?: string;
  addedAt?: string;
  partners?: Array<{ name?: string; linkedInUrl?: string }>;
}

export interface InvestorAuditResult {
  id: string;
  canonicalName: string;
  website: string;
  status: WebsiteAuditStatus;
  httpCode: number;
  finalUrl: string;
  pageTitle: string;
  reason: string;
  suggestedWebsite?: string;
}

const FABRICATED_TIMESTAMPS = new Set([
  "2026-10-17T17:53:44.295Z",
  "2026-10-17T18:16:24.356Z",
  "2026-10-17T19:00:16.511Z",
  "2026-10-17T19:08:44.162Z",
]);

const PARKED_PATTERNS: Array<{ rx: RegExp; label: string }> = [
  { rx: /hugedomains\.com|sedoparking|dan\.com\/buy-domain|afternic\.com|bodis\.com|parkingcrew|buydomains\.com|domainmarket\.com/i, label: "Domain broker / parked landing page" },
  { rx: /domain\s+is\s+for\s+sale|buy\s+this\s+domain|inquire\s+about\s+this\s+domain/i, label: "Domain listed for sale" },
  { rx: /this\s+domain\s+(has\s+expired|may\s+be\s+for\s+sale|is\s+parked)/i, label: "Expired or parked domain" },
  { rx: /squarespace\s*-\s*website\s+expired/i, label: "Expired Squarespace website" },
  { rx: /account\s+suspended|this\s+web\s+page\s+is\s+parked|godaddy\.com\/domainsearch/i, label: "Suspended or parked hosting page" },
];

function extractTitle(html: string): string {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!m || !m[1]) return "";
  return m[1]
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

function isFabricatedRecord(inv: InvestorAuditInput): string | null {
  if (inv.addedAt && FABRICATED_TIMESTAMPS.has(inv.addedAt)) {
    return "Matches retired synthetic batch creation timestamp";
  }
  if (
    Array.isArray(inv.partners) &&
    inv.partners.length > 0 &&
    inv.partners.every(
      (p) =>
        typeof p?.linkedInUrl === "string" &&
        p.linkedInUrl.includes("linkedin.com/search/results/all/?keywords=")
    )
  ) {
    return "Contains synthetic LinkedIn search-URL partner fingerprint";
  }
  return null;
}

async function fetchUrlFast(
  url: string,
  timeoutMs = 4500
): Promise<{ ok: boolean; code: number; finalUrl: string; html: string; err?: string }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    const html = resp.ok ? (await resp.text()).slice(0, 6000) : "";
    return { ok: true, code: resp.status, finalUrl: resp.url || url, html };
  } catch (e: any) {
    return {
      ok: false,
      code: 0,
      finalUrl: url,
      html: "",
      err: String(e?.cause?.code || e?.name || e?.message || "FETCH_ERROR"),
    };
  } finally {
    clearTimeout(timer);
  }
}

async function curlFallback(
  url: string,
  timeoutSec = 5
): Promise<{ ok: boolean; code: number; finalUrl: string; html: string; err?: string }> {
  try {
    const { stdout } = await execFileAsync("curl", [
      "-sS",
      "-L",
      "--max-time",
      String(timeoutSec),
      "-A",
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
      "-w",
      "\n__AUDIT_CODE:%{http_code}__AUDIT_URL:%{url_effective}__",
      url,
    ], { maxBuffer: 1024 * 1024 });
    const marker = stdout.match(/__AUDIT_CODE:(\d+)__AUDIT_URL:(.*?)__/);
    const code = marker ? Number(marker[1]) : 0;
    const finalUrl = marker?.[2] || url;
    const html = stdout.slice(0, 6000);
    return { ok: code > 0, code, finalUrl, html };
  } catch (e: any) {
    return {
      ok: false,
      code: 0,
      finalUrl: url,
      html: "",
      err: String(e?.stderr || e?.message || "CURL_ERROR").slice(0, 100),
    };
  }
}

function classifyHttpSuccess(
  inv: InvestorAuditInput,
  originalUrl: string,
  res: { code: number; finalUrl: string; html: string },
  suggestedWebsite?: string
): InvestorAuditResult {
  const title = extractTitle(res.html);
  const combined = `${res.finalUrl} ${title} ${res.html}`;

  for (const { rx, label } of PARKED_PATTERNS) {
    if (rx.test(combined)) {
      return {
        id: inv.id,
        canonicalName: inv.canonicalName,
        website: originalUrl,
        status: "parked",
        httpCode: res.code,
        finalUrl: res.finalUrl,
        pageTitle: title,
        reason: label,
      };
    }
  }

  if (res.code === 404 || res.code === 410 || (res.code >= 500 && res.code !== 503 && res.code !== 520)) {
    return {
      id: inv.id,
      canonicalName: inv.canonicalName,
      website: originalUrl,
      status: "dead",
      httpCode: res.code,
      finalUrl: res.finalUrl,
      pageTitle: title,
      reason: `HTTP ${res.code} error`,
    };
  }

  const isWaf = res.code === 401 || res.code === 403 || res.code === 405 || res.code === 406 || res.code === 429 || res.code === 503;
  return {
    id: inv.id,
    canonicalName: inv.canonicalName,
    website: originalUrl,
    status: isWaf ? "live_waf" : "live",
    httpCode: res.code,
    finalUrl: res.finalUrl,
    pageTitle: title,
    reason: isWaf
      ? `Live site behind firewall/bot protection (HTTP ${res.code})`
      : suggestedWebsite
        ? `Live via alternate host (${suggestedWebsite})`
        : `Verified live website (HTTP ${res.code})`,
    ...(suggestedWebsite ? { suggestedWebsite } : {}),
  };
}

export async function auditSingleInvestorWebsite(inv: InvestorAuditInput): Promise<InvestorAuditResult> {
  const fabricatedReason = isFabricatedRecord(inv);
  if (fabricatedReason) {
    return {
      id: inv.id,
      canonicalName: inv.canonicalName,
      website: inv.website || "",
      status: "fabricated",
      httpCode: 0,
      finalUrl: "",
      pageTitle: "",
      reason: fabricatedReason,
    };
  }

  const rawUrl = (inv.website || "").trim();
  if (!rawUrl) {
    return {
      id: inv.id,
      canonicalName: inv.canonicalName,
      website: "",
      status: "missing_url",
      httpCode: 0,
      finalUrl: "",
      pageTitle: "",
      reason: "No website URL on record",
    };
  }

  let normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  let host = "";
  try {
    const parsed = new URL(normalizedUrl);
    host = parsed.hostname.toLowerCase();
    if (!host || !host.includes(".")) throw new Error("Invalid domain");
  } catch {
    return {
      id: inv.id,
      canonicalName: inv.canonicalName,
      website: rawUrl,
      status: "dead",
      httpCode: 0,
      finalUrl: "",
      pageTitle: "",
      reason: "Malformed website URL",
    };
  }

  // Step 1: DNS verification (with www/apex fallback)
  let workingUrl = normalizedUrl;
  let suggestedWebsite: string | undefined;
  try {
    await dns.lookup(host);
  } catch {
    const altHost = host.startsWith("www.") ? host.slice(4) : `www.${host}`;
    try {
      await dns.lookup(altHost);
      workingUrl = normalizedUrl.replace(host, altHost);
      suggestedWebsite = workingUrl;
    } catch {
      return {
        id: inv.id,
        canonicalName: inv.canonicalName,
        website: rawUrl,
        status: "dead",
        httpCode: 0,
        finalUrl: "",
        pageTitle: "",
        reason: `DNS lookup failed (${host} does not resolve)`,
      };
    }
  }

  // Step 2: Live HTTP/HTTPS reachability
  const isReachable = (r: { ok: boolean; code: number }) =>
    r.ok && r.code >= 200 && r.code < 500 && r.code !== 404 && r.code !== 410;

  let res = await fetchUrlFast(workingUrl, 4500);
  if (isReachable(res)) {
    return classifyHttpSuccess(inv, rawUrl, res, suggestedWebsite);
  }

  // Try toggling www. vs apex
  const altUrl = workingUrl.includes("://www.")
    ? workingUrl.replace("://www.", "://")
    : workingUrl.replace("://", "://www.");
  const altRes = await fetchUrlFast(altUrl, 3500);
  if (isReachable(altRes)) {
    return classifyHttpSuccess(inv, rawUrl, altRes, altUrl);
  }

  // Fallback to curl for Cloudflare/Akamai TLS-fingerprint-sensitive institutional sites
  const curlRes = await curlFallback(workingUrl, 5);
  if (isReachable(curlRes)) {
    return classifyHttpSuccess(inv, rawUrl, curlRes, suggestedWebsite);
  }

  if (altUrl !== workingUrl) {
    const curlAlt = await curlFallback(altUrl, 4);
    if (isReachable(curlAlt)) {
      return classifyHttpSuccess(inv, rawUrl, curlAlt, altUrl);
    }
  }

  // Final classification if HTTP returned 404/410/5xx
  if (res.ok && res.code > 0) {
    return classifyHttpSuccess(inv, rawUrl, res);
  }

  return {
    id: inv.id,
    canonicalName: inv.canonicalName,
    website: rawUrl,
    status: "dead",
    httpCode: curlRes.code || res.code || 0,
    finalUrl: curlRes.finalUrl || res.finalUrl || rawUrl,
    pageTitle: "",
    reason: `Unreachable (${res.err || curlRes.err || "Connection failed / timeout"})`,
  };
}

export async function auditInvestorWebsiteBatch(
  investors: InvestorAuditInput[],
  concurrency = 25
): Promise<InvestorAuditResult[]> {
  const results: InvestorAuditResult[] = new Array(investors.length);
  let cursor = 0;

  async function worker() {
    while (cursor < investors.length) {
      const idx = cursor++;
      results[idx] = await auditSingleInvestorWebsite(investors[idx]);
    }
  }

  const workerCount = Math.min(concurrency, Math.max(1, investors.length));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
}
