import React, { useState, useEffect } from 'react';
import {
  X, CheckCircle2, Copy, Check, ShieldCheck, ArrowRight
} from 'lucide-react';
import { B2B_FRAMEWORK_PRINCIPLES } from '../../lib/outreachFramework';

interface B2BOutreachFrameworkModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyTemplate?: (templateText: string, suggestedSubject: string) => void;
  targetAccountName?: string;
  targetContactName?: string;
  senderCompanyName?: string;
}

const CADENCE_STEPS = [
  {
    touch: 'Touch 1',
    day: 'Day 1',
    channel: 'Email',
    name: 'The Observation Anchor',
    words: '< 75 words',
    desc: 'Hyper-personalized initial touch leading with a verified buying signal or technographic observation, followed by a low-friction interest CTA.',
    replyYield: '21% of replies'
  },
  {
    touch: 'Touch 2',
    day: 'Day 3–4',
    channel: 'LinkedIn Message',
    name: 'The Peer Pattern Interrupt',
    words: '< 45 words',
    desc: 'Lightweight context touch referencing company updates without a hard pitch to build multi-channel familiarity.',
    replyYield: '14% of replies'
  },
  {
    touch: 'Touch 3',
    day: 'Day 7–8',
    channel: 'Email (Threaded)',
    name: 'The Quantified Peer Proof',
    words: '< 80 words',
    desc: 'Delivers a concrete peer benchmark or architectural comparison directly inside the original email thread.',
    replyYield: '19% of replies'
  },
  {
    touch: 'Touch 4',
    day: 'Day 11–13',
    channel: 'Phone / Voicemail',
    name: 'The Human Voice Touchpoint',
    words: '20-sec script',
    desc: 'Brief, friendly voicemail referencing the email note. Increases subsequent email reply likelihood by up to 31%.',
    replyYield: '13% of replies'
  },
  {
    touch: 'Touch 5',
    day: 'Day 16–18',
    channel: 'Email (Threaded)',
    name: 'Respectful Permission-to-Close',
    words: '< 65 words',
    desc: 'Respectfully assumes timing is not right and offers to close the loop, prompting high-intent replies.',
    replyYield: '33% of replies'
  }
];

