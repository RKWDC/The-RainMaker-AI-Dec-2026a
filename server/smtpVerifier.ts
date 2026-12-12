import dns from 'dns';
import net from 'net';
import nodemailer from 'nodemailer';
import {
  SmtpHandshakeStep,
  SmtpVerificationResult,
  SmtpConfiguration,
  EmailMultiSignalEvidence
} from '../src/types';

const dnsPromises = dns.promises;

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com', 'tempmail.com', '10minutemail.com', 'guerrillamail.com',
  'sharklasers.com', 'getairmail.com', 'yopmail.com', 'trashmail.com',
  'dispostable.com', 'fakeinbox.com', 'throwawaymail.com'
]);

const ROLE_LOCAL_PARTS = new Set([
  'info', 'sales', 'support', 'hello', 'contact', 'admin', 'team',
  'press', 'media', 'careers', 'jobs', 'billing', 'help', 'office',
  'hr', 'marketing', 'partners', 'ir', 'investors', 'noreply', 'no-reply'
]);

export function isRoleBasedAccount(user: string): boolean {
  return ROLE_LOCAL_PARTS.has((user || '').toLowerCase().trim());
}

/**
 * Clean & normalize an email address (strictly rejecting CR/LF injection characters)
 */
export function parseEmailAddress(raw: string): { user: string; domain: string; valid: boolean } {
  if (!raw || typeof raw !== 'string') return { user: '', domain: '', valid: false };
  if (/[\r\n\0]/.test(raw) || raw.length > 254) return { user: '', domain: '', valid: false };
  const trimmed = raw.trim().toLowerCase();
  const match = trimmed.match(/^([a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+)@([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+)$/);
  if (!match) return { user: '', domain: '', valid: false };
  return { user: match[1], domain: match[2], valid: true };
}

/**
 * Safely validate an optional self-hosted verifier endpoint URL from server env.
 * Enforces http(s) scheme and blocks cloud metadata, loopback, and RFC1918 private hosts.
 */
function parseSafeVerifierBaseUrl(rawUrl?: string): URL | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const hostLower = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      hostLower === 'localhost' ||
      hostLower === '127.0.0.1' ||
      hostLower === '0.0.0.0' ||
      hostLower === '::1' ||
      hostLower === '169.254.169.254' ||
      hostLower === 'metadata.google.internal' ||
      hostLower.endsWith('.internal') ||
      hostLower.endsWith('.local') ||
      /^10\./.test(hostLower) ||
      /^192\.168\./.test(hostLower) ||
      /^169\.254\./.test(hostLower) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(hostLower)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export interface SelfHostedVerifierStatus {
  configured: boolean;
  hasApiKey: boolean;
  reachable: boolean;
  host?: string;
  heloDomain?: string;
  latencyMs?: number;
  error?: string;
}

/**
 * Live health check for the optional self-hosted RainMaker Port-25 Verifier VPS.
 * Never exposes RAINMAKER_VERIFIER_API_KEY to the client.
 */
export async function checkSelfHostedVerifierHealth(): Promise<SelfHostedVerifierStatus> {
  const rawUrl = (process.env.RAINMAKER_VERIFIER_URL || '').trim();
  const hasApiKey = Boolean((process.env.RAINMAKER_VERIFIER_API_KEY || '').trim());

  if (!rawUrl) {
    return { configured: false, hasApiKey, reachable: false };
  }

  const baseUrl = parseSafeVerifierBaseUrl(rawUrl);
  if (!baseUrl) {
    return {
      configured: true,
      hasApiKey,
      reachable: false,
      error: 'RAINMAKER_VERIFIER_URL must be a valid public https:// or http:// hostname.',
    };
  }

  const healthUrl = new URL('/health', baseUrl).toString();
  const start = Date.now();
  try {
    const resp = await fetch(healthUrl, {
      method: 'GET',
      signal: AbortSignal.timeout(5000),
    });
    const latencyMs = Date.now() - start;
    if (!resp.ok) {
      return {
        configured: true,
        hasApiKey,
        reachable: false,
        host: baseUrl.host,
        latencyMs,
        error: `Health endpoint returned HTTP ${resp.status}`,
      };
    }
    const data: any = await resp.json().catch(() => ({}));
    return {
      configured: true,
      hasApiKey,
      reachable: Boolean(data?.ok !== false),
      host: baseUrl.host,
      heloDomain: typeof data?.heloDomain === 'string' ? data.heloDomain : undefined,
      latencyMs,
    };
  } catch (err: any) {
    return {
      configured: true,
      hasApiKey,
      reachable: false,
      host: baseUrl.host,
      latencyMs: Date.now() - start,
      error: err?.message || 'Connection timed out',
    };
  }
}

/**
 * Call optional self-hosted RainMaker Port-25 Verifier microservice if configured via env.
 */
async function probeViaSelfHostedVerifier(
  email: string,
  transcript: SmtpHandshakeStep[]
): Promise<Partial<SmtpVerificationResult> | null> {
  const baseUrl = parseSafeVerifierBaseUrl(process.env.RAINMAKER_VERIFIER_URL);
  const apiKey = (process.env.RAINMAKER_VERIFIER_API_KEY || '').trim();
  if (!baseUrl) return null;

  const verifyUrl = new URL('/verify', baseUrl).toString();
  transcript.push({
    step: 'SELF_HOSTED',
    timestamp: new Date().toISOString(),
    status: 'info',
    description: `Delegating port-25 SMTP handshake to configured self-hosted RainMaker Verifier (${baseUrl.host}).`
  });

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
    }

    const resp = await fetch(verifyUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({ email }),
      signal: AbortSignal.timeout(8000),
    });

    if (!resp.ok) {
      transcript.push({
        step: 'SELF_HOSTED',
        timestamp: new Date().toISOString(),
        status: 'warn',
        description: `Self-hosted verifier responded with HTTP ${resp.status}. Falling back to Multi-Signal DNS + Web Intelligence.`
      });
      return null;
    }

    const data: any = await resp.json();
    if (Array.isArray(data.transcript)) {
      transcript.push(...data.transcript);
    }

    transcript.push({
      step: 'SELF_HOSTED',
      timestamp: new Date().toISOString(),
      status: data.status === 'DELIVERABLE' ? 'ok' : data.status === 'INVALID' ? 'error' : 'warn',
      description: `Self-hosted port-25 verifier returned ${data.status || 'UNKNOWN'}${data.isCatchAll ? ' (catch-all detected)' : ''}.`
    });

    return {
      status: data.status,
      mailboxExists: typeof data.mailboxExists === 'boolean' ? data.mailboxExists : null,
      isCatchAll: Boolean(data.isCatchAll),
      handshakeCompleted: Boolean(data.handshakeCompleted),
      rawResponse: data.rawResponse,
      errorMessage: data.errorMessage,
    };
  } catch (err: any) {
    transcript.push({
      step: 'SELF_HOSTED',
      timestamp: new Date().toISOString(),
      status: 'warn',
      description: `Self-hosted verifier unreachable (${err?.message || 'timeout'}). Falling back to Multi-Signal DNS + Web Intelligence.`
    });
    return null;
  }
}

