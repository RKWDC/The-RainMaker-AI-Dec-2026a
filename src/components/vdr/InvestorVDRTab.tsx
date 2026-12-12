import React, { useState, useEffect } from 'react';
import { useCompany } from '../../lib/companyContext';
import { Investor } from '../../types';
import { VDRViewingSession, VDRTrackableLink } from '../../types/vdr';
import { loadCompanyVDRSessions, loadCompanyVDRLinks } from '../../lib/vdrStorage';
import { FileText, Clock, ExternalLink, Activity, Lock, AlertTriangle } from 'lucide-react';

interface InvestorVDRTabProps {
  investor: Investor;
}

export default function InvestorVDRTab({ investor }: InvestorVDRTabProps) {
  const { activeCompany } = useCompany();
  const [sessions, setSessions] = useState<VDRViewingSession[]>([]);
  const [links, setLinks] = useState<VDRTrackableLink[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadVDRData() {
      if (!activeCompany?.id) return;
      setLoading(true);
      try {
        const allSessions = await loadCompanyVDRSessions(activeCompany.id);
        const allLinks = await loadCompanyVDRLinks(activeCompany.id);
        
        // Find links assigned to this investor
        const investorLinks = allLinks.filter(l => l.associatedInvestorId === investor.id);
        
        // Find sessions for these links, or sessions matching the investor's firm name
        const investorSessions = allSessions.filter(s => {
          return investorLinks.some(l => l.id === s.linkId) || 
                 (s.viewerFirm && s.viewerFirm.toLowerCase().includes(investor.canonicalName.toLowerCase()));
        });

        setLinks(investorLinks);
        setSessions(investorSessions.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()));
      } catch (e) {
        console.error("Failed to load VDR data", e);
      } finally {
        setLoading(false);
      }
    }
    loadVDRData();
  }, [investor.id, activeCompany?.id, investor.canonicalName]);

  if (loading) {
    return <div className="text-center p-8 text-slate-500 text-xs">Loading telemetry data...</div>;
  }

  if (sessions.length === 0 && links.length === 0) {
    return (
      <div className="text-center bg-slate-50 border border-slate-200 border-dashed rounded-xl p-8 space-y-3">
        <Lock className="w-6 h-6 text-slate-400 mx-auto" />
        <h3 className="text-sm font-bold text-slate-800">No Data Room Engagement</h3>
        <p className="text-xs text-slate-500">
          This investor has not been sent any trackable links or viewed your pitch deck yet. 
          Use the Data Room to generate a secure, trackable link.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {sessions.map(session => (
        <div key={session.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
          <div className="flex justify-between items-start">
            <div>
              <h4 className="text-sm font-bold text-slate-900">{session.viewerName || session.viewerEmail}</h4>
              <p className="text-xs text-slate-500">{session.viewerFirm} • {new Date(session.startedAt).toLocaleString()}</p>
            </div>
            <div className="text-right">
              <span className="text-lg font-mono font-bold text-emerald-600">{session.completionPercentage}%</span>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider">Completion</p>
            </div>
          </div>
          
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 text-center">
              <Clock className="w-4 h-4 text-indigo-500 mx-auto mb-1" />
              <div className="text-xs font-bold text-slate-900">{session.totalDurationSeconds}s</div>
              <div className="text-[10px] text-slate-500 uppercase">Total Dwell</div>
            </div>
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 text-center">
              <Activity className="w-4 h-4 text-blue-500 mx-auto mb-1" />
              <div className="text-xs font-bold text-slate-900">{session.slidesViewedCount} Slides</div>
              <div className="text-[10px] text-slate-500 uppercase">Viewed</div>
            </div>
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 text-center">
              <FileText className="w-4 h-4 text-amber-500 mx-auto mb-1" />
              <div className="text-xs font-bold text-slate-900">{session.device || 'Desktop'}</div>
              <div className="text-[10px] text-slate-500 uppercase">Device</div>
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-slate-100">
            <h5 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Slide-by-Slide Dwell Time (Seconds)</h5>
            <div className="flex items-center gap-1 overflow-x-auto pb-1">
              {Object.entries(session.slideDwellTimes || {}).map(([sNum, dwell]) => {
                const dwellNum = Number(dwell) || 0;
                return (
                  <div 
                    key={sNum}
                    className={`shrink-0 w-8 h-10 rounded text-xs font-mono font-bold flex flex-col items-center justify-center ${
                      dwellNum > 45 ? 'bg-blue-600 text-white' : dwellNum > 15 ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                    title={`Slide ${sNum}: ${dwellNum}s`}
                  >
                    <span className="text-[9px] opacity-70">S{sNum}</span>
                    <span>{dwellNum}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
