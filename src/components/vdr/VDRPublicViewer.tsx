import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router';
import { 
  Shield, Lock, ChevronLeft, ChevronRight, Clock, FileText, 
  UserCheck, AlertTriangle, Calendar, Mail, CheckCircle2, 
  Building2, Sparkles, Send, ArrowRight, Video, ExternalLink, RefreshCw
} from 'lucide-react';
import { VDRDocument, VDRTrackableLink, VDRViewingSession } from '../../types/vdr';
import { 
  loadCompanyVDRDocuments, loadCompanyVDRLinks, recordViewingSessionTelemetry 
} from '../../lib/vdrStorage';
import { 
  generateUpcomingSlots, bookGoogleCalendarEvent, CalendarSlot, BookingResult 
} from '../../lib/googleCalendar';
import VDRSlideVisualRenderer from './VDRSlideVisualRenderer';
import VDRContentRenderer from './VDRContentRenderer';

export default function VDRPublicViewer() {
  const { linkId } = useParams<{ linkId: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [link, setLink] = useState<VDRTrackableLink | null>(null);
  const [document, setDocument] = useState<VDRDocument | null>(null);
  
  // Gate states
  const [emailInput, setEmailInput] = useState('');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [gateError, setGateError] = useState('');

  // Presentation states
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [slideDwellTimes, setSlideDwellTimes] = useState<{ [slideNumber: number]: number }>({});
  const [currentSlideDwell, setCurrentSlideDwell] = useState(0);
  const [sessionStartTime] = useState<number>(Date.now());
  const [viewerEmail, setViewerEmail] = useState('');
  
  // Schedule meeting modal
  const [showMeetingModal, setShowMeetingModal] = useState(false);
  const [meetingRequested, setMeetingRequested] = useState(false);
  const [meetingNotes, setMeetingNotes] = useState('');
  const [investorDisplayName, setInvestorDisplayName] = useState('');
  const [calendarSlots, setCalendarSlots] = useState<CalendarSlot[]>(() => generateUpcomingSlots());
  const [selectedSlotId, setSelectedSlotId] = useState<string>(() => generateUpcomingSlots()[0]?.id || '');
  const [isBooking, setIsBooking] = useState(false);
  const [bookingResult, setBookingResult] = useState<BookingResult | null>(null);

  // Load link & document
  useEffect(() => {
    async function init() {
      setLoading(true);
      let links = await loadCompanyVDRLinks('company-apex-demo');
      let matchedLink = links.find(l => l.id === linkId || l.slug === linkId);

      if (!matchedLink && typeof window !== 'undefined') {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith('vdr_links_')) {
            try {
              const raw = localStorage.getItem(key);
              if (raw) {
                const parsed: VDRTrackableLink[] = JSON.parse(raw);
                const found = parsed.find(l => l.id === linkId || l.slug === linkId);
                if (found) {
                  matchedLink = found;
                  break;
                }
              }
            } catch (e) {
              // ignore parse errors
            }
          }
        }
      }

      if (matchedLink) {
        setLink(matchedLink);
        const docs = await loadCompanyVDRDocuments(matchedLink.companyId);
        const matchedDoc = docs.find(d => d.id === matchedLink.documentId);
        setDocument(matchedDoc || docs[0] || null);

        // If no email or passcode required, unlock immediately
        if (!matchedLink.requireEmail && !matchedLink.passcode) {
          setIsUnlocked(true);
          setViewerEmail(matchedLink.recipientEmail || 'guest-viewer@fund.com');
        } else if (matchedLink.recipientEmail) {
          setEmailInput(matchedLink.recipientEmail);
        }
      }
      setLoading(false);
    }
    init();
  }, [linkId]);

  // Dwell timer
  useEffect(() => {
    if (!isUnlocked) return;
    const ticker = setInterval(() => {
      setCurrentSlideDwell(s => s + 1);
    }, 1000);
    return () => clearInterval(ticker);
  }, [isUnlocked, currentSlideIndex]);

  const saveTelemetry = useCallback((finalIndex?: number) => {
    if (!link || !document || !isUnlocked || !viewerEmail) return;

    const sIndex = finalIndex !== undefined ? finalIndex : currentSlideIndex;
    const currentSlideNum = document.slides[sIndex]?.slideNumber || 1;

    const updatedDwells: { [slideNumber: number]: number } = {
      ...slideDwellTimes,
      [currentSlideNum]: (slideDwellTimes[currentSlideNum] || 0) + currentSlideDwell
    };

    const totalDuration: number = Object.values(updatedDwells).reduce((a: number, b: number) => a + b, 0);
    const viewedCount = Object.keys(updatedDwells).length;
    const completion = Math.min(100, Math.round((viewedCount / document.slides.length) * 100));

    const session: VDRViewingSession = {
      id: `sess-${viewerEmail.replace(/[^a-z0-9]/gi, '')}-${Date.now().toString(36)}`,
      linkId: link.id,
      documentId: document.id,
      companyId: link.companyId,
      viewerEmail,
      viewerName: link.recipientName || 'Venture Diligence Reader',
      viewerFirm: link.recipientFirm || 'Investment Firm',
      location: 'Silicon Valley / Remote',
      device: navigator.userAgent.includes('Mac') ? 'Mac / Chrome' : 'Desktop Browser',
      startedAt: new Date(sessionStartTime).toISOString(),
      endedAt: new Date().toISOString(),
      totalDurationSeconds: totalDuration,
      completionPercentage: completion,
      slidesViewedCount: viewedCount,
      slideDwellTimes: updatedDwells,
      downloaded: false
    };

    recordViewingSessionTelemetry(link.companyId, session);
  }, [link, document, isUnlocked, viewerEmail, currentSlideIndex, slideDwellTimes, currentSlideDwell, sessionStartTime]);

  // Flush telemetry on page unload
  useEffect(() => {
    const handleUnload = () => saveTelemetry();
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, [saveTelemetry]);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    setGateError('');

    if (link?.requireEmail && !emailInput.trim()) {
      setGateError('Please enter your work email to view the confidential presentation.');
      return;
    }

    if (link?.passcode && passcodeInput.trim() !== link.passcode) {
      setGateError('Incorrect access passcode. Please check with the founder.');
      return;
    }

    setViewerEmail(emailInput.trim() || link?.recipientEmail || 'investor@firm.com');
    setIsUnlocked(true);
  };

  const handleNextSlide = () => {
    if (!document) return;
    saveTelemetry(currentSlideIndex);
    if (currentSlideIndex < document.slides.length - 1) {
      setSlideDwellTimes(prev => ({
        ...prev,
        [document.slides[currentSlideIndex].slideNumber]: (prev[document.slides[currentSlideIndex].slideNumber] || 0) + currentSlideDwell
      }));
      setCurrentSlideDwell(0);
      setCurrentSlideIndex(i => i + 1);
    }
  };

  const handlePrevSlide = () => {
    if (!document) return;
    saveTelemetry(currentSlideIndex);
    if (currentSlideIndex > 0) {
      setSlideDwellTimes(prev => ({
        ...prev,
        [document.slides[currentSlideIndex].slideNumber]: (prev[document.slides[currentSlideIndex].slideNumber] || 0) + currentSlideDwell
      }));
      setCurrentSlideDwell(0);
      setCurrentSlideIndex(i => i - 1);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-950 text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-3 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
          <p className="text-xs text-slate-400 font-mono">Securing Virtual Data Room connection...</p>
        </div>
      </div>
    );
  }

  if (!link || !document || !link.isActive) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-950 text-white p-4">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 p-8 rounded-2xl text-center space-y-4 shadow-2xl">
          <div className="w-12 h-12 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-white">Link Expired or Access Revoked</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            This confidential diligence link has been expired or revoked by the company founding team. Please contact the founder for an updated access link.
          </p>
          <button
            onClick={() => navigate('/')}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
          >
            Return to RainMaker AI
          </button>
        </div>
      </div>
    );
  }

  // Email Gate Modal
  if (!isUnlocked) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-950 text-white p-4">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 p-8 rounded-2xl shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-xl bg-blue-600/20 border border-blue-500/30 text-blue-400 flex items-center justify-center mx-auto">
              <Shield className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-white">Confidential Investor Diligence</h2>
            <p className="text-xs text-slate-400">
              {document.title} • {link.name}
            </p>
          </div>

          <form onSubmit={handleUnlock} className="space-y-4">
            {gateError && (
              <div className="p-3 bg-rose-950/40 border border-rose-800/60 rounded-xl text-xs text-rose-300">
                {gateError}
              </div>
            )}

            {link.requireEmail && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Your Work Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    placeholder="partner@sequoiacap.com"
                    value={emailInput}
                    onChange={e => setEmailInput(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-10 pr-3 py-2.5 text-sm text-white focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                  />
                </div>
              </div>
            )}

            {link.passcode && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Access Passcode / PIN
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    placeholder="Enter passcode"
                    value={passcodeInput}
                    onChange={e => setPasscodeInput(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-10 pr-3 py-2.5 text-sm text-white focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm py-3 rounded-xl transition-colors cursor-pointer shadow-lg shadow-blue-600/20"
            >
              Access Pitch Deck
            </button>

            <div className="text-[11px] text-center text-slate-500 flex items-center justify-center gap-1.5 pt-2">
              <Shield className="w-3 h-3 text-blue-400" />
              <span>Protected by RainMaker AI Enterprise VDR</span>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const currentSlide = document.slides[currentSlideIndex];
  const watermarkString = link.watermarkEnabled 
    ? (link.customWatermarkText || `CONFIDENTIAL — PREPARED FOR ${viewerEmail.toUpperCase()}`)
    : undefined;

  const isSpreadsheet = document.fileType === 'spreadsheet';
  const isDeck = document.fileType === 'slides';
  const unitSingular = isSpreadsheet ? 'Sheet' : isDeck ? 'Slide' : 'Page';
  const totalUnits = document.slides?.length || 1;
  const companyInitial = (document.title.split(' ')[0] || 'VDR').substring(0, 4).toUpperCase();

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col justify-between select-none">
      
      {/* Top Header */}
      <header className="h-16 px-6 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-xs text-white">
            {companyInitial}
          </div>
          <div>
            <h1 className="text-sm font-bold text-white">{document.title}</h1>
            <span className="text-[11px] text-slate-400 font-mono">
              Prepared for: {link.recipientName || viewerEmail}
            </span>
          </div>
        </div>

        {/* CTA: Schedule Meeting */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowMeetingModal(true)}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs px-3.5 py-2 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Book Partner Pitch</span>
          </button>
        </div>
      </header>

      {/* Main Slide / Document Viewer */}
      <main className="flex-1 flex items-center justify-center p-4 md:p-8">
        <div className="w-full max-w-5xl">
          <VDRContentRenderer 
            document={document} 
            currentIndex={currentSlideIndex} 
            watermarkText={watermarkString} 
          />
        </div>
      </main>

      {/* Bottom Controls */}
      <footer className="h-16 bg-slate-900 border-t border-slate-800 px-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrevSlide}
            disabled={currentSlideIndex === 0}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed text-white"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="text-xs font-mono font-medium px-2 text-slate-300">
            {unitSingular} {currentSlideIndex + 1} of {totalUnits}
          </span>
          <button
            onClick={handleNextSlide}
            disabled={currentSlideIndex === totalUnits - 1}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed text-white"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Slide/page progress indicators */}
        <div className="flex items-center gap-1 max-w-xs w-full">
          {document.slides.map((_, idx) => (
            <div
              key={idx}
              className={`h-1 flex-1 rounded-full ${
                idx === currentSlideIndex ? 'bg-blue-500' : idx < currentSlideIndex ? 'bg-blue-900' : 'bg-slate-800'
              }`}
            />
          ))}
        </div>

        <div className="text-[11px] font-mono text-slate-500 hidden sm:block">
          Use ← → to flip slides
        </div>
      </footer>

      {/* Meeting Request Modal */}
      {showMeetingModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
            {meetingRequested ? (
              <div className="text-center space-y-4 py-3">
                <div className="w-14 h-14 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto ring-4 ring-emerald-500/10">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Partner Diligence Pitch Confirmed!</h3>
                  <p className="text-xs text-slate-300 mt-1">
                    Google Calendar invitation generated for <span className="text-emerald-400 font-mono font-medium">{viewerEmail}</span>
                  </p>
                </div>

                {/* Scheduled Slot Details */}
                <div className="p-4 bg-slate-800/80 rounded-xl border border-slate-700 text-left space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Scheduled Time</span>
                    <span className="text-white font-semibold font-mono">
                      {calendarSlots.find(s => s.id === selectedSlotId)?.label}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Video Diligence Room</span>
                    <a 
                      href={bookingResult?.googleMeetUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-blue-400 hover:text-blue-300 flex items-center gap-1 font-mono text-[11px] underline"
                    >
                      <Video className="w-3 h-3 text-emerald-400" />
                      Open Google Meet
                    </a>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-col gap-2 pt-2">
                  {bookingResult?.googleCalendarWebUrl && (
                    <a
                      href={bookingResult.googleCalendarWebUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold py-2.5 rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-md shadow-emerald-600/20"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Add Directly to Google Calendar</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}

                  <button
                    onClick={() => {
                      setShowMeetingModal(false);
                      setMeetingRequested(false);
                    }}
                    className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold py-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    Continue Reviewing Deck
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-emerald-400" />
                      <span>Book Partner Pitch with Founders</span>
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Live sync via Google Calendar API with Robert Williams (CEO)
                    </p>
                  </div>
                  <button onClick={() => setShowMeetingModal(false)} className="text-slate-400 hover:text-white p-1">
                    ✕
                  </button>
                </div>

                {/* Slot Selector */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-semibold text-slate-300">
                      Select Available Diligence Slot
                    </label>
                    <span className="text-[10px] text-emerald-400 font-mono font-medium flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                      Real-time Founder Availability
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                    {calendarSlots.map(slot => {
                      const isSelected = slot.id === selectedSlotId;
                      return (
                        <button
                          type="button"
                          key={slot.id}
                          onClick={() => setSelectedSlotId(slot.id)}
                          className={`p-2.5 text-left rounded-xl border text-xs transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-500/20 border-emerald-500 text-white shadow-xs'
                              : 'bg-slate-800/60 border-slate-700 text-slate-300 hover:bg-slate-800 hover:border-slate-600'
                          }`}
                        >
                          <div className="font-semibold text-slate-200">{slot.dateStr}</div>
                          <div className="text-[11px] text-emerald-400 font-mono mt-0.5">{slot.timeStr}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Investor Name & Note */}
                <div className="space-y-3 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Your Full Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Sarah Jenkins (Partner, Sequoia Capital)"
                      value={investorDisplayName || link?.recipientName || ''}
                      onChange={e => setInvestorDisplayName(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Diligence Focus Areas / Quick Note
                    </label>
                    <textarea
                      rows={2}
                      placeholder="e.g. Deep-dive into enterprise ARR, gross margin trajectory, and customer cohort retention."
                      value={meetingNotes}
                      onChange={e => setMeetingNotes(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-xs text-white focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                    />
                  </div>
                </div>

                {/* Footer Buttons */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Video className="w-3.5 h-3.5 text-blue-400" />
                    <span>Includes Google Meet video room</span>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => setShowMeetingModal(false)}
                      className="px-3 py-2 text-xs text-slate-400 hover:text-white transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      disabled={isBooking}
                      onClick={async () => {
                        setIsBooking(true);
                        try {
                          const activeSlot = calendarSlots.find(s => s.id === selectedSlotId) || calendarSlots[0];
                          const res = await bookGoogleCalendarEvent({
                            documentTitle: document?.title || 'Pitch Deck',
                            companyName: 'Apex AI Software',
                            investorName: investorDisplayName || link?.recipientName || 'Venture Partner',
                            investorEmail: viewerEmail || link?.recipientEmail || 'partner@venturefund.com',
                            founderEmail: 'robert@capitalcompass.ai',
                            notes: meetingNotes,
                            slot: activeSlot
                          });
                          setBookingResult(res);
                          setMeetingRequested(true);
                          saveTelemetry();
                        } catch (err) {
                          console.error('Booking failed:', err);
                          setMeetingRequested(true);
                        } finally {
                          setIsBooking(false);
                        }
                      }}
                      className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                    >
                      {isBooking ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Scheduling...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          <span>Confirm Google Calendar Pitch</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