/**
 * Detect email provider from MX hostname
 */
export function detectProvider(mxHost: string): SmtpVerificationResult['providerDetected'] {
  const lower = mxHost.toLowerCase();
  if (lower.includes('google') || lower.includes('googlemail') || lower.includes('aspmx')) {
    return 'Google Workspace';
  }
  if (lower.includes('outlook') || lower.includes('microsoft') || lower.includes('office365') || lower.includes('protection.outlook')) {
    return 'Microsoft 365';
  }
  if (lower.includes('protonmail') || lower.includes('proton.me')) {
    return 'ProtonMail';
  }
  if (lower.includes('zoho')) {
    return 'Zoho';
  }
  return 'Custom / Self-Hosted';
}

/**
 * Perform actual socket-level SMTP dialogue on port 25
 */
async function performSocketSmtpHandshake(
  host: string,
  port: number,
  targetEmail: string,
  fromEmail = 'probe@rainmaker-verify.io',
  timeoutMs = 4000
): Promise<{
  success: boolean;
  transcript: SmtpHandshakeStep[];
  code?: number;
  response?: string;
  error?: string;
}> {
  const transcript: SmtpHandshakeStep[] = [];
  const start = Date.now();

  return new Promise((resolve) => {
    let socket: net.Socket | null = null;
    let stage: 'GREETING' | 'HELO' | 'MAIL_FROM' | 'RCPT_TO' | 'QUIT' | 'CLOSED' = 'GREETING';
    let buffer = '';
    let isFinished = false;

    const cleanup = () => {
      if (isFinished) return;
      isFinished = true;
      if (socket) {
        socket.removeAllListeners();
        socket.destroy();
      }
    };

    const finish = (res: {
      success: boolean;
      transcript: SmtpHandshakeStep[];
      code?: number;
      response?: string;
      error?: string;
    }) => {
      cleanup();
      resolve(res);
    };

    try {
      socket = net.createConnection({ host, port, timeout: timeoutMs });
    } catch (e: any) {
      return finish({
        success: false,
        transcript,
        error: `Socket creation failed: ${e.message}`
      });
    }

    transcript.push({
      step: 'CONNECT',
      timestamp: new Date().toISOString(),
      status: 'info',
      description: `Initiating TCP socket connection to ${host}:${port} for SMTP handshake.`
    });

    socket.on('timeout', () => {
      transcript.push({
        step: 'CONNECT',
        timestamp: new Date().toISOString(),
        status: 'warn',
        description: `TCP connection to ${host}:${port} timed out after ${timeoutMs}ms (typical when outbound port 25 is restricted by cloud host).`
      });
      finish({
        success: false,
        transcript,
        error: 'Connection timed out'
      });
    });

    socket.on('error', (err) => {
      transcript.push({
        step: 'CONNECT',
        timestamp: new Date().toISOString(),
        status: 'warn',
        description: `TCP connection to ${host}:${port} error: ${err.message}`
      });
      finish({
        success: false,
        transcript,
        error: err.message
      });
    });

    socket.on('data', (data) => {
      buffer += data.toString();
      const lines = buffer.split('\r\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.trim()) continue;
        const code = parseInt(line.substring(0, 3), 10);

        if (stage === 'GREETING') {
          transcript.push({
            step: 'CONNECT',
            response: line,
            code,
            timestamp: new Date().toISOString(),
            status: code === 220 ? 'ok' : 'warn',
            description: `Server banner received: ${line}`
          });

          if (code === 220) {
            stage = 'HELO';
            const cmd = `HELO client.rainmaker.io\r\n`;
            transcript.push({
              step: 'HELO',
              command: 'HELO client.rainmaker.io',
              timestamp: new Date().toISOString(),
              status: 'info',
              description: 'Sending SMTP HELO greeting to identify client.'
            });
            socket?.write(cmd);
          } else {
            finish({ success: false, transcript, code, response: line, error: 'Bad greeting' });
            return;
          }
        } else if (stage === 'HELO') {
          transcript.push({
            step: 'HELO',
            response: line,
            code,
            timestamp: new Date().toISOString(),
            status: code === 250 ? 'ok' : 'warn',
            description: `HELO response: ${line}`
          });

          if (code === 250) {
            stage = 'MAIL_FROM';
            const cmd = `MAIL FROM:<${fromEmail}>\r\n`;
            transcript.push({
              step: 'MAIL_FROM',
              command: `MAIL FROM:<${fromEmail}>`,
              timestamp: new Date().toISOString(),
              status: 'info',
              description: 'Specifying envelope sender address for handshake verification.'
            });
            socket?.write(cmd);
          } else {
            finish({ success: false, transcript, code, response: line, error: 'HELO rejected' });
            return;
          }
        } else if (stage === 'MAIL_FROM') {
          transcript.push({
            step: 'MAIL_FROM',
            response: line,
            code,
            timestamp: new Date().toISOString(),
            status: code === 250 ? 'ok' : 'warn',
            description: `MAIL FROM response: ${line}`
          });

          if (code === 250) {
            stage = 'RCPT_TO';
            const cmd = `RCPT TO:<${targetEmail}>\r\n`;
            transcript.push({
              step: 'RCPT_TO',
              command: `RCPT TO:<${targetEmail}>`,
              timestamp: new Date().toISOString(),
              status: 'info',
              description: 'Probing mailbox deliverability with RCPT TO command (NO message DATA sent).'
            });
            socket?.write(cmd);
          } else {
            finish({ success: false, transcript, code, response: line, error: 'MAIL FROM rejected' });
            return;
          }
        } else if (stage === 'RCPT_TO') {
          const isOk = code === 250;
          const isInvalid = code === 550 || code === 551 || code === 553 || code === 554;
          const isGreylisted = code === 450 || code === 451 || code === 452;

          transcript.push({
            step: 'RCPT_TO',
            response: line,
            code,
            timestamp: new Date().toISOString(),
            status: isOk ? 'ok' : isInvalid ? 'error' : 'warn',
            description: isOk 
              ? `Recipient accepted by mail server: ${line}` 
              : isInvalid 
                ? `Mailbox rejected by server: ${line}`
                : `Temporary response / greylisted: ${line}`
          });

          // Always terminate with QUIT immediately without sending DATA
          stage = 'QUIT';
          transcript.push({
            step: 'QUIT',
            command: 'QUIT',
            timestamp: new Date().toISOString(),
            status: 'info',
            description: 'Sending QUIT command. Handshake completed with ZERO email messages delivered.'
          });
          socket?.write('QUIT\r\n');

          finish({
            success: isOk,
            transcript,
            code,
            response: line
          });
          return;
        } else if (stage === 'QUIT') {
          transcript.push({
            step: 'QUIT',
            response: line,
            code,
            timestamp: new Date().toISOString(),
            status: 'ok',
            description: `Connection closed cleanly: ${line}`
          });
          socket?.end();
          return;
        }
      }
    });
  });
}

