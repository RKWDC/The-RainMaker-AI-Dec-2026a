import React from 'react';
import { Building2, Layers, Briefcase, CheckCircle2, Shield, Info, Sparkles } from 'lucide-react';
import { EntityType } from '../../types';

interface EntityTypeSelectorProps {
  value: EntityType;
  onChange: (type: EntityType) => void;
  disabled?: boolean;
}

interface EntityOption {
  id: EntityType;
  title: string;
  badge: string;
  badgeColor: string;
  icon: React.ElementType;
  description: string;
  examples: string;
  useCase: string;
}

const ENTITY_OPTIONS: EntityOption[] = [
  {
    id: 'company',
    title: 'Standalone Company / Startup',
    badge: 'Standard Entity',
    badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: Building2,
    description: 'Autonomous corporate entity with a single cap table, executive team, unified brand identity, and standard fundraising/GTM scope.',
    examples: 'e.g. Apex AI, Stripe, Ramp, Datadog',
    useCase: 'Best for standalone corporations, venture-backed startups, or single-product companies.'
  },
  {
    id: 'business_unit',
    title: 'Business Unit / Autonomous Division',
    badge: 'Enterprise Division',
    badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
    icon: Layers,
    description: 'Dedicated product division, subsidiary, or regional business line operating within a parent corporation with isolated ICP and sales goals.',
    examples: 'e.g. AI Cloud Division at Telecom, Enterprise Security BU at Cisco',
    useCase: 'Best for isolating divisional ARR targets, specific buyer personas, and departmental sales pipelines.'
  },
  {
    id: 'practice_group',
    title: 'Practice Group / Advisory Firm',
    badge: 'Specialized Practice',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: Briefcase,
    description: 'Specialized consulting wing, vertical advisory practice, or boutique firm targeting high-value niche buyers with custom service packaging.',
    examples: 'e.g. Cybersecurity Advisory at Global Consulting, FinTech M&A Group',
    useCase: 'Best for professional services, boutique agencies, and specialized practice leaders.'
  }
];

export default function EntityTypeSelector({ value, onChange, disabled }: EntityTypeSelectorProps) {
  return (
    <div className="space-y-4">
      {/* Header with high-clarity rationale */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
            Step 1: Select Profile Scope & Entity Type
          </label>
          <p className="text-xs text-slate-500 mt-0.5">
            Choose whether this workspace represents an independent corporation, an enterprise business unit, or a specialized practice group.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[11px] font-medium self-start sm:self-auto border border-slate-200">
          <Shield className="w-3.5 h-3.5 text-blue-600" />
          <span>Strict Workspace Data Isolation</span>
        </div>
      </div>

      {/* 3-Choice Card Selector */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {ENTITY_OPTIONS.map((option) => {
          const Icon = option.icon;
          const isSelected = value === option.id;

          return (
            <button
              key={option.id}
              type="button"
              id={`entity-type-option-${option.id}`}
              disabled={disabled}
              onClick={() => onChange(option.id)}
              className={`relative p-4 rounded-2xl border text-left transition-all flex flex-col justify-between cursor-pointer group ${
                isSelected
                  ? 'bg-blue-50/40 border-blue-500 ring-2 ring-blue-500/20 shadow-xs'
                  : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/50 shadow-xs'
              } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {/* Selected Checkmark Indicator */}
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                  isSelected ? 'bg-blue-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 group-hover:bg-slate-200'
                }`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${option.badgeColor}`}>
                    {option.badge}
                  </span>
                  {isSelected && (
                    <div className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-xs">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              </div>

              {/* Title & Description */}
              <div className="space-y-1.5 mb-3 flex-1">
                <h3 className={`text-sm font-bold ${isSelected ? 'text-blue-950' : 'text-slate-900'}`}>
                  {option.title}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {option.description}
                </p>
              </div>

              {/* Real World Examples & Context */}
              <div className="pt-2.5 border-t border-slate-100 text-[11px] space-y-1 bg-slate-50/80 -mx-4 -mb-4 p-3 rounded-b-2xl">
                <div className="text-slate-500 truncate font-mono text-[10px]">
                  <span className="font-semibold text-slate-600">Examples: </span>
                  {option.examples}
                </div>
                <div className="text-slate-600 text-[11px] font-medium leading-tight">
                  {option.useCase}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Scope Isolation Assurance Box */}
      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-2.5 shadow-2xs">
        <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong className="text-slate-800 font-semibold">Why entity selection matters: </strong>
          Configuring as an <strong>Enterprise Division</strong> or <strong>Practice Group</strong> enables dedicated Ideal Customer Profile (ICP) calibration, autonomous target ACVs, and isolated customer account databases that will never mix with parent organization pipelines.
        </div>
      </div>
    </div>
  );
}
