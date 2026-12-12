import React, { useState } from 'react';
import { Play, CheckCircle2, X } from 'lucide-react';
import { VDRDocument, VDRTrackableLink, VDRViewingSession } from '../../types/vdr';

interface Props {
  document: VDRDocument;
  links: VDRTrackableLink[];
  onRecordSession: (session: VDRViewingSession) => void;
  onClose?: () => void;
}

export default function VDRLiveViewerSimulator({
  document,
  links,
  onRecordSession,
  onClose,
}: Props) {
  const [selectedLinkId, setSelectedLinkId] = useState<string>(links[0]?.id || '');
  const [viewerPersona, setViewerPersona] = useState<'deep_partner' | 'associate_skim' | 'forwarded_syndicate'>('deep_partner');
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulatedSuccess, setSimulatedSuccess] = useState(false);

  const handleSimulate = () => {
    setIsSimulating(true);
    setSimulatedSuccess(false);

    setTimeout(() => {
      const targetLink = links.find((l) => l.id === selectedLinkId) || links[0];
      const now = new Date();

      let dwellMap: { [slideNumber: number]: number } = {};
      let totalSecs = 0;
      let completion = 100;
      let viewerEmail = targetLink?.recipientEmail || 'partner@sequoiacap.com';
      let viewerName = targetLink?.recipientName ? `${targetLink.recipientName} (Simulated)` : 'Venture Partner';
      const firm = targetLink?.recipientFirm || 'Sequoia Capital';

      if (viewerPersona === 'deep_partner') {
        dwellMap = { 1: 14, 2: 35, 3: 58, 4: 26, 5: 115, 6: 42, 7: 38, 8: 74, 9: 28 };
        totalSecs = 430;
        completion = 100;
      } else if (viewerPersona === 'associate_skim') {
        dwellMap = { 1: 8, 2: 12, 3: 18, 4: 10, 5: 25, 6: 14 };
        totalSecs = 87;
        completion = 66;
        viewerEmail = 'associate-diligence@vc.com';
        viewerName = 'Diligence Associate';
      } else {
        dwellMap = { 1: 18, 2: 40, 3: 65, 4: 30, 5: 130, 6: 55, 7: 45, 8: 90, 9: 40 };
        totalSecs = 513;
        completion = 100;
        viewerEmail = 'managing-gp@syndicate-fund.com';
        viewerName = 'Managing General Partner';
      }

      const newSession: VDRViewingSession = {
        id: `sess-sim-${Date.now()}`,
        linkId: targetLink ? targetLink.id : 'vdr-link-sim',
        documentId: document.id,
        companyId: document.companyId,
        viewerEmail,
        viewerName,
        viewerFirm: firm,
        location: 'San Francisco, CA',
        device: 'MacBook Pro / Chrome',
        startedAt: new Date(now.getTime() - totalSecs * 1000).toISOString(),
        endedAt: now.toISOString(),
        totalDurationSeconds: totalSecs,
        completionPercentage: completion,
        slidesViewedCount: Object.keys(dwellMap).length,
        slideDwellTimes: dwellMap,
        downloaded: false,
      };

      onRecordSession(newSession);
      setIsSimulating(false);
      setSimulatedSuccess(true);
      setTimeout(() => setSimulatedSuccess(false), 4000);
    }, 650);
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Reader Activity Simulator</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Run a sample reading session to preview slide dwell times and analytics heatmaps.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {simulatedSuccess && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Session recorded
            </span>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close reader activity simulator"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label htmlFor="vdr-sim-link" className="block text-xs font-medium text-slate-700 mb-1">
            Trackable link
          </label>
          <select
            id="vdr-sim-link"
            value={selectedLinkId}
            onChange={(e) => setSelectedLinkId(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
          >
            {links.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.recipientFirm || 'Link'})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="vdr-sim-pattern" className="block text-xs font-medium text-slate-700 mb-1">
            Reading pattern
          </label>
          <select
            id="vdr-sim-pattern"
            value={viewerPersona}
            onChange={(e) => setViewerPersona(e.target.value as 'deep_partner' | 'associate_skim' | 'forwarded_syndicate')}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
          >
            <option value="deep_partner">Deep review (100% completion)</option>
            <option value="forwarded_syndicate">Forwarded decision-maker (high dwell)</option>
            <option value="associate_skim">Quick skim (66% completion)</option>
          </select>
        </div>

        <div className="flex items-end">
          <button
            type="button"
            onClick={handleSimulate}
            disabled={isSimulating}
            className="w-full bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold text-xs py-2 px-4 rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            {isSimulating ? (
              <>
                <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Simulating...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Run Sample Session</span>
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