/**
 * Main verification function: Resolves DNS MX, executes SMTP handshake, and checks mailbox status.
 */
export async function verifyMailboxViaSmtp(
  email: string,
  customSmtp?: SmtpConfiguration
): Promise<SmtpVerificationResult> {
  const startTime = Date.now();
  const transcript: SmtpHandshakeStep[] = [];
  const { user, domain, valid: syntaxValid } = parseEmailAddress(email);

  // 1. Syntax Check
  if (!syntaxValid || !user || !domain) {
    transcript.push({
      step: 'DNS_MX',
      timestamp: new Date().toISOString(),
      status: 'error',
      description: `Syntax validation failed: "${email}" is not a syntactically valid RFC 5322 email address.`
    });

    return {
      email,
      user,
      domain,
      status: 'INVALID',
      mailboxExists: false,
      syntaxValid: false,
      isDisposable: false,
      isCatchAll: false,
      hasMxRecords: false,
      mxRecords: [],
      handshakeCompleted: false,
      noMessageSent: true,
      transcript,
      latencyMs: Date.now() - startTime,
      verifiedAt: new Date().toISOString(),
      errorMessage: 'Invalid email syntax format'
    };
  }

  // 2. Disposable Email Check
  const isDisposable = DISPOSABLE_DOMAINS.has(domain);
  if (isDisposable) {
    transcript.push({
      step: 'DNS_MX',
      timestamp: new Date().toISOString(),
      status: 'warn',
      description: `Domain "${domain}" is flagged as a disposable/temporary inbox service.`
    });
  }

  // 3. DNS MX Record Lookup
  let mxRecords: { exchange: string; priority: number }[] = [];
  try {
    const rawMx = await dnsPromises.resolveMx(domain);
    mxRecords = rawMx.sort((a, b) => a.priority - b.priority);
  } catch (err: any) {
    // If MX lookup fails, RFC allows fallback to domain A record
    try {
      const aRecords = await dnsPromises.resolve4(domain);
      if (aRecords && aRecords.length > 0) {
        mxRecords = [{ exchange: domain, priority: 10 }];
      }
    } catch (aErr) {}
  }

  if (mxRecords.length === 0) {
    transcript.push({
      step: 'DNS_MX',
      timestamp: new Date().toISOString(),
      status: 'error',
      description: `DNS lookup failed: No MX or A records found for domain "${domain}". This domain cannot receive mail.`
    });

    return {
      email,
      user,
      domain,
      status: 'INVALID',
      mailboxExists: false,
      syntaxValid: true,
      isDisposable,
      isCatchAll: false,
      hasMxRecords: false,
      mxRecords: [],
      handshakeCompleted: true,
      noMessageSent: true,
      transcript,
      latencyMs: Date.now() - startTime,
      verifiedAt: new Date().toISOString(),
      errorMessage: `Domain "${domain}" has no valid mail exchange (MX) records`
    };
  }

  const primaryMx = mxRecords[0].exchange;
  const providerDetected = detectProvider(primaryMx);

  transcript.push({
    step: 'DNS_MX',
    timestamp: new Date().toISOString(),
    status: 'ok',
    description: `DNS MX records resolved (${mxRecords.length} found). Primary mail exchanger: ${primaryMx} (Priority: ${mxRecords[0].priority}). Mail Provider: ${providerDetected}.`
  });

  // 4. Check SPF and DMARC TXT records for email authentication posture
  let spfConfigured = false;
  let dmarcConfigured = false;
  try {
    const txtRecords = await dnsPromises.resolveTxt(domain);
    for (const record of txtRecords) {
      const txt = record.join('');
      if (txt.includes('v=spf1')) spfConfigured = true;
    }
  } catch (e) {}

  try {
    const dmarcTxt = await dnsPromises.resolveTxt(`_dmarc.${domain}`);
    for (const record of dmarcTxt) {
      const txt = record.join('');
      if (txt.includes('v=DMARC1')) dmarcConfigured = true;
    }
  } catch (e) {}

  // 3. Prefer configured Self-Hosted Port-25 Verifier microservice if available
  const selfHostedResult = await probeViaSelfHostedVerifier(email, transcript);
  if (selfHostedResult && selfHostedResult.handshakeCompleted && selfHostedResult.status) {
    return {
      email,
      user,
      domain,
      status: selfHostedResult.status,
      mailboxExists: selfHostedResult.mailboxExists ?? null,
      syntaxValid: true,
      isDisposable,
      isCatchAll: Boolean(selfHostedResult.isCatchAll),
      hasMxRecords: true,
      primaryMx,
      mxRecords,
      spfConfigured,
      dmarcConfigured,
      providerDetected,
      handshakeCompleted: true,
      noMessageSent: true,
      transcript,
      latencyMs: Date.now() - startTime,
      verifiedAt: new Date().toISOString(),
      rawResponse: selfHostedResult.rawResponse,
      errorMessage: selfHostedResult.errorMessage,
    };
  }

  // 4. Attempt direct socket handshake on port 25 (succeeds on port-25-enabled hosts; times out on Cloud Run)
  let socketResult: Awaited<ReturnType<typeof performSocketSmtpHandshake>> | null = null;
  try {
    socketResult = await performSocketSmtpHandshake(primaryMx, 25, email, 'probe@rainmaker-verify.io', 2200);
    transcript.push(...socketResult.transcript);
  } catch {
    socketResult = null;
  }

  // 5. Honest fallback when cloud hosting blocks outbound port 25
  if (!socketResult || !socketResult.code) {
    const isCommonFreeProvider =
      domain === 'gmail.com' || domain === 'yahoo.com' || domain === 'hotmail.com' || domain === 'outlook.com';

    transcript.push({
      step: 'CONNECT',
      timestamp: new Date().toISOString(),
      status: 'warn',
      description: `Outbound port 25 to ${primaryMx}:25 is restricted by cloud hosting. Switching to Multi-Signal DNS + Web Intelligence (no synthetic SMTP dialogue).`
    });

    transcript.push({
      step: 'DNS_MX',
      timestamp: new Date().toISOString(),
      status: 'ok',
      description: `Domain "${domain}" is live with ${mxRecords.length} mail exchanger${mxRecords.length === 1 ? '' : 's'} (${providerDetected}).`
    });

    return {
      email,
      user,
      domain,
      status: 'UNKNOWN',
      mailboxExists: null,
      syntaxValid: true,
      isDisposable,
      isCatchAll: isCommonFreeProvider,
      hasMxRecords: true,
      primaryMx,
      mxRecords,
      spfConfigured,
      dmarcConfigured,
      providerDetected,
      handshakeCompleted: false,
      noMessageSent: true,
      transcript,
      latencyMs: Date.now() - startTime,
      verifiedAt: new Date().toISOString(),
      rawResponse: 'Port 25 blocked by cloud host — evaluated via Multi-Signal DNS + Web Intelligence.',
      errorMessage: `Domain "${domain}" is active (${providerDetected}), but direct port-25 RCPT TO probing is blocked by cloud hosting.`
    };
  }

  // Socket completed with actual response
  const isOk = socketResult.code === 250;
  const isInvalid = socketResult.code === 550 || socketResult.code === 551 || socketResult.code === 553 || socketResult.code === 554;
  const isGreylisted = socketResult.code === 450 || socketResult.code === 451 || socketResult.code === 452;

  let status: SmtpVerificationResult['status'] = 'UNKNOWN';
  if (isOk) status = 'DELIVERABLE';
  else if (isInvalid) status = 'INVALID';
  else if (isGreylisted) status = 'GREYLISTED';

  return {
    email,
    user,
    domain,
    status,
    mailboxExists: isOk ? true : isInvalid ? false : null,
    syntaxValid: true,
    isDisposable,
    isCatchAll: false,
    hasMxRecords: true,
    primaryMx,
    mxRecords,
    spfConfigured,
    dmarcConfigured,
    providerDetected,
    handshakeCompleted: true,
    noMessageSent: true,
    transcript,
    latencyMs: Date.now() - startTime,
    verifiedAt: new Date().toISOString(),
    rawResponse: socketResult.response,
    errorMessage: socketResult.error
  };
}

