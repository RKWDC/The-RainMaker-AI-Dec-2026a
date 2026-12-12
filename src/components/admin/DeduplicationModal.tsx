import React, { useState, useEffect, useMemo } from 'react';
import { Investor } from '../../types';
import stringSimilarity from 'string-similarity';
import { X, GitMerge, AlertTriangle, ArrowRight } from 'lucide-react';

interface Props {
  investors: Investor[];
  onClose: () => void;
  onMerge: (primaryId: string, duplicateId: string, mergedData: Partial<Investor>) => Promise<void>;
}

export default function DeduplicationModal({ investors, onClose, onMerge }: Props) {
  const [pairs, setPairs] = useState<[Investor, Investor][]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isMerging, setIsMerging] = useState(false);

  useEffect(() => {
    // Find duplicates
    const foundPairs: [Investor, Investor][] = [];
    const checked = new Set<string>();

    for (let i = 0; i < investors.length; i++) {
      const invA = investors[i];
      if (checked.has(invA.id)) continue;
      
      for (let j = i + 1; j < investors.length; j++) {
        const invB = investors[j];
        if (checked.has(invB.id)) continue;

        let isDup = false;
        if (invA.website && invB.website && invA.website === invB.website) {
          isDup = true;
        } else if (invA.canonicalName && invB.canonicalName) {
          const sim = stringSimilarity.compareTwoStrings(invA.canonicalName.toLowerCase(), invB.canonicalName.toLowerCase());
          if (sim > 0.85) isDup = true;
        }

        if (isDup) {
          foundPairs.push([invA, invB]);
          checked.add(invB.id);
          break; // move to next invA
        }
      }
    }
    setPairs(foundPairs);
  }, [investors]);

  const handleMerge = async (primary: Investor, duplicate: Investor) => {
    setIsMerging(true);
    try {
      // Create merged data choosing from primary, fallback to duplicate
      const primaryAdded = primary.addedAt || primary.addedDateTime;
      const dupAdded = duplicate.addedAt || duplicate.addedDateTime;
      let mergedAdded = primaryAdded || dupAdded;
      if (primaryAdded && dupAdded) {
        try {
          mergedAdded = new Date(dupAdded).getTime() < new Date(primaryAdded).getTime() ? dupAdded : primaryAdded;
        } catch {}
      }

      const mergedData: Partial<Investor> = {
        canonicalName: primary.canonicalName || duplicate.canonicalName,
        headquarters: primary.headquarters || duplicate.headquarters,
        website: primary.website || duplicate.website,
        latestAnnouncement: primary.latestAnnouncement || duplicate.latestAnnouncement,
        investorTypes: primary.investorTypes?.length ? primary.investorTypes : duplicate.investorTypes,
        stages: primary.stages?.length ? primary.stages : duplicate.stages,
        sectors: primary.sectors?.length ? primary.sectors : duplicate.sectors,
        initialCheckMin: primary.initialCheckMin || duplicate.initialCheckMin,
        initialCheckMax: primary.initialCheckMax || duplicate.initialCheckMax,
        addedAt: mergedAdded,
        lastCleanedUp: new Date().toISOString(),
        lastAnnouncementResearch: primary.lastAnnouncementResearch || duplicate.lastAnnouncementResearch || undefined,
      };
      
      await onMerge(primary.id, duplicate.id, mergedData);
      
      // Move to next
      if (currentIndex < pairs.length - 1) {
        setCurrentIndex(c => c + 1);
      } else {
        onClose();
      }
    } catch (e) {
      console.error(e);
      alert("Failed to merge");
    } finally {
      setIsMerging(false);
    }
  };

  if (pairs.length === 0) {
    return (
      <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl text-center">
          <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-6 h-6 text-emerald-600" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-2">No Duplicates Found</h3>
          <p className="text-slate-600 text-sm mb-6">Your directory looks clean!</p>
          <button onClick={onClose} className="w-full px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-800 font-semibold text-sm transition-colors">
            Close
          </button>
        </div>
      </div>
    );
  }

  const currentPair = pairs[currentIndex];
  const [invA, invB] = currentPair;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[90vh]">
        <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50 rounded-t-2xl">
          <div className="flex items-center gap-2 text-indigo-700">
            <GitMerge className="w-5 h-5" />
            <h3 className="text-sm font-bold">Merge Resolution ({currentIndex + 1} of {pairs.length})</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-6 flex-1 overflow-auto bg-slate-50/50">
          <div className="grid grid-cols-2 gap-6 relative">
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-white border border-slate-200 rounded-full flex items-center justify-center shadow-sm z-10">
              <ArrowRight className="w-4 h-4 text-slate-400" />
            </div>
            
            {/* Left Card */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm relative overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-1 bg-indigo-500"></div>
              <h4 className="font-bold text-lg text-slate-900 mb-4">{invA.canonicalName}</h4>
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-3 border-b border-slate-100 pb-2"><span className="text-slate-500 font-semibold">Website</span><span className="col-span-2 text-slate-800 truncate">{invA.website || '-'}</span></div>
                <div className="grid grid-cols-3 border-b border-slate-100 pb-2"><span className="text-slate-500 font-semibold">HQ</span><span className="col-span-2 text-slate-800">{invA.headquarters || '-'}</span></div>
                <div className="grid grid-cols-3 border-b border-slate-100 pb-2"><span className="text-slate-500 font-semibold">Types</span><span className="col-span-2 text-slate-800">{invA.investorTypes?.join(', ') || '-'}</span></div>
                <div className="grid grid-cols-3 border-b border-slate-100 pb-2"><span className="text-slate-500 font-semibold">Stages</span><span className="col-span-2 text-slate-800">{invA.stages?.join(', ') || '-'}</span></div>
                <div className="grid grid-cols-3 pb-2"><span className="text-slate-500 font-semibold">Sectors</span><span className="col-span-2 text-slate-800">{invA.sectors?.join(', ') || '-'}</span></div>
              </div>
              <button 
                onClick={() => handleMerge(invA, invB)}
                disabled={isMerging}
                className="mt-6 w-full py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-lg transition-colors border border-indigo-200 text-sm"
              >
                Keep this as Primary
              </button>
            </div>

            {/* Right Card */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm relative overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-1 bg-amber-500"></div>
              <h4 className="font-bold text-lg text-slate-900 mb-4">{invB.canonicalName}</h4>
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-3 border-b border-slate-100 pb-2"><span className="text-slate-500 font-semibold">Website</span><span className="col-span-2 text-slate-800 truncate">{invB.website || '-'}</span></div>
                <div className="grid grid-cols-3 border-b border-slate-100 pb-2"><span className="text-slate-500 font-semibold">HQ</span><span className="col-span-2 text-slate-800">{invB.headquarters || '-'}</span></div>
                <div className="grid grid-cols-3 border-b border-slate-100 pb-2"><span className="text-slate-500 font-semibold">Types</span><span className="col-span-2 text-slate-800">{invB.investorTypes?.join(', ') || '-'}</span></div>
                <div className="grid grid-cols-3 border-b border-slate-100 pb-2"><span className="text-slate-500 font-semibold">Stages</span><span className="col-span-2 text-slate-800">{invB.stages?.join(', ') || '-'}</span></div>
                <div className="grid grid-cols-3 pb-2"><span className="text-slate-500 font-semibold">Sectors</span><span className="col-span-2 text-slate-800">{invB.sectors?.join(', ') || '-'}</span></div>
              </div>
              <button 
                onClick={() => handleMerge(invB, invA)}
                disabled={isMerging}
                className="mt-6 w-full py-2 bg-amber-50 hover:bg-amber-100 text-amber-700 font-bold rounded-lg transition-colors border border-amber-200 text-sm"
              >
                Keep this as Primary
              </button>
            </div>
          </div>
          
          <div className="text-center mt-6">
            <button 
              onClick={() => {
                if (currentIndex < pairs.length - 1) setCurrentIndex(c => c + 1);
                else onClose();
              }}
              className="px-4 py-2 text-slate-500 font-medium hover:bg-slate-200 rounded-lg text-sm transition-colors"
            >
              Skip Pair
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
