import React, { useState, useEffect } from 'react';
import { Calculator, X, Save, ArrowRight, DollarSign, PieChart, Percent, RefreshCw } from 'lucide-react';
import { Investor } from '../types';

interface TermSheetModelerModalProps {
  investor: Investor;
  onClose: () => void;
}

export default function TermSheetModelerModal({ investor, onClose }: TermSheetModelerModalProps) {
  const [preMoney, setPreMoney] = useState<number>(10000000);
  const [investmentAmount, setInvestmentAmount] = useState<number>(2500000);
  const [optionPool, setOptionPool] = useState<number>(10);
  const [liquidationPref, setLiquidationPref] = useState<number>(1);
  const [participating, setParticipating] = useState<boolean>(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Derived state (guarded against zero/negative inputs)
  const safePreMoney = Math.max(0, preMoney || 0);
  const safeInvestment = Math.max(0, investmentAmount || 0);
  const postMoney = safePreMoney + safeInvestment;
  const investorOwnership = postMoney > 0 ? (safeInvestment / postMoney) * 100 : 0;
  const optionPoolOwnership = Math.min(100, Math.max(0, optionPool));
  const founderOwnership = Math.max(0, 100 - investorOwnership - optionPoolOwnership);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Term Sheet Modeler"
      onClick={onClose}
      className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 bg-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0">
              <Calculator className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight text-slate-900">Term Sheet Modeler</h2>
              <p className="text-xs text-slate-500">Drafting NVCA terms with {investor.canonicalName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50/40">
          {/* Left Column: Inputs */}
          <div className="space-y-5 bg-white p-5 rounded-xl border border-slate-200">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 mb-3.5 flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-slate-500" />
                <span>Valuation & Investment</span>
              </h3>
              
              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Pre-Money Valuation ($)</label>
                  <input
                    type="number"
                    min={0}
                    step={250000}
                    value={preMoney}
                    onChange={(e) => setPreMoney(Number(e.target.value))}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Investment Amount ($)</label>
                  <input
                    type="number"
                    min={0}
                    step={100000}
                    value={investmentAmount}
                    onChange={(e) => setInvestmentAmount(Number(e.target.value))}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 focus:outline-hidden"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200">
              <h3 className="text-xs font-semibold text-slate-900 mb-3.5 flex items-center gap-1.5">
                <Percent className="w-3.5 h-3.5 text-slate-500" />
                <span>Equity & Dilution</span>
              </h3>
              
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-slate-700">Post-Money Option Pool</label>
                    <span className="text-xs font-mono tabular-nums font-semibold text-slate-900">{optionPool}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="30"
                    step="1"
                    value={optionPool}
                    onChange={(e) => setOptionPool(Number(e.target.value))}
                    className="w-full accent-slate-900 cursor-pointer"
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Liquidation Preference</label>
                    <select
                      value={liquidationPref}
                      onChange={(e) => setLiquidationPref(Number(e.target.value))}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono tabular-nums text-slate-900 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 focus:outline-hidden"
                    >
                      <option value={1}>1.0x</option>
                      <option value={1.5}>1.5x</option>
                      <option value={2}>2.0x</option>
                      <option value={3}>3.0x</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Participation</label>
                    <select
                      value={participating ? 'yes' : 'no'}
                      onChange={(e) => setParticipating(e.target.value === 'yes')}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 focus:outline-hidden"
                    >
                      <option value="no">Non-Participating</option>
                      <option value="yes">Participating</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Visualization */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <h3 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                  <PieChart className="w-3.5 h-3.5 text-slate-500" />
                  <span>Cap Table Preview</span>
                </h3>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {liquidationPref.toFixed(1)}x {participating ? 'Participating' : 'Non-Participating'}
                </span>
              </div>

              {/* Proportional Bar */}
              <div className="h-9 w-full flex rounded-lg overflow-hidden border border-slate-200 mb-5 bg-slate-100">
                <div style={{ width: `${founderOwnership}%` }} className="bg-slate-900 h-full transition-all duration-300" />
                <div style={{ width: `${investorOwnership}%` }} className="bg-blue-600 h-full transition-all duration-300" />
                <div style={{ width: `${optionPoolOwnership}%` }} className="bg-amber-500 h-full transition-all duration-300" />
              </div>

              {/* Legend & Stats (Hairline Table) */}
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 overflow-hidden">
                <div className="flex items-center justify-between px-3.5 py-3 bg-white">
                  <div className="flex items-center gap-2.5">
                    <span className="w-1 h-4 rounded-xs bg-slate-900 shrink-0" />
                    <span className="text-xs font-semibold text-slate-800">Founders / Existing</span>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-sm font-bold text-slate-900">{founderOwnership.toFixed(1)}%</div>
                    <div className="text-xs text-slate-500">${Math.round(postMoney * (founderOwnership / 100)).toLocaleString()}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between px-3.5 py-3 bg-white">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-1 h-4 rounded-xs bg-blue-600 shrink-0" />
                    <span className="text-xs font-semibold text-slate-800 truncate">{investor.canonicalName} (New)</span>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <div className="text-sm font-bold text-slate-900">{investorOwnership.toFixed(1)}%</div>
                    <div className="text-xs text-slate-500">${safeInvestment.toLocaleString()}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between px-3.5 py-3 bg-white">
                  <div className="flex items-center gap-2.5">
                    <span className="w-1 h-4 rounded-xs bg-amber-500 shrink-0" />
                    <span className="text-xs font-semibold text-slate-800">Option Pool</span>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-sm font-bold text-slate-900">{optionPoolOwnership.toFixed(1)}%</div>
                    <div className="text-xs text-slate-500">${Math.round(postMoney * (optionPoolOwnership / 100)).toLocaleString()}</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 flex justify-between items-baseline">
              <div>
                <span className="text-xs font-semibold text-slate-700 block">Post-Money Valuation</span>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  Pref Floor: ${(safeInvestment * liquidationPref).toLocaleString()}
                </span>
              </div>
              <span className="text-xl font-bold tracking-tight font-mono tabular-nums text-slate-900">
                ${postMoney.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-white flex justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Scenario</span>
          </button>
        </div>
      </div>
    </div>
  );
}