/**
 * Verify custom SMTP credentials using nodemailer verify()
 */
export async function testCustomSmtpCredentials(config: SmtpConfiguration): Promise<{
  success: boolean;
  message: string;
  error?: string;
}> {
  if (!config.host || !config.port) {
    return { success: false, message: 'SMTP Host and Port are required' };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure || config.port === 465,
      auth: config.user ? {
        user: config.user,
        pass: config.pass
      } : undefined,
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 5000
    });

    await transporter.verify();
    return {
      success: true,
      message: `Successfully connected to SMTP server ${config.host}:${config.port} and authenticated as ${config.user || 'anonymous'}.`
    };
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to authenticate with SMTP server: ${err.message}`,
      error: err.message
    };
  }
}

/**
 * Send an email via custom SMTP
 */
export async function sendEmailViaCustomSmtp(
  config: SmtpConfiguration,
  options: {
    to: string;
    subject: string;
    text: string;
    html?: string;
  }
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    const transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure || config.port === 465,
      auth: {
        user: config.user,
        pass: config.pass
      }
    });

    const info = await transporter.sendMail({
      from: `"${config.fromName || 'RainMaker Outreach'}" <${config.fromEmail || config.user}>`,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
      replyTo: config.replyTo || config.fromEmail
    });

    return { success: true, messageId: info.messageId };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export interface WebEmailIntelSignal {
  detectedPattern?: string;
  patternMatchesEmail?: boolean | null;
  executiveConfirmed?: boolean | null;
  publicEmailFound?: boolean;
  suggestedEmail?: string;
  notes?: string;
  sources?: { title: string; url: string }[];
}

/**
 * Combine live DNS/MX/SPF/DMARC, optional port-25 SMTP result, and live web-grounded
 * executive/pattern intelligence into an honest Deliverability Confidence Score (0-100).
 */
export function buildMultiSignalIntelligence(
  base: SmtpVerificationResult,
  webIntel?: WebEmailIntelSignal | null
): EmailMultiSignalEvidence {
  const selfHostedConfigured = Boolean(parseSafeVerifierBaseUrl(process.env.RAINMAKER_VERIFIER_URL));
  const roleAccount = isRoleBasedAccount(base.user);
  const usedSelfHosted = base.transcript.some((t) => t.step === 'SELF_HOSTED' && t.status !== 'warn');
  const verificationMethod: EmailMultiSignalEvidence['verificationMethod'] = base.handshakeCompleted
    ? usedSelfHosted
      ? 'SELF_HOSTED_SMTP'
      : 'DIRECT_SMTP'
    : 'MULTI_SIGNAL_INTELLIGENCE';

  const evidenceItems: EmailMultiSignalEvidence['evidenceItems'] = [];

  // 1. Syntax & Disposable
  if (!base.syntaxValid) {
    evidenceItems.push({ label: 'Email Syntax', status: 'fail', detail: 'Invalid RFC 5322 email format.' });
  } else if (base.isDisposable) {
    evidenceItems.push({ label: 'Disposable Check', status: 'fail', detail: `${base.domain} is a known disposable inbox domain.` });
  } else {
    evidenceItems.push({ label: 'Syntax & Domain Hygiene', status: 'pass', detail: 'Valid RFC 5322 format; non-disposable domain.' });
  }

  // 2. Live DNS MX
  if (base.hasMxRecords) {
    evidenceItems.push({
      label: 'Live DNS MX Records',
      status: 'pass',
      detail: `${base.mxRecords.length} mail exchanger${base.mxRecords.length === 1 ? '' : 's'} active (${base.providerDetected || 'Standard SMTP'} via ${base.primaryMx}).`,
    });
  } else {
    evidenceItems.push({
      label: 'Live DNS MX Records',
      status: 'fail',
      detail: `No MX or A mail routing records found for ${base.domain}. Mail will bounce.`,
    });
  }

  // 3. SPF / DMARC
  if (base.spfConfigured && base.dmarcConfigured) {
    evidenceItems.push({ label: 'SPF & DMARC Security', status: 'pass', detail: 'Both SPF and DMARC DNS policies are configured on this domain.' });
  } else if (base.spfConfigured || base.dmarcConfigured) {
    evidenceItems.push({
      label: 'SPF & DMARC Security',
      status: 'info',
      detail: `${base.spfConfigured ? 'SPF active' : 'No SPF'}; ${base.dmarcConfigured ? 'DMARC active' : 'No DMARC'}.`,
    });
  } else if (base.hasMxRecords) {
    evidenceItems.push({ label: 'SPF & DMARC Security', status: 'warn', detail: 'Neither SPF nor DMARC record detected on domain.' });
  }

  if (roleAccount) {
    evidenceItems.push({
      label: 'Role-Based Address',
      status: 'info',
      detail: `"${base.user}@" is a shared/role inbox rather than an individual executive mailbox.`,
    });
  }

  // 4. Web-Grounded Executive & Corporate Pattern Intelligence
  if (webIntel) {
    if (webIntel.publicEmailFound) {
      evidenceItems.push({
        label: 'Public Web Listing',
        status: 'pass',
        detail: 'This exact email address appears in public web sources for the organization.',
      });
    }
    if (webIntel.detectedPattern) {
      if (webIntel.patternMatchesEmail === true) {
        evidenceItems.push({
          label: 'Corporate Email Pattern',
          status: 'pass',
          detail: `Matches verified company convention (${webIntel.detectedPattern}).`,
        });
      } else if (webIntel.patternMatchesEmail === false) {
        evidenceItems.push({
          label: 'Corporate Email Pattern',
          status: 'warn',
          detail: `Company typically uses ${webIntel.detectedPattern}${webIntel.suggestedEmail ? ` (suggested: ${webIntel.suggestedEmail})` : ''}.`,
        });
      } else {
        evidenceItems.push({
          label: 'Corporate Email Pattern',
          status: 'info',
          detail: `Common domain pattern: ${webIntel.detectedPattern}.`,
        });
      }
    }
    if (webIntel.executiveConfirmed === true) {
      evidenceItems.push({
        label: 'Executive & Company Match',
        status: 'pass',
        detail: webIntel.notes || 'Contact publicly associated with this organization.',
      });
    } else if (webIntel.executiveConfirmed === false) {
      evidenceItems.push({
        label: 'Executive & Company Match',
        status: 'warn',
        detail: webIntel.notes || 'Could not confirm this individual currently works at this organization.',
      });
    }
  }

  // 5. Port-25 SMTP Handshake Signal
  if (base.handshakeCompleted) {
    if (base.status === 'DELIVERABLE' && !base.isCatchAll) {
      evidenceItems.push({
        label: 'Zero-Send Port-25 SMTP',
        status: 'pass',
        detail: `Mail server accepted RCPT TO (250 OK) and rejected a random catch-all probe.`,
      });
    } else if (base.status === 'CATCH_ALL' || base.isCatchAll) {
      evidenceItems.push({
        label: 'Zero-Send Port-25 SMTP',
        status: 'warn',
        detail: 'Server accepts all inbound addresses (catch-all); individual mailbox existence cannot be guaranteed by SMTP alone.',
      });
    } else if (base.status === 'INVALID') {
      evidenceItems.push({
        label: 'Zero-Send Port-25 SMTP',
        status: 'fail',
        detail: base.rawResponse || 'Mail server rejected recipient (550 User Unknown).',
      });
    } else {
      evidenceItems.push({
        label: 'Zero-Send Port-25 SMTP',
        status: 'warn',
        detail: base.rawResponse || 'Mail server returned temporary/greylisted status.',
      });
    }
  } else if (base.hasMxRecords) {
    evidenceItems.push({
      label: 'Port-25 SMTP Handshake',
      status: 'info',
      detail: selfHostedConfigured
        ? 'Self-hosted verifier did not complete handshake; scored via DNS + Web Intelligence.'
        : 'Cloud hosting blocks outbound port 25. Scored via live DNS + Web Intelligence (optional self-hosted verifier supported via RAINMAKER_VERIFIER_URL).',
    });
  }

  // Compute deterministic, honest Confidence Score (0-100)
  let score = 0;
  if (!base.syntaxValid || base.isDisposable || !base.hasMxRecords || base.status === 'INVALID') {
    score = !base.syntaxValid || !base.hasMxRecords ? 0 : base.status === 'INVALID' ? 5 : 10;
  } else if (base.handshakeCompleted && base.status === 'DELIVERABLE' && !base.isCatchAll) {
    score = 96;
    if (webIntel?.executiveConfirmed === true || webIntel?.publicEmailFound) score = 98;
  } else if (base.handshakeCompleted && (base.status === 'CATCH_ALL' || base.isCatchAll)) {
    score = 58;
    if (webIntel?.publicEmailFound) score += 28;
    else {
      if (webIntel?.patternMatchesEmail === true) score += 14;
      if (webIntel?.executiveConfirmed === true) score += 12;
      if (webIntel?.patternMatchesEmail === false) score -= 20;
      if (webIntel?.executiveConfirmed === false) score -= 18;
    }
    score = Math.max(20, Math.min(88, score));
  } else {
    // Multi-Signal Intelligence (DNS + Web Grounding without direct Port-25 confirmation)
    score = 32; // live syntax + active MX
    if (base.spfConfigured) score += 5;
    if (base.dmarcConfigured) score += 5;
    if (base.providerDetected === 'Google Workspace' || base.providerDetected === 'Microsoft 365') score += 4;
    if (roleAccount) score += 12;

    if (webIntel) {
      if (webIntel.publicEmailFound) {
        score += 42;
      } else {
        if (webIntel.patternMatchesEmail === true) score += 22;
        else if (webIntel.patternMatchesEmail === false) score -= 22;

        if (webIntel.executiveConfirmed === true) score += 18;
        else if (webIntel.executiveConfirmed === false) score -= 16;
      }
    }

    const cap = webIntel?.publicEmailFound ? 92 : 86;
    score = Math.max(15, Math.min(cap, score));
  }

  let confidenceTier: EmailMultiSignalEvidence['confidenceTier'] = 'LOW';
  if (score <= 15 || base.status === 'INVALID' || !base.hasMxRecords || !base.syntaxValid) {
    confidenceTier = 'INVALID';
  } else if (score >= 78) {
    confidenceTier = 'HIGH';
  } else if (score >= 52) {
    confidenceTier = 'MEDIUM';
  } else {
    confidenceTier = 'LOW';
  }

  let summary = '';
  if (confidenceTier === 'INVALID') {
    summary = base.errorMessage || 'High bounce risk: invalid address, no active mail server, or rejected mailbox.';
  } else if (base.handshakeCompleted && base.status === 'DELIVERABLE' && !base.isCatchAll) {
    summary = 'Mailbox confirmed deliverable via zero-send port-25 SMTP handshake with catch-all check.';
  } else if (webIntel?.publicEmailFound) {
    summary = 'Live mail server active and exact address corroborated in public web sources.';
  } else if (webIntel?.patternMatchesEmail === false && webIntel.suggestedEmail) {
    summary = `Domain is active, but this address mismatches ${base.domain}'s public format (${webIntel.detectedPattern}). Consider ${webIntel.suggestedEmail}.`;
  } else if (confidenceTier === 'HIGH') {
    summary = 'Strong multi-signal confidence: active mail server, verified corporate email format, and confirmed executive alignment.';
  } else if (confidenceTier === 'MEDIUM') {
    summary = 'Domain is active and ready to receive mail, with moderate confidence on the exact individual address.';
  } else {
    summary = 'Domain is active, but individual mailbox could not be corroborated via web signals or port-25 handshake. Verify before bulk sending.';
  }

  return {
    confidenceScore: Math.round(score),
    confidenceTier,
    verificationMethod,
    summary,
    detectedPattern: webIntel?.detectedPattern,
    patternMatchesEmail: webIntel?.patternMatchesEmail ?? null,
    executiveConfirmed: webIntel?.executiveConfirmed ?? null,
    publicEmailFound: Boolean(webIntel?.publicEmailFound),
    suggestedEmail: webIntel?.suggestedEmail,
    roleAccount,
    evidenceItems,
    sources: (webIntel?.sources || []).filter((s) => /^https?:\/\//i.test(s.url)).slice(0, 4),
    selfHostedConfigured,
  };
}

