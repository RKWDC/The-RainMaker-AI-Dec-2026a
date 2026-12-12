/**
 * Workspace & CRM Export Engine
 * 
 * Provides:
 * 1. 1-Click Google Workspace Gmail Draft creation via official Gmail REST API
 * 2. Multi-touch sequence sync to Gmail Drafts for founder review
 * 3. HubSpot, Salesforce, and Close CRM standard payload formatting
 * 4. Direct CRM Webhook dispatching and JSON/CSV data export
 */

export interface GmailDraftParams {
  to: string;
  subject: string;
  body: string;
  senderName?: string;
  threadId?: string;
}

export interface GmailDraftResult {
  id: string;
  messageId?: string;
  draftUrl: string;
  subject: string;
  to: string;
  createdAt: string;
}

export interface SequenceTouchExport {
  key: string;
  touchNumber: number;
  channel: string;
  subject: string;
  body: string;
  timing?: string;
  isSuppressed?: boolean;
}

export interface CrmExportData {
  organizationName: string;
  organizationDomain?: string;
  organizationIndustry?: string;
  targetContactName: string;
  targetContactTitle?: string;
  targetContactEmail?: string;
  targetContactPhone?: string;
  targetContactLinkedIn?: string;
  buyingSignals?: Array<{ title: string; category?: string; sourcePublisher?: string; sourceUrl?: string }>;
  campaignStatus: string;
  touches: SequenceTouchExport[];
  senderCompany: string;
}

/**
 * Encodes string to RFC 4648 Base64URL
 */
