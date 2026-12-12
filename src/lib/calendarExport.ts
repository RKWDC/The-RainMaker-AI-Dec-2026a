/**
 * Federal Capture Calendar & Deadline Sync Utilities
 * Generates RFC 5545 standard .ICS files and 1-click Google Calendar URLs
 * for federal contracting deadlines, RFI milestones, and proposal freezes.
 */

export interface CalendarEvent {
  title: string;
  description: string;
  location?: string;
  startDate: string; // YYYY-MM-DD or ISO string
  endDate?: string;   // YYYY-MM-DD or ISO string
  allDay?: boolean;
  url?: string;
}

export interface FederalCaptureMilestone {
  id: string;
  title: string;
  stageName: string;
  date: string;
  daysRemaining: number;
  type: 'questions_due' | 'red_team_freeze' | 'final_submission' | 'pre_proposal_conference';
  color: string;
  description: string;
  solicitationNumber: string;
  agency: string;
}

/**
 * Generates an RFC 5545 compliant iCalendar (.ics) string
 */
export function createIcsString(event: CalendarEvent): string {
  const pad = (n: number) => (n < 10 ? '0' + n : n.toString());
  
  const formatDateToIcs = (dateStr: string, isEnd = false): string => {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) {
      const now = new Date();
      return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}T170000Z`;
    }
    // Default to 17:00 (5:00 PM) for federal contract deadlines
    const year = d.getUTCFullYear();
    const month = pad(d.getUTCMonth() + 1);
    const day = pad(d.getUTCDate());
    const hours = isEnd ? '180000Z' : '170000Z';
    return `${year}${month}${day}T${hours}`;
  };

  const dtStart = formatDateToIcs(event.startDate, false);
  const dtEnd = formatDateToIcs(event.endDate || event.startDate, true);
  const now = new Date();
  const dtStamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;
  const uid = `rainmaker-gov-${Date.now()}-${Math.floor(Math.random() * 100000)}@rainmaker.ai`;

  const escapeIcs = (str: string) => {
    return (str || '')
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\n/g, '\\n');
  };

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RainMaker AI//Federal Capture Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcs(event.title)}`,
    `DESCRIPTION:${escapeIcs(event.description + (event.url ? `\\n\\nNotice URL: ${event.url}` : ''))}`,
    event.location ? `LOCATION:${escapeIcs(event.location)}` : 'LOCATION:SAM.gov Electronic Submission',
    event.url ? `URL:${event.url}` : '',
    'STATUS:CONFIRMED',
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:Reminder: Federal Procurement Deadline Tomorrow - ${escapeIcs(event.title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ].filter(Boolean).join('\r\n');
}

/**
 * Triggers a browser download of an .ics file
 */
export function downloadIcsFile(event: CalendarEvent, filename?: string): void {
  const icsContent = createIcsString(event);
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename || `${event.title.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 40)}.ics`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Generates a 1-click Google Calendar web creation URL
 */
export function generateGoogleCalendarUrl(event: CalendarEvent): string {
  const pad = (n: number) => (n < 10 ? '0' + n : n.toString());
  
  const formatDateForGoogle = (dateStr: string, hour = 17): string => {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) {
      const now = new Date();
      return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}T${pad(hour)}0000Z`;
    }
    const year = d.getUTCFullYear();
    const month = pad(d.getUTCMonth() + 1);
    const day = pad(d.getUTCDate());
    return `${year}${month}${day}T${pad(hour)}0000Z`;
  };

  const start = formatDateForGoogle(event.startDate, 17);
  const end = formatDateForGoogle(event.endDate || event.startDate, 18);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${start}/${end}`,
    details: `${event.description}${event.url ? `\n\nOfficial Notice: ${event.url}` : ''}`,
    location: event.location || 'SAM.gov / Federal Contracting Portal'
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Generates standard defense capture milestone schedule for a given solicitation deadline
 */
export function generateCaptureMilestones(
  solicitationNumber: string,
  title: string,
  agency: string,
  responseDeadline: string
): FederalCaptureMilestone[] {
  const deadlineDate = new Date(responseDeadline);
  const validDeadline = !isNaN(deadlineDate.getTime()) ? deadlineDate : new Date(Date.now() + 30 * 86400000);
  const now = new Date();

  // 1. Questions & Clarifications Due (typically 14 days before response deadline)
  const questionsDate = new Date(validDeadline.getTime() - 14 * 86400000);
  // 2. Red Team Review & Compliance Freeze (7 days before response deadline)
  const redTeamDate = new Date(validDeadline.getTime() - 7 * 86400000);

  const getDiffDays = (targetDate: Date) => {
    return Math.max(0, Math.ceil((targetDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
  };

  const formatDate = (d: Date) => d.toISOString().split('T')[0];

  return [
    {
      id: `ms-q-${solicitationNumber}`,
      title: `Contracting Questions Due: ${solicitationNumber}`,
      stageName: 'Questions & Clarifications Window',
      date: formatDate(questionsDate),
      daysRemaining: getDiffDays(questionsDate),
      type: 'questions_due',
      color: 'text-sky-600 bg-sky-50 border-sky-200',
      description: `Submit all formal technical clarification questions and RFI queries to the Contracting Officer for ${title} (${agency}).`,
      solicitationNumber,
      agency
    },
    {
      id: `ms-rt-${solicitationNumber}`,
      title: `Red Team Proposal Freeze: ${solicitationNumber}`,
      stageName: 'Red Team Internal Compliance Audit',
      date: formatDate(redTeamDate),
      daysRemaining: getDiffDays(redTeamDate),
      type: 'red_team_freeze',
      color: 'text-amber-600 bg-amber-50 border-amber-200',
      description: `Freeze FAR/DFARS compliance matrices, pricing volumes, and technical quad charts for internal executive review.`,
      solicitationNumber,
      agency
    },
    {
      id: `ms-sub-${solicitationNumber}`,
      title: `Final Submission Deadline: ${solicitationNumber}`,
      stageName: 'Official Proposal Submission',
      date: formatDate(validDeadline),
      daysRemaining: getDiffDays(validDeadline),
      type: 'final_submission',
      color: 'text-rose-600 bg-rose-50 border-rose-200',
      description: `Official submission deadline (5:00 PM EST) via SAM.gov / PIEE / agency portal for ${title} (${agency}).`,
      solicitationNumber,
      agency
    }
  ];
}
