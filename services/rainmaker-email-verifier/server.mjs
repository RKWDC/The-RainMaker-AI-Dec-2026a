/**
 * RainMaker Self-Hosted Port-25 Email Verifier Microservice
 * Zero external dependencies (Node.js 18+ built-ins only).
 *
 * Performs genuine RFC 5321 zero-send SMTP handshakes (HELO -> MAIL FROM -> RCPT TO -> QUIT)
 * plus automatic random-mailbox catch-all detection, per-domain rate limiting, and Bearer auth.
 */

import http from 'http';
import net from 'net';
import dns from 'dns';
import crypto from 'crypto';

const dnsPromises = dns.promises;

const PORT = Number(process.env.PORT || 8787);
const VERIFIER_API_KEY = (process.env.VERIFIER_API_KEY || '').trim();
const HELO_DOMAIN = (process.env.HELO_DOMAIN || 'verify.rainmaker.local').replace(/[\r\n\s]/g, '');
const MAIL_FROM = (process.env.MAIL_FROM || `probe@${HELO_DOMAIN}`).replace(/[\r\n\s]/g, '');
const SMTP_TIMEOUT_MS = Number(process.env.SMTP_TIMEOUT_MS || 6500);
const MAX_PER_DOMAIN_PER_MIN = Number(process.env.MAX_PER_DOMAIN_PER_MIN || 12);
const MAX_GLOBAL_PER_MIN = Number(process.env.MAX_GLOBAL_PER_MIN || 120);

if (!VERIFIER_API_KEY || VERIFIER_API_KEY.length < 16) {
  console.error('[FATAL] VERIFIER_API_KEY must be set (minimum 16 characters) before starting.');
  process.exit(1);
}

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com', 'tempmail.com', '10minutemail.com', 'guerrillamail.com',
  'sharklasers.com', 'getairmail.com', 'yopmail.com', 'trashmail.com',
  'dispostable.com', 'fakeinbox.com', 'throwawaymail.com',
]);

// Sliding-window rate limiter (protects VPS IP reputation)
const domainTimestamps = new Map();
const globalTimestamps = [];

function checkRateLimit(domain) {
  const now = Date.now();
  const windowMs = 60_000;

  while (globalTimestamps.length > 0 && now - globalTimestamps[0] > windowMs) {
    globalTimestamps.shift();
  }
  if (globalTimestamps.length >= MAX_GLOBAL_PER_MIN) {
    return { allowed: false, reason: 'Global verifier rate limit reached. Retry in a few seconds.' };
  }

  const list = domainTimestamps.get(domain) || [];
  const filtered = list.filter((ts) => now - ts <= windowMs);
  if (filtered.length >= MAX_PER_DOMAIN_PER_MIN) {
    domainTimestamps.set(domain, filtered);
    return { allowed: false, reason: `Per-domain rate limit reached for ${domain} to protect IP reputation.` };
  }

  filtered.push(now);
  domainTimestamps.set(domain, filtered);
  globalTimestamps.push(now);
  return { allowed: true };
}