function toBase64Url(str: string): string {
  return btoa(unescape(encodeURIComponent(str)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/**
 * Creates a formatted Draft in the user's connected Gmail account
 */
export async function createGmailDraft(
  accessToken: string,
  params: GmailDraftParams
): Promise<GmailDraftResult> {
  if (!accessToken) {
    throw new Error('Google Workspace access token is required. Please connect your Google account.');
  }

  const emailLines = [
    `To: ${params.to.trim()}`,
    `Subject: ${params.subject.trim()}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'X-Unsent: 1',
    '',
    params.body.trim()
  ];

  const rawMime = emailLines.join('\r\n');
  const base64Encoded = toBase64Url(rawMime);

  const requestBody: any = {
    message: {
      raw: base64Encoded
    }
  };

  if (params.threadId) {
    requestBody.message.threadId = params.threadId;
  }

  const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/drafts', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(requestBody)
  });

  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    throw new Error(
      errorJson.error?.message || `Gmail API responded with status ${response.status}: ${response.statusText}`
    );
  }

  const data = await response.json();
  const draftId = data.id || '';
  const messageId = data.message?.id || '';

  return {
    id: draftId,
    messageId,
    draftUrl: 'https://mail.google.com/mail/u/0/#drafts',
    subject: params.subject,
    to: params.to,
    createdAt: new Date().toISOString()
  };
}

/**
 * Creates all active sequence touches as drafts in Gmail
 */
export async function syncSequenceToGmailDrafts(
  accessToken: string,
  targetEmail: string,
  touches: SequenceTouchExport[]
): Promise<{ successfulDrafts: GmailDraftResult[]; failedCount: number }> {
  const activeEmailTouches = touches.filter(t => 
    !t.isSuppressed && 
    (t.channel.toLowerCase().includes('email') || !t.channel.toLowerCase().includes('phone'))
  );

  if (activeEmailTouches.length === 0) {
    throw new Error('No active email touches available to export as drafts.');
  }

  const successfulDrafts: GmailDraftResult[] = [];
  let failedCount = 0;

  for (const touch of activeEmailTouches) {
    try {
      const draft = await createGmailDraft(accessToken, {
        to: targetEmail,
        subject: touch.subject || `Touch ${touch.touchNumber} | Sequence`,
        body: touch.body
      });
      successfulDrafts.push(draft);
    } catch (err) {
      console.error(`Failed to create draft for Touch ${touch.touchNumber}:`, err);
      failedCount++;
    }
  }

  return { successfulDrafts, failedCount };
}

/**
 * Standardizes payloads for HubSpot, Salesforce, and Close CRM formats
 */
export function formatCrmPayload(
  crmType: 'hubspot' | 'salesforce' | 'close',
  data: CrmExportData
): any {
  const nameParts = data.targetContactName.trim().split(/\s+/);
  const firstName = nameParts[0] || 'Contact';
  const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : 'Leader';

  if (crmType === 'hubspot') {
    return {
      properties: {
        firstname: firstName,
        lastname: lastName,
        company: data.organizationName,
        email: data.targetContactEmail || `${firstName.toLowerCase()}.${lastName.toLowerCase()}@${data.organizationDomain || 'example.com'}`,
        jobtitle: data.targetContactTitle || 'Decision Maker',
        phone: data.targetContactPhone || '',
        hs_lead_status: 'OPEN',
        lifecyclestage: 'lead',
        rainmaker_sequence_status: data.campaignStatus,
        rainmaker_buying_signals: data.buyingSignals?.map(s => s.title).join('; ') || 'N/A'
      },
      engagements: data.touches.map(touch => ({
        engagement: {
          active: true,
          type: 'NOTE',
          timestamp: Date.now()
        },
        metadata: {
          body: `[RainMaker Cadence - Touch ${touch.touchNumber} (${touch.channel})]\nTiming: ${touch.timing || 'Immediate'}\nStatus: ${touch.isSuppressed ? 'SUPPRESSED (Compliance)' : 'ACTIVE'}\n\nSubject: ${touch.subject}\n\n${touch.body}`
        }
      }))
    };
  }

  if (crmType === 'salesforce') {
    return {
      Lead: {
        FirstName: firstName,
        LastName: lastName,
        Company: data.organizationName,
        Title: data.targetContactTitle || 'Decision Maker',
        Email: data.targetContactEmail || `${firstName.toLowerCase()}@${data.organizationDomain || 'company.com'}`,
        Phone: data.targetContactPhone || '',
        LeadSource: 'RainMaker Outbound Intelligence',
        Status: 'Open - Not Contacted',
        Industry: data.organizationIndustry || 'Technology',
        Description: `RainMaker Outbound Sequence (${data.touches.length} Touches)\nSignals: ${data.buyingSignals?.map(s => s.title).join(', ') || 'Monitored'}`
      },
      CadenceTasks: data.touches.map(touch => ({
        Subject: `[Touch ${touch.touchNumber}] ${touch.subject}`,
        Priority: 'Normal',
        Status: touch.isSuppressed ? 'Cancelled (Suppressed)' : 'Not Started',
        ActivityType: touch.channel.includes('Call') ? 'Call' : touch.channel.includes('LinkedIn') ? 'Other' : 'Email',
        Description: touch.body
      }))
    };
  }

  // Close CRM format
  return {
    lead: {
      name: data.organizationName,
      url: data.organizationDomain ? `https://${data.organizationDomain}` : undefined,
      contacts: [
        {
          name: data.targetContactName,
          title: data.targetContactTitle,
          emails: data.targetContactEmail ? [{ email: data.targetContactEmail, type: 'office' }] : [],
          phones: data.targetContactPhone ? [{ phone: data.targetContactPhone, type: 'office' }] : []
        }
      ],
      custom: {
        'rainmaker_cadence_status': data.campaignStatus,
        'rainmaker_signals': data.buyingSignals?.map(s => s.title).join(' | ') || ''
      }
    },
    sequence_activities: data.touches.map(touch => ({
      _type: 'Email',
      status: touch.isSuppressed ? 'suppressed' : 'scheduled',
      subject: touch.subject,
      body_text: touch.body,
      note: `Step ${touch.touchNumber} via ${touch.channel} (${touch.timing || 'Day 1'})`
    }))
  };
}

/**
 * Dispatches sequence payload to an external CRM webhook
 */
export async function dispatchCrmWebhook(
  webhookUrl: string,
  payload: any
): Promise<{ success: boolean; status: number; message: string }> {
  if (!webhookUrl || !webhookUrl.trim().startsWith('http')) {
    throw new Error('Please enter a valid HTTP/HTTPS webhook URL (e.g. from Zapier, Make, HubSpot, or Salesforce).');
  }

  try {
    const response = await fetch(webhookUrl.trim(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Source': 'RainMaker-AI-Studio'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      return {
        success: false,
        status: response.status,
        message: `Webhook returned HTTP ${response.status}: ${errText.slice(0, 120) || response.statusText}`
      };
    }

    return {
      success: true,
      status: response.status,
      message: `Payload successfully delivered to webhook (HTTP ${response.status})`
    };
  } catch (err: any) {
    return {
      success: false,
      status: 0,
      message: `Failed to connect to webhook: ${err.message || 'Network error'}`
    };
  }
}

/**
 * Triggers browser download of CRM payload file (JSON or CSV)
 */
export function downloadCrmFile(format: 'json' | 'csv', data: any, filename: string): void {
  let content = '';
  let mimeType = '';

  if (format === 'json') {
    content = JSON.stringify(data, null, 2);
    mimeType = 'application/json;charset=utf-8;';
  } else {
    // Generate CSV from touches
    const headers = ['TouchNumber', 'Channel', 'Timing', 'Status', 'Subject', 'Body'];
    const rows: string[][] = [];

    if (data.touches && Array.isArray(data.touches)) {
      data.touches.forEach((t: SequenceTouchExport) => {
        rows.push([
          String(t.touchNumber),
          t.channel || 'Email',
          t.timing || '',
          t.isSuppressed ? 'Suppressed' : 'Active',
          (t.subject || '').replace(/"/g, '""'),
          (t.body || '').replace(/"/g, '""')
        ]);
      });
    }

    const csvLines = [
      headers.join(','),
      ...rows.map(r => r.map(c => `"${c}"`).join(','))
    ];
    content = csvLines.join('\r\n');
    mimeType = 'text/csv;charset=utf-8;';
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.${format}`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
