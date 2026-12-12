import React, { useState } from 'react';
import { Investor } from '../../types';
import { X, Sparkles, RefreshCw, Globe, DollarSign, Building2, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';

interface Props {
  selectedIds: string[];
  investors: Investor[];
  onClose: () => void;
  onUpdate: (ids: string[], updates: Partial<Investor>) => Promise<void>;
  onBatchUpdate?: (updatesList: Array<{ id: string; updates: Partial<Investor> }>) => Promise<void>;
}

interface EnrichmentSummary {
  total: number;
  enrichedCount: number;
  websitesFound: number;
  checkSizesUpdated: number;
  announcementsFound: number;
  partnersFound: number;
  details: Array<{
    name: string;
    website?: string;
    hasNewWebsite: boolean;
    checkRange?: string;
    announcement?: string;
  }>;
}

export default function BulkEnrichModal({ selectedIds, investors, onClose, onUpdate, onBatchUpdate }: Props) {
  const [isEnriching, setIsEnriching] = useState(false);
  const [progressStep, setProgressStep] = useState<string>('');
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [summary, setSummary] = useState<EnrichmentSummary | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selected = investors.filter(i => selectedIds.includes(i.id));

  const handleEnrich = async () => {
    setIsEnriching(true);
    setErrorMessage(null);
    setProgressPercent(0);
    setProgressStep(`Preparing ${selected.length} investment firms for AI research...`);

    const clientChunkSize = 7;
    const totalChunks = Math.ceil(selected.length / clientChunkSize);

    const accumulatedDetails: EnrichmentSummary['details'] = [];
    let totalWebsitesCount = 0;
    let totalCheckSizesCount = 0;
    let totalAnnouncementsCount = 0;
    let totalPartnersCount = 0;
    let totalEnrichedCount = 0;

    try {
      for (let chunkIdx = 0; chunkIdx < totalChunks; chunkIdx++) {
        const start = chunkIdx * clientChunkSize;
        const currentChunk = selected.slice(start, start + clientChunkSize);

        setProgressStep(
          `Batch ${chunkIdx + 1} of ${totalChunks}: Researching ${currentChunk.map(c => c.canonicalName).slice(0, 3).join(', ')}${currentChunk.length > 3 ? '...' : ''} with Google Search grounding...`
        );

        const payload = {
          investors: currentChunk.map(inv => ({
            id: inv.id,
            name: inv.canonicalName,
            canonicalName: inv.canonicalName,
            website: inv.website || '',
            headquarters: inv.headquarters || '',
          })),
          enrichmentList: currentChunk.map(inv => inv.canonicalName),
          count: currentChunk.length
        };

        const res = await fetch('/api/gemini/bulk-enrich-investors', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        const rawText = await res.text();
        
        // Handle HTML responses gracefully (e.g. 504 Gateway Timeout or Cloud Run proxy HTML error)
        if (rawText.trim().startsWith('<') || rawText.includes('<!DOCTYPE') || rawText.includes('<!doctype')) {
          console.warn(`Gateway timeout or proxy HTML response received for batch ${chunkIdx + 1}:`, rawText);
          throw new Error(
            `Network timeout on batch ${chunkIdx + 1}. The server took too long to respond. Please try enriching in smaller batches or retry.`
          );
        }

        let data: any = {};
        try {
          data = JSON.parse(rawText);
        } catch (parseErr) {
          throw new Error(`Invalid response format from server on batch ${chunkIdx + 1}.`);
        }

        if (!res.ok || data.error) {
          throw new Error(data.error || `Server error (${res.status}) on batch ${chunkIdx + 1}`);
        }

        let enrichedInvestors: any[] = [];
        if (Array.isArray(data.results)) {
          enrichedInvestors = data.results;
        } else if (data.result) {
          try {
            enrichedInvestors = JSON.parse(data.result);
          } catch {
            enrichedInvestors = [];
          }
        }

        // Process chunk results
        const batchUpdates: Array<{ id: string; updates: Partial<Investor> }> = [];

        for (const inv of currentChunk) {
          const found = enrichedInvestors.find((item: any) => 
            (item.id && String(item.id) === String(inv.id)) ||
            (item.name && item.name.toLowerCase() === inv.canonicalName.toLowerCase()) ||
            (item.canonicalName && item.canonicalName.toLowerCase() === inv.canonicalName.toLowerCase())
          );

          const updates: Partial<Investor> = {};
          let hasNewWeb = false;

          if (found) {
            // Website
            if (found.website && typeof found.website === 'string' && found.website.trim()) {
              let cleanUrl = found.website.trim();
              if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
                cleanUrl = `https://${cleanUrl}`;
              }
              if (cleanUrl.endsWith('/')) {
                cleanUrl = cleanUrl.slice(0, -1);
              }
              if (cleanUrl !== inv.website) {
                updates.website = cleanUrl;
                hasNewWeb = true;
                totalWebsitesCount++;
              }
            }

            // Headquarters
            if (found.headquarters && (!inv.headquarters || inv.headquarters.trim() === '')) {
              updates.headquarters = found.headquarters.trim();
            }

            // Stages
            if (Array.isArray(found.stages) && found.stages.length > 0) {
              if (!inv.stages || inv.stages.length === 0) {
                updates.stages = found.stages;
              }
            }

            // Sectors
            if (Array.isArray(found.sectors) && found.sectors.length > 0) {
              if (!inv.sectors || inv.sectors.length === 0) {
                updates.sectors = found.sectors;
              }
            }

            // Investor Types
            if (Array.isArray(found.investorTypes) && found.investorTypes.length > 0) {
              updates.investorTypes = found.investorTypes;
            }

            // Check sizes
            const minVal = Number(found.minCheck);
            const maxVal = Number(found.maxCheck);
            if (!isNaN(minVal) && minVal > 0 && minVal !== inv.initialCheckMin) {
              updates.initialCheckMin = minVal;
              totalCheckSizesCount++;
            }
            if (!isNaN(maxVal) && maxVal > 0 && maxVal !== inv.initialCheckMax) {
              updates.initialCheckMax = maxVal;
            }

            // Latest Announcement
            if (found.latestAnnouncement && typeof found.latestAnnouncement === 'string' && found.latestAnnouncement.trim()) {
              updates.latestAnnouncement = found.latestAnnouncement.trim();
              totalAnnouncementsCount++;
            }

            // Verified Partners (populate when investor has no existing partners)
            if (Array.isArray(found.partners) && found.partners.length > 0 && (!inv.partners || inv.partners.length === 0)) {
              updates.partners = found.partners;
              totalPartnersCount += found.partners.length;
            }
          }

          if (Object.keys(updates).length > 0) {
            batchUpdates.push({ id: inv.id, updates });
            totalEnrichedCount++;
          }

          const effectiveWeb = updates.website || inv.website;
          const minC = updates.initialCheckMin ?? inv.initialCheckMin;
          const maxC = updates.initialCheckMax ?? inv.initialCheckMax;
          const checkRangeStr = minC || maxC 
            ? `$${minC ? (minC >= 1e6 ? `${(minC / 1e6).toFixed(1)}M` : `${(minC / 1e3).toFixed(0)}k`) : '0'} - $${maxC ? (maxC >= 1e6 ? `${(maxC / 1e6).toFixed(1)}M` : `${(maxC / 1e3).toFixed(0)}k`) : '?'}`
            : undefined;

          accumulatedDetails.push({
            name: inv.canonicalName,
            website: effectiveWeb,
            hasNewWebsite: hasNewWeb,
            checkRange: checkRangeStr,
            announcement: updates.latestAnnouncement || inv.latestAnnouncement
          });
        }

        // Commit this chunk's updates immediately to Firestore
        if (batchUpdates.length > 0) {
          if (onBatchUpdate) {
            await onBatchUpdate(batchUpdates);
          } else {
            for (const item of batchUpdates) {
              await onUpdate([item.id], item.updates);
            }
          }
        }

        const completedCount = Math.min((chunkIdx + 1) * clientChunkSize, selected.length);
        const percent = Math.round((completedCount / selected.length) * 100);
        setProgressPercent(percent);
      }

      setSummary({
        total: selected.length,
        enrichedCount: totalEnrichedCount,
        websitesFound: totalWebsitesCount,
        checkSizesUpdated: totalCheckSizesCount,
        announcementsFound: totalAnnouncementsCount,
        partnersFound: totalPartnersCount,
        details: accumulatedDetails
      });

    } catch (e: any) {
      console.error('Enrichment failed:', e);
      setErrorMessage(e.message || 'Enrichment failed. Please try again.');
    } finally {
      setIsEnriching(false);
      setProgressStep('');
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-600">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">AI Batch Enrichment</h3>
              <p className="text-[11px] text-slate-500">Google Search grounded live investor intelligence</p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            disabled={isEnriching}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-md transition-colors disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6">
          {!summary ? (
            <div className="space-y-5">
              <div className="bg-indigo-50/70 border border-indigo-100 rounded-xl p-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-indigo-950">
                      Enrich {selected.length} Selected Firm{selected.length !== 1 ? 's' : ''}
                    </h4>
                    <p className="text-xs text-indigo-800/90 mt-1 leading-relaxed">
                      AI will research each specific firm using Google Search grounding to uncover official websites, verified headquarters, stages, check sizes, and recent investments.
                    </p>
                  </div>
                </div>
              </div>

              {/* What will be enriched */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                  <Globe className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div>
                    <span className="font-semibold text-slate-800 block">Official Websites</span>
                    <span className="text-[10px] text-slate-500">Live search & https:// validation</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                  <DollarSign className="w-4 h-4 text-indigo-600 shrink-0" />
                  <div>
                    <span className="font-semibold text-slate-800 block">Check Size Ranges</span>
                    <span className="text-[10px] text-slate-500">Min/max initial funding checks</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                  <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <div>
                    <span className="font-semibold text-slate-800 block">HQ & Focus Sectors</span>
                    <span className="text-[10px] text-slate-500">Geographic & sector alignment</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                  <Sparkles className="w-4 h-4 text-purple-600 shrink-0" />
                  <div>
                    <span className="font-semibold text-slate-800 block">Recent Activity</span>
                    <span className="text-[10px] text-slate-500">Latest portfolio investments</span>
                  </div>
                </div>
              </div>

              {/* Preview of firms */}
              <div>
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-2">
                  Target Firms ({selected.length})
                </span>
                <div className="max-h-28 overflow-y-auto border border-slate-200 rounded-lg p-2 bg-slate-50/50 flex flex-wrap gap-1.5">
                  {selected.map(inv => (
                    <span 
                      key={inv.id} 
                      className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-slate-200 text-slate-700 rounded text-[11px] font-medium shadow-2xs"
                    >
                      {inv.canonicalName}
                      {inv.website ? (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Website known" />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400" title="Missing website" />
                      )}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-3 mt-1.5 text-[10px] text-slate-400">
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" /> Missing website (will be researched)
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Website present
                  </span>
                </div>
              </div>

              {/* Progress Bar & Status */}
              {isEnriching && (
                <div className="p-3.5 bg-indigo-50 border border-indigo-200 rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-indigo-900">
                    <div className="flex items-center gap-2">
                      <RefreshCw className="w-4 h-4 text-indigo-600 animate-spin" />
                      <span>Enriching in progress...</span>
                    </div>
                    <span className="text-indigo-700 font-bold">{progressPercent}%</span>
                  </div>

                  {/* Visual Progress Bar */}
                  <div className="w-full bg-indigo-200/60 rounded-full h-2 overflow-hidden">
                    <div 
                      className="bg-indigo-600 h-2 rounded-full transition-all duration-300 ease-out"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>

                  <p className="text-[11px] text-indigo-700 truncate">{progressStep}</p>
                </div>
              )}

              {errorMessage && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-xs text-rose-800">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold block">Enrichment Error</span>
                    <span>{errorMessage}</span>
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isEnriching}
                  className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-xs transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleEnrich}
                  disabled={isEnriching || selected.length === 0}
                  className="flex-[2] py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition-all shadow-md shadow-indigo-600/20 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isEnriching ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Enriching {selected.length} Firms ({progressPercent}%)...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Start AI Enrichment
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            /* Results Summary */
            <div className="space-y-5">
              <div className="text-center py-2">
                <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-3 shadow-xs">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="text-base font-bold text-slate-900">Enrichment Complete!</h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Successfully researched and updated {summary.enrichedCount} out of {summary.total} selected firms.
                </p>
              </div>

              {/* Metric stats */}
              <div className="grid grid-cols-4 gap-2">
                <div className="p-3 bg-emerald-50/70 border border-emerald-100 rounded-xl text-center">
                  <span className="text-lg font-bold text-emerald-700 block">{summary.websitesFound}</span>
                  <span className="text-[10px] text-emerald-800 font-medium">Websites</span>
                </div>
                <div className="p-3 bg-indigo-50/70 border border-indigo-100 rounded-xl text-center">
                  <span className="text-lg font-bold text-indigo-700 block">{summary.checkSizesUpdated}</span>
                  <span className="text-[10px] text-indigo-800 font-medium">Check Sizes</span>
                </div>
                <div className="p-3 bg-purple-50/70 border border-purple-100 rounded-xl text-center">
                  <span className="text-lg font-bold text-purple-700 block">{summary.announcementsFound}</span>
                  <span className="text-[10px] text-purple-800 font-medium">Recent Intel</span>
                </div>
                <div className="p-3 bg-sky-50/70 border border-sky-100 rounded-xl text-center">
                  <span className="text-lg font-bold text-sky-700 block">{summary.partnersFound}</span>
                  <span className="text-[10px] text-sky-800 font-medium">Partners</span>
                </div>
              </div>

              {/* Detail list */}
              <div>
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1.5">
                  Updated Firms Summary
                </span>
                <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs">
                  {summary.details.map((item, idx) => (
                    <div key={idx} className="p-2.5 flex items-center justify-between hover:bg-slate-50">
                      <div className="min-w-0 pr-2">
                        <span className="font-semibold text-slate-900 block truncate">{item.name}</span>
                        {item.website ? (
                          <a 
                            href={item.website} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="text-[11px] text-indigo-600 hover:underline flex items-center gap-1 truncate"
                          >
                            <Globe className="w-3 h-3 shrink-0" />
                            {item.website.replace(/^https?:\/\//, '')}
                          </a>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">No public domain found</span>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        {item.hasNewWebsite && (
                          <span className="inline-block px-1.5 py-0.5 bg-emerald-100 text-emerald-700 text-[10px] font-semibold rounded">
                            Website Added
                          </span>
                        )}
                        {item.checkRange && (
                          <span className="block text-[10px] text-slate-500 mt-0.5">{item.checkRange}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Close Button */}
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition-all shadow-md shadow-indigo-600/20 flex items-center justify-center gap-1.5"
              >
                <span>View Updated Entries on Grid</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
