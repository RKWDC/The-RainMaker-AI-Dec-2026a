import React, { useState, useMemo } from 'react';
import { 
  X, Calendar as CalendarIcon, Clock, Download, ExternalLink, 
  CheckCircle2, AlertCircle, Shield, Award, Building2, Tag, 
  ChevronRight, Filter, Sparkles, Check
} from 'lucide-react';
import { GovernmentPipelineDeal, GovernmentOpportunity } from '../../types/government';
import { 
  downloadIcsFile, 
  generateGoogleCalendarUrl, 
  generateCaptureMilestones,
  FederalCaptureMilestone,
  CalendarEvent 
} from '../../lib/calendarExport';
import { getSamGovSearchUrl } from '../../lib/governmentData';

interface FederalCaptureCalendarModalProps {
  isOpen: boolean;
  onClose: () => void;
  deals?: GovernmentPipelineDeal[];
  opportunities?: GovernmentOpportunity[];
  singleOpportunity?: GovernmentOpportunity | null;
}

export default function FederalCaptureCalendarModal({
  isOpen,
  onClose,
  deals = [],
  opportunities = [],
  singleOpportunity = null
}: FederalCaptureCalendarModalProps) {
  const [syncedNotice, setSyncedNotice] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<'all' | 'final_submission' | 'questions_due' | 'red_team_freeze'>('all');

  // Generate milestone timeline across all provided deals / opportunities
  const allMilestones: FederalCaptureMilestone[] = useMemo(() => {
    const list: FederalCaptureMilestone[] = [];

    if (singleOpportunity) {
      list.push(...generateCaptureMilestones(
        singleOpportunity.solicitationNumber,
        singleOpportunity.title,
        singleOpportunity.agency,
        singleOpportunity.responseDeadline
      ));
    } else {
      // From pipeline deals
      deals.forEach(deal => {
        if (deal.submissionDeadline) {
          list.push(...generateCaptureMilestones(
            deal.solicitationNumber,
            deal.solicitationTitle,
            deal.agency,
            deal.submissionDeadline
          ));
        }
      });

      // From stored opportunities if deals are sparse
      if (deals.length === 0 && opportunities.length > 0) {
        opportunities.forEach(opp => {
          if (opp.responseDeadline) {
            list.push(...generateCaptureMilestones(
              opp.solicitationNumber,
              opp.title,
              opp.agency,
              opp.responseDeadline
            ));
          }
        });
      }
    }

    // Sort chronologically
    return list.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [deals, opportunities, singleOpportunity]);

  const filteredMilestones = useMemo(() => {
    if (filterType === 'all') return allMilestones;
    return allMilestones.filter(m => m.type === filterType);
  }, [allMilestones, filterType]);

  if (!isOpen) return null;

  const handleDownloadSingleIcs = (m: FederalCaptureMilestone) => {
    const event: CalendarEvent = {
      title: m.title,
      description: m.description,
      startDate: m.date,
      location: 'SAM.gov / Federal Agency Portal',
      url: getSamGovSearchUrl(m.solicitationNumber)
    };
    downloadIcsFile(event, `${m.solicitationNumber}_${m.type}.ics`);
    setSyncedNotice(`Downloaded .ics for ${m.solicitationNumber}`);
    setTimeout(() => setSyncedNotice(null), 3000);
  };

  const handleDownloadAllIcs = () => {
    // Generate multi-event .ics file
    allMilestones.forEach(m => {
      const event: CalendarEvent = {
        title: m.title,
        description: m.description,
        startDate: m.date,
        location: 'SAM.gov / Federal Agency Portal',
        url: getSamGovSearchUrl(m.solicitationNumber)
      };
      downloadIcsFile(event, `Federal_Capture_Master_Calendar_${m.solicitationNumber}.ics`);
    });
    setSyncedNotice(`Exported calendar files for all active milestones!`);
    setTimeout(() => setSyncedNotice(null), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center font-bold shadow-xs">
              <CalendarIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900 text-base">
                  {singleOpportunity ? `Capture Deadlines: ${singleOpportunity.solicitationNumber}` : 'Federal Capture Calendar & Deadline Sync'}
                </h3>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                  RFC 5545 & Google Cal
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Automated countdowns and 1-click calendar sync for questions due, red team freeze, and final submission
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="px-6 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-600">Filter Milestone:</span>
            <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-xs font-medium">
              <button
                type="button"
                onClick={() => setFilterType('all')}
                className={`px-2.5 py-1 rounded-md transition-all ${filterType === 'all' ? 'bg-white shadow-xs text-slate-900 font-bold' : 'text-slate-600 hover:text-slate-900'}`}
              >
                All ({allMilestones.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterType('final_submission')}
                className={`px-2.5 py-1 rounded-md transition-all ${filterType === 'final_submission' ? 'bg-white shadow-xs text-rose-700 font-bold' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Final Submissions
              </button>
              <button
                type="button"
                onClick={() => setFilterType('red_team_freeze')}
                className={`px-2.5 py-1 rounded-md transition-all ${filterType === 'red_team_freeze' ? 'bg-white shadow-xs text-amber-700 font-bold' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Red Team Freezes
              </button>
              <button
                type="button"
                onClick={() => setFilterType('questions_due')}
                className={`px-2.5 py-1 rounded-md transition-all ${filterType === 'questions_due' ? 'bg-white shadow-xs text-sky-700 font-bold' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Questions Due
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadAllIcs}
              className="px-3.5 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 font-bold text-xs flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
              title="Download standard .ICS file for Outlook, Apple Calendar, or defense networks"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Export All to .ICS</span>
            </button>
          </div>
        </div>

        {/* Notice feedback */}
        {syncedNotice && (
          <div className="mx-6 mt-3 px-4 py-2 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-800 flex items-center gap-2 animate-in fade-in shrink-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{syncedNotice}</span>
          </div>
        )}

        {/* Milestone Timeline List */}
        <div className="p-6 space-y-3.5 overflow-y-auto flex-1 bg-slate-50/50">
          {filteredMilestones.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <CalendarIcon className="w-10 h-10 text-slate-300 mx-auto" />
              <h4 className="font-bold text-slate-800 text-sm">No deadlines match this filter</h4>
              <p className="text-xs text-slate-500">Track an active federal solicitation to auto-populate the capture timeline.</p>
            </div>
          ) : (
            filteredMilestones.map(m => {
              const googleCalUrl = generateGoogleCalendarUrl({
                title: m.title,
                description: m.description,
                startDate: m.date,
                location: 'SAM.gov / Federal Portal',
                url: getSamGovSearchUrl(m.solicitationNumber)
              });

              return (
                <div 
                  key={m.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-slate-300 transition-all"
                >
                  <div className="flex items-start gap-3.5 flex-1">
                    <div className="w-12 text-center shrink-0">
                      <div className="text-[10px] uppercase font-bold text-slate-400">
                        {new Date(m.date).toLocaleDateString('en-US', { month: 'short' })}
                      </div>
                      <div className="text-xl font-bold font-mono text-slate-900 leading-tight">
                        {new Date(m.date).getDate()}
                      </div>
                      <div className="text-[9px] font-mono text-slate-400">
                        {new Date(m.date).getFullYear()}
                      </div>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${m.color}`}>
                          {m.stageName}
                        </span>
                        <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                          {m.solicitationNumber}
                        </span>
                        <span className="text-xs text-slate-400">·</span>
                        <span className="text-xs text-slate-600 truncate">{m.agency}</span>
                      </div>

                      <h4 className="font-bold text-slate-900 text-sm leading-snug">
                        {m.title}
                      </h4>

                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {m.description}
                      </p>

                      <div className="flex items-center gap-3 mt-2 text-xs text-slate-500 font-medium">
                        <span className="flex items-center gap-1 text-slate-700 font-bold">
                          <Clock className="w-3.5 h-3.5 text-amber-600" />
                          <span>{m.daysRemaining} days remaining</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Date: {m.date} (17:00 EST)</span>
                      </div>
                    </div>
                  </div>

                  {/* 1-Click Sync CTAs */}
                  <div className="flex items-center gap-2 shrink-0 border-t md:border-t-0 md:border-l border-slate-100 pt-3 md:pt-0 md:pl-4">
                    <button
                      type="button"
                      onClick={() => handleDownloadSingleIcs(m)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                      title="Download .ICS file for Outlook / Apple Calendar"
                    >
                      <Download className="w-3.5 h-3.5 text-slate-500" />
                      <span>.ICS</span>
                    </button>

                    <a
                      href={googleCalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1 shadow-xs transition-colors"
                      title="Add to Google Calendar"
                    >
                      <CalendarIcon className="w-3.5 h-3.5 text-blue-200" />
                      <span>Google Cal</span>
                      <ExternalLink className="w-3 h-3 text-blue-200" />
                    </a>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-600" />
            <span>FAR Subpart 15.201 compliance: Milestones calibrated to standard federal RFP submission timetables.</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-semibold rounded-xl text-xs transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