function timingSafeBearerCheck(authHeader) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const provided = authHeader.slice(7).trim();
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(VERIFIER_API_KEY, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function parseEmail(raw) {
  if (!raw || typeof raw !== 'string') return { valid: false, user: '', domain: '' };
  if (/[\r\n\0]/.test(raw) || raw.length > 254) return { valid: false, user: '', domain: '' };
  const trimmed = raw.trim().toLowerCase();
  const m = trimmed.match(
    /^([a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+)@([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+)$/
  );
  if (!m) return { valid: false, user: '', domain: '' };
  return { valid: true, user: m[1], domain: m[2] };
}

function smtpProbeSingle(mxHost, targetEmail) {
  return new Promise((resolve) => {
    const transcript = [];
    let socket = null;
    let stage = 'GREETING';
    let buffer = '';
    let finished = false;
    let rcptCode = null;
    let rcptResponse = '';

    const finish = (payload) => {
      if (finished) return;
      finished = true;
      if (socket) {
        socket.removeAllListeners();
        socket.destroy();
      }
      resolve({ ...payload, transcript });
    };

    try {
      socket = net.createConnection({ host: mxHost, port: 25, timeout: SMTP_TIMEOUT_MS });
    } catch (err) {
      return finish({ completed: false, error: err.message });
    }

    const sendLine = (step, cmd) => {
      transcript.push({
        step,
        command: cmd,
        timestamp: new Date().toISOString(),
        status: 'info',
        description: `Sent ${step}`,
      });
      socket.write(`${cmd}\r\n`);
    };

    socket.on('timeout', () => {
      transcript.push({
        step: 'CONNECT',
        timestamp: new Date().toISOString(),
        status: 'warn',
        description: `SMTP timeout after ${SMTP_TIMEOUT_MS}ms talking to ${mxHost}:25`,
      });
      finish({ completed: false, error: 'SMTP socket timeout' });
    });

    socket.on('error', (err) => {
      transcript.push({
        step: 'CONNECT',
        timestamp: new Date().toISOString(),
        status: 'warn',
        description: `SMTP socket error: ${err.message}`,
      });
      finish({ completed: false, error: err.message });
    });

    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split('\r\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.trim()) continue;
        // Skip intermediate multi-line SMTP responses (e.g. "250-PIPELINING")
        if (line.length >= 4 && line[3] === '-') continue;
        const code = parseInt(line.slice(0, 3), 10);

        if (stage === 'GREETING') {
          transcript.push({
            step: 'CONNECT',
            response: line,
            code,
            timestamp: new Date().toISOString(),
            status: code === 220 ? 'ok' : 'warn',
            description: `Connected to ${mxHost}:25`,
          });
          if (code === 220) {
            stage = 'HELO';
            sendLine('HELO', `HELO ${HELO_DOMAIN}`);
          } else {
            return finish({ completed: false, code, response: line, error: `Unexpected banner ${code}` });
          }
        } else if (stage === 'HELO') {
          transcript.push({
            step: 'HELO',
            response: line,
            code,
            timestamp: new Date().toISOString(),
            status: code === 250 ? 'ok' : 'warn',
            description: 'HELO acknowledged',
          });
          if (code === 250) {
            stage = 'MAIL_FROM';
            sendLine('MAIL_FROM', `MAIL FROM:<${MAIL_FROM}>`);
          } else {
            return finish({ completed: false, code, response: line, error: `HELO rejected (${code})` });
          }
        } else if (stage === 'MAIL_FROM') {
          transcript.push({
            step: 'MAIL_FROM',
            response: line,
            code,
            timestamp: new Date().toISOString(),
            status: code === 250 ? 'ok' : 'warn',
            description: 'MAIL FROM acknowledged',
          });
          if (code === 250) {
            stage = 'RCPT_TO';
            sendLine('RCPT_TO', `RCPT TO:<${targetEmail}>`);
          } else {
            return finish({ completed: false, code, response: line, error: `MAIL FROM rejected (${code})` });
          }
        } else if (stage === 'RCPT_TO') {
          rcptCode = code;
          rcptResponse = line;
          transcript.push({
            step: 'RCPT_TO',
            response: line,
            code,
            timestamp: new Date().toISOString(),
            status: code === 250 ? 'ok' : code >= 500 ? 'error' : 'warn',
            description: code === 250 ? 'Mailbox accepted by MX' : `MX returned ${code}`,
          });
          stage = 'QUIT';
          sendLine('QUIT', 'QUIT');
        } else if (stage === 'QUIT') {
          transcript.push({
            step: 'QUIT',
            response: line,
            code,
            timestamp: new Date().toISOString(),
            status: 'ok',
            description: 'Session closed cleanly without sending DATA.',
          });
          return finish({ completed: true, code: rcptCode, response: rcptResponse });
        }
      }
    });

    socket.on('close', () => {
      if (!finished) {
        finish({
          completed: rcptCode !== null,
          code: rcptCode,
          response: rcptResponse,
          error: rcptCode === null ? 'Connection closed before RCPT TO' : undefined,
        });
      }
    });
  });
}

async function verifyEmail(email) {
  const start = Date.now();
  const parsed = parseEmail(email);
  if (!parsed.valid) {
    return {
      status: 'INVALID',
      mailboxExists: false,
      isCatchAll: false,
      handshakeCompleted: false,
      rawResponse: 'Invalid email syntax',
      transcript: [],
      latencyMs: Date.now() - start,
    };
  }

  if (DISPOSABLE_DOMAINS.has(parsed.domain)) {
    return {
      status: 'INVALID',
      mailboxExists: false,
      isCatchAll: false,
      handshakeCompleted: false,
      rawResponse: 'Disposable domain rejected',
      transcript: [],
      latencyMs: Date.now() - start,
    };
  }

  const rl = checkRateLimit(parsed.domain);
  if (!rl.allowed) {
    return {
      status: 'GREYLISTED',
      mailboxExists: null,
      isCatchAll: false,
      handshakeCompleted: false,
      rawResponse: rl.reason,
      errorMessage: rl.reason,
      transcript: [],
      latencyMs: Date.now() - start,
    };
  }

  let mxRecords = [];
  try {
    mxRecords = (await dnsPromises.resolveMx(parsed.domain)).sort((a, b) => a.priority - b.priority);
  } catch {
    return {
      status: 'INVALID',
      mailboxExists: false,
      isCatchAll: false,
      handshakeCompleted: false,
      rawResponse: 'No MX records found',
      transcript: [],
      latencyMs: Date.now() - start,
    };
  }

  const primaryMx = mxRecords[0]?.exchange;
  if (!primaryMx) {
    return {
      status: 'INVALID',
      mailboxExists: false,
      isCatchAll: false,
      handshakeCompleted: false,
      rawResponse: 'No primary MX host',
      transcript: [],
      latencyMs: Date.now() - start,
    };
  }

  const primaryProbe = await smtpProbeSingle(primaryMx, `${parsed.user}@${parsed.domain}`);
  const transcript = [...primaryProbe.transcript];

  if (!primaryProbe.completed || !primaryProbe.code) {
    return {
      status: 'UNKNOWN',
      mailboxExists: null,
      isCatchAll: false,
      handshakeCompleted: false,
      rawResponse: primaryProbe.error || 'SMTP handshake incomplete',
      errorMessage: primaryProbe.error,
      transcript,
      latencyMs: Date.now() - start,
    };
  }

  const code = primaryProbe.code;
  if (code >= 500 && code < 600) {
    return {
      status: 'INVALID',
      mailboxExists: false,
      isCatchAll: false,
      handshakeCompleted: true,
      rawResponse: primaryProbe.response,
      transcript,
      latencyMs: Date.now() - start,
    };
  }

  if (code >= 400 && code < 500) {
    return {
      status: 'GREYLISTED',
      mailboxExists: null,
      isCatchAll: false,
      handshakeCompleted: true,
      rawResponse: primaryProbe.response,
      transcript,
      latencyMs: Date.now() - start,
    };
  }

  if (code === 250) {
    // Run Catch-All probe with a guaranteed-nonexistent random local part
    const fakeLocal = `rm-catchall-probe-${crypto.randomBytes(6).toString('hex')}`;
    const catchAllProbe = await smtpProbeSingle(primaryMx, `${fakeLocal}@${parsed.domain}`);
    const isCatchAll = catchAllProbe.completed && catchAllProbe.code === 250;

    transcript.push({
      step: 'RCPT_TO',
      timestamp: new Date().toISOString(),
      status: isCatchAll ? 'warn' : 'ok',
      description: isCatchAll
        ? `Catch-all probe (${fakeLocal}@${parsed.domain}) also returned 250 OK — domain accepts all addresses.`
        : `Catch-all probe rejected (${catchAllProbe.code || 'blocked'}) — confirms mailbox-level validation.`,
    });

    return {
      status: isCatchAll ? 'CATCH_ALL' : 'DELIVERABLE',
      mailboxExists: isCatchAll ? null : true,
      isCatchAll,
      handshakeCompleted: true,
      rawResponse: primaryProbe.response,
      transcript,
      latencyMs: Date.now() - start,
    };
  }

  return {
    status: 'UNKNOWN',
    mailboxExists: null,
    isCatchAll: false,
    handshakeCompleted: true,
    rawResponse: primaryProbe.response,
    transcript,
    latencyMs: Date.now() - start,
  };
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    return sendJson(res, 200, { ok: true, service: 'rainmaker-email-verifier', helo: HELO_DOMAIN });
  }

  if (req.method === 'POST' && req.url === '/verify') {
    if (!timingSafeBearerCheck(req.headers.authorization || '')) {
      return sendJson(res, 401, { error: 'Unauthorized' });
    }

    let rawBody = '';
    req.on('data', (chunk) => {
      rawBody += chunk;
      if (rawBody.length > 8192) {
        res.destroy();
      }
    });

    req.on('end', async () => {
      try {
        const parsedBody = JSON.parse(rawBody || '{}');
        const email = typeof parsedBody.email === 'string' ? parsedBody.email.trim() : '';
        if (!email) {
          return sendJson(res, 400, { error: 'email is required' });
        }
        const result = await verifyEmail(email);
        return sendJson(res, 200, result);
      } catch (err) {
        return sendJson(res, 500, { error: err?.message || 'Verification failed' });
      }
    });
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, () => {
  console.log(`[RainMaker Email Verifier] Listening on :${PORT} (HELO=${HELO_DOMAIN})`);
});
