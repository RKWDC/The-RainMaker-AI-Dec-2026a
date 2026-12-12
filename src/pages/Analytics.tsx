import React from 'react';
import PipelineAnalyticsView from '../components/PipelineAnalyticsView';
import { useWorkspaceMode } from '../lib/workspaceModeContext';
import { ArrowLeft, Briefcase } from 'lucide-react';
import { Link } from 'react-router';

export default function Analytics() {
  const { isCustomerMode } = useWorkspaceMode();

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-in fade-in duration-300">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-serif font-medium tracking-tight text-slate-900">
            {isCustomerMode ? 'Sales Pipeline Analytics' : 'Fundraising Pipeline Analytics'}
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">
            {isCustomerMode 
              ? 'Track deal velocity, closed ACV, win rates, and stage conversion.'
              : 'Track round momentum, stage funnel conversion, and committed capital.'}
          </p>
        </div>
        <Link
          to="/crm"
          className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Pipeline Board</span>
        </Link>
      </div>

      <PipelineAnalyticsView />
    </div>
  );
}
