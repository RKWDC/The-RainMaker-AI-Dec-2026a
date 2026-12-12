import React, { useState, useEffect } from 'react';
import { X, Sliders, Save, RotateCcw, Sparkles } from 'lucide-react';
import { CompanyICP } from '../../types';
import { useCompany } from '../../lib/companyContext';

interface ICPWeightCalibrationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ICPWeightCalibrationModal({ isOpen, onClose }: ICPWeightCalibrationModalProps) {
  const { activeCompany, updateCompany } = useCompany();
  
  const defaultWeights = {
    industry: 25,
    headcount: 25,
    techStack: 20,
    dealSize: 15,
    signals: 15
  };

  const [weights, setWeights] = useState(defaultWeights);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen && activeCompany?.icp) {
      setWeights({
        industry: activeCompany.icp.weightIndustry ?? defaultWeights.industry,
        headcount: activeCompany.icp.weightHeadcount ?? defaultWeights.headcount,
        techStack: activeCompany.icp.weightTechStack ?? defaultWeights.techStack,
        dealSize: activeCompany.icp.weightDealSize ?? defaultWeights.dealSize,
        signals: activeCompany.icp.weightSignals ?? defaultWeights.signals,
      });
    }
  }, [isOpen, activeCompany]);

  const total = weights.industry + weights.headcount + weights.techStack + weights.dealSize + weights.signals;

  const handleChange = (key: keyof typeof weights, value: string) => {
    setWeights(prev => ({ ...prev, [key]: parseInt(value, 10) || 0 }));
  };

  const handleSave = async () => {
    if (!activeCompany) return;
    setIsSaving(true);
    try {
      const updatedIcp: CompanyICP = {
        ...(activeCompany.icp || {
          targetIndustries: [],
          idealEmployeeRange: '',
          requiredTechStack: [],
          targetACV: '',
          keyBuyingSignals: [],
          gtmModel: 'B2B'
        }),
        weightIndustry: weights.industry,
        weightHeadcount: weights.headcount,
        weightTechStack: weights.techStack,
        weightDealSize: weights.dealSize,
        weightSignals: weights.signals,
      };
      
      await updateCompany(activeCompany.id, { icp: updatedIcp });
      onClose();
    } catch (e) {
      console.error("Failed to save weights", e);
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    setWeights(defaultWeights);
  };

  const applyPreset = (preset: 'tech' | 'signals' | 'enterprise') => {
    if (preset === 'tech') {
      setWeights({ industry: 15, headcount: 15, techStack: 40, dealSize: 10, signals: 20 });
    } else if (preset === 'signals') {
      setWeights({ industry: 20, headcount: 10, techStack: 15, dealSize: 15, signals: 40 });
    } else if (preset === 'enterprise') {
      setWeights({ industry: 20, headcount: 35, techStack: 15, dealSize: 20, signals: 10 });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
      
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-emerald-100 text-emerald-700 rounded-lg">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">ICP Match Recalibration</h2>
              <p className="text-xs text-slate-500">Adjust the weighting parameters for your Ideal Customer Profile</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto">
          {/* Total Bar */}
          <div className="mb-6 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex justify-between items-end mb-2">
              <span className="text-sm font-semibold text-slate-700">Total Distribution</span>
              <span className={`text-lg font-bold ${total === 100 ? 'text-emerald-600' : 'text-amber-600'}`}>
                {total}%
              </span>
            </div>
            <div className="h-2 flex rounded-full overflow-hidden bg-slate-200">
              <div style={{ width: `${(weights.industry / total) * 100}%` }} className="bg-blue-500 transition-all" title="Industry" />
              <div style={{ width: `${(weights.headcount / total) * 100}%` }} className="bg-indigo-500 transition-all" title="Headcount" />
              <div style={{ width: `${(weights.techStack / total) * 100}%` }} className="bg-purple-500 transition-all" title="Tech Stack" />
              <div style={{ width: `${(weights.dealSize / total) * 100}%` }} className="bg-emerald-500 transition-all" title="Deal Size" />
              <div style={{ width: `${(weights.signals / total) * 100}%` }} className="bg-amber-500 transition-all" title="Buying Signals" />
            </div>
            {total !== 100 && (
              <p className="text-xs text-amber-600 mt-2 font-medium flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                Scores will be automatically normalized to 100% proportionally.
              </p>
            )}
          </div>

          {/* Quick Presets */}
          <div className="mb-6">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Quick Presets</p>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => applyPreset('tech')} className="px-3 py-1.5 text-xs font-medium bg-purple-50 text-purple-700 border border-purple-200 rounded-lg hover:bg-purple-100 transition-colors">
                Tech-Heavy
              </button>
              <button onClick={() => applyPreset('signals')} className="px-3 py-1.5 text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200 rounded-lg hover:bg-amber-100 transition-colors">
                Signal-Driven
              </button>
              <button onClick={() => applyPreset('enterprise')} className="px-3 py-1.5 text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition-colors">
                Enterprise Focus
              </button>
              <button onClick={handleReset} className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-200 transition-colors ml-auto flex items-center gap-1">
                <RotateCcw className="w-3 h-3" /> Default
              </button>
            </div>
          </div>

          {/* Sliders */}
          <div className="space-y-5">
            {[
              { id: 'industry', label: 'Industry & Vertical Match', color: 'text-blue-600', val: weights.industry, desc: 'Alignment with target sectors and adjacent industries.' },
              { id: 'headcount', label: 'Headcount & Scale', color: 'text-indigo-600', val: weights.headcount, desc: 'Company size, employee tiers, and organizational scale.' },
              { id: 'techStack', label: 'Tech Stack Compatibility', color: 'text-purple-600', val: weights.techStack, desc: 'Presence of required integrations or complementary tools.' },
              { id: 'dealSize', label: 'ACV & Budget Fit', color: 'text-emerald-600', val: weights.dealSize, desc: 'Estimated purchasing power relative to your target deal size.' },
              { id: 'signals', label: 'Buying Signals & Urgency', color: 'text-amber-600', val: weights.signals, desc: 'Recent hiring, funding, tech adoption, or executive moves.' },
            ].map(param => (
              <div key={param.id} className="space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <label className={`text-sm font-bold ${param.color}`}>{param.label}</label>
                    <p className="text-[11px] text-slate-500">{param.desc}</p>
                  </div>
                  <span className="text-sm font-bold text-slate-900 bg-slate-100 px-2 py-1 rounded w-12 text-center">
                    {param.val}
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={param.val}
                  onChange={(e) => handleChange(param.id as keyof typeof weights, e.target.value)}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="p-5 border-t border-slate-100 bg-slate-50 flex justify-end gap-3 shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200 bg-slate-100 rounded-xl transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors flex items-center gap-2 shadow-sm disabled:opacity-50"
          >
            {isSaving ? (
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Apply & Recalculate
          </button>
        </div>
      </div>
    </div>
  );
}