export function B2BOutreachFrameworkModal({
  isOpen,
  onClose,
  onApplyTemplate,
  targetAccountName = 'Target Account',
  targetContactName = 'Decision Maker',
  senderCompanyName = 'Our Platform'
}: B2BOutreachFrameworkModalProps) {
  const [activeTab, setActiveTab] = useState<'formula' | 'cadence' | 'benchmarks'>('formula');
  const [copiedTemplate, setCopiedTemplate] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const firstName = targetContactName.split(' ')[0] || 'there';

  const sampleTemplate = `Hi ${firstName},

Noticed ${targetAccountName}'s recent infrastructure expansion following your latest engineering milestones.

Rapid scaling across enterprise workloads often introduces compliance audit bottlenecks and latency drag across developer release cycles.

We helped peer engineering teams reduce compliance turnaround from three weeks to four hours with zero architectural refactoring.

Worth a brief exchange to see how the benchmarks compare with your current stack?

Best regards,
${senderCompanyName}`;

  const sampleSubject = `Question Regarding ${targetAccountName}`;

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedTemplate(key);
    setTimeout(() => setCopiedTemplate(null), 2200);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px] animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="B2B Cold Outreach Framework Guide"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 bg-white border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-bold tracking-tight text-slate-900">
                B2B Cold Outreach Framework Guide
              </h3>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-xs font-medium text-slate-500">Research Grounded</span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Based on 3.4M+ analyzed outbound emails, conversation intelligence, and conversion benchmarks.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Outreach Framework Guide"
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented Tab Switcher */}
        <div className="px-6 py-3 bg-slate-50/70 border-b border-slate-200 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200/80 rounded-xl overflow-x-auto max-w-full">
            {(
              [
                { id: 'formula', label: '4-Part B2B Formula' },
                { id: 'cadence', label: '5-Touch Cadence' },
                { id: 'benchmarks', label: 'Research Benchmarks' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === 'formula' && (
            <div className="space-y-6">
              {/* Executive Summary */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <div className="text-xs font-semibold text-slate-900">
                  Core Cold Outreach Principle
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Executives spend an average of <span className="font-semibold text-slate-900 tabular-nums">2.7 seconds</span> scanning a cold email on mobile. Messages structured in 4 concise sentences under 75 words earn up to <span className="font-semibold text-slate-900 tabular-nums">42%</span> higher reply rates than 150+ word pitches.
                </p>
              </div>

              {/* 4 Principles Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {B2B_FRAMEWORK_PRINCIPLES.map((p) => (
                  <div
                    key={p.step}
                    className="border border-slate-200 rounded-xl p-4 bg-white flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-semibold text-slate-500 tabular-nums">
                          0{p.step}.
                        </span>
                        <span className="font-semibold text-emerald-700 tabular-nums">
                          {p.benchmarkStat}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900">{p.name}</h4>
                      <p className="text-xs text-slate-600 leading-relaxed">{p.description}</p>
                    </div>

                    <div className="space-y-2 pt-3 border-t border-slate-100 text-xs">
                      <div className="p-2.5 rounded-lg bg-rose-50/50 border border-rose-200/70 text-rose-950">
                        <span className="text-[11px] font-semibold text-rose-700 block mb-0.5">Avoid</span>
                        <span className="italic">&ldquo;{p.badExample}&rdquo;</span>
                      </div>
                      <div className="p-2.5 rounded-lg bg-emerald-50/50 border border-emerald-200/70 text-emerald-950">
                        <span className="text-[11px] font-semibold text-emerald-700 block mb-0.5">Proven Pattern</span>
                        <span className="font-medium">&ldquo;{p.goodExample}&rdquo;</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Complete Blueprint */}
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-semibold text-slate-900">Complete 4-Part Blueprint</span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-slate-500 font-mono tabular-nums">&lt; 75 words</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(sampleTemplate, 'modal-sample')}
                      className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-200 whitespace-nowrap"
                    >
                      {copiedTemplate === 'modal-sample' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-slate-500" />
                      )}
                      <span>{copiedTemplate === 'modal-sample' ? 'Copied' : 'Copy Blueprint'}</span>
                    </button>
                    {onApplyTemplate && (
                      <button
                        type="button"
                        onClick={() => {
                          onApplyTemplate(sampleTemplate, sampleSubject);
                          onClose();
                        }}
                        className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>Apply to Draft</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-4 bg-white text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                  {sampleTemplate}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'cadence' && (
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1">
                <div className="font-semibold text-slate-900">Multi-Touch Conversion Cadence</div>
                <p className="text-slate-600 leading-relaxed">
                  Only 21% of replies happen on Touch 1. A disciplined 5-touch sequence balances spacing, multi-channel pattern interrupts, and respectful breakup notes to maximize reply yield.
                </p>
              </div>

              <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 bg-white overflow-hidden">
                {CADENCE_STEPS.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-slate-900">
                          {item.touch}: {item.name}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="font-mono text-slate-600 tabular-nums">{item.day}</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-slate-500">{item.channel}</span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                    </div>

                    <div className="flex sm:flex-col items-end gap-0.5 shrink-0 text-right tabular-nums">
                      <span className="text-xs font-semibold text-emerald-700">{item.replyYield}</span>
                      <span className="text-[11px] text-slate-400 font-mono">{item.words}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'benchmarks' && (
            <div className="space-y-5">
              {/* Hairline 3-Column Benchmark Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-white overflow-hidden">
                <div className="p-5 space-y-1">
                  <div className="text-xs font-medium text-slate-500">Optimal Word Count</div>
                  <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums">50 – 75</div>
                  <p className="text-xs text-slate-500 leading-relaxed pt-1">
                    50–75 word emails achieve a 42% response rate versus 18% for 150+ word pitches.
                  </p>
                </div>
                <div className="p-5 space-y-1">
                  <div className="text-xs font-medium text-slate-500">Interest CTA Lift</div>
                  <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums">2.1x</div>
                  <p className="text-xs text-slate-500 leading-relaxed pt-1">
                    Asking for interest rather than calendar time more than doubles meetings booked.
                  </p>
                </div>
                <div className="p-5 space-y-1">
                  <div className="text-xs font-medium text-slate-500">Signal-Led Reply Lift</div>
                  <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums">+230%</div>
                  <p className="text-xs text-slate-500 leading-relaxed pt-1">
                    Referencing verified technographics or hiring signals in Sentence 1 lifts replies by 2.3x.
                  </p>
                </div>
              </div>

              <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-xs">
                <h4 className="font-semibold text-slate-900 text-sm">Research Citations &amp; Sources</h4>
                <ul className="space-y-2.5 text-slate-600 list-disc pl-4 leading-relaxed">
                  <li>
                    <span className="font-semibold text-slate-800">Gong Labs (The Cold Email Playbook):</span> Analyzed 304,174 cold emails. Replacing direct calendar asks with interest-based CTAs yielded a 2.1x increase in booked meetings.
                  </li>
                  <li>
                    <span className="font-semibold text-slate-800">Lavender Email Science:</span> Analyzed 3.4M emails. Messages under 80 words achieved 68% higher open-to-reply velocity and 2x higher mobile response rates.
                  </li>
                  <li>
                    <span className="font-semibold text-slate-800">Chris Orlob (pclub.io / Gong):</span> The 4-sentence structure reduces cognitive friction by presenting one clear idea per line with clean spacing.
                  </li>
                  <li>
                    <span className="font-semibold text-slate-800">Chili Piper Conversion Index:</span> Threaded follow-up emails in the same conversation chain yield 3.2x higher deliverability and 41% higher response rates than new threads.
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Applies across B2B sales touches and institutional investor outreach.</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            Close Guide
          </button>
        </div>
      </div>
    </div>
  );
}
