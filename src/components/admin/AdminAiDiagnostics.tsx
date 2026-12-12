import React, { useState } from 'react';
import { Sparkles, Terminal, Play, Copy, Check, Search, Globe, Code, Loader2 } from 'lucide-react';
import { logAuditEvent } from '../../lib/auditLogger';
import { useAuth } from '../../lib/auth';

export default function AdminAiDiagnostics() {
  const { user } = useAuth();
  const [selectedTool, setSelectedTool] = useState<'enrich' | 'discover' | 'announcement' | 'custom'>('enrich');

  const [vcName, setVcName] = useState('Revolution Growth');
  const [location, setLocation] = useState('Washington, DC');
  const [customPrompt, setCustomPrompt] = useState('Analyze the current venture landscape in AI hardware for 2026.');

  const [executing, setExecuting] = useState(false);
  const [responseOutput, setResponseOutput] = useState<any>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const handleRunDiagnostic = async () => {
    setExecuting(true);
    setResponseOutput(null);
    setLatencyMs(null);
    const start = Date.now();

    try {
      let endpoint = '';
      let payload: any = {};

      if (selectedTool === 'enrich') {
        endpoint = '/api/gemini/enrich-investor';
        payload = { name: vcName };
      } else if (selectedTool === 'discover') {
        endpoint = '/api/gemini/discover-investors';
        payload = { location, count: 3 };
      } else if (selectedTool === 'announcement') {
        endpoint = '/api/gemini/research-announcement';
        payload = { name: vcName };
      } else {
        endpoint = '/api/admin/ai-benchmark';
        payload = { prompt: customPrompt };
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      const elapsed = Date.now() - start;
      setLatencyMs(elapsed);

      if (data.result) {
        try {
          const parsed = JSON.parse(data.result);
          setResponseOutput(parsed);
        } catch {
          setResponseOutput(data.result);
        }
      } else {
        setResponseOutput(data);
      }

      logAuditEvent({
        actorUid: user?.uid || 'sys_admin',
        actorEmail: user?.email || 'admin@rainmaker.ai',
        category: 'AI_ENGINE',
        action: `AI Diagnostic Run (${selectedTool.toUpperCase()})`,
        details: `Executed ${endpoint} in ${elapsed}ms`,
        status: data.error ? 'error' : 'success',
      });
    } catch (err: any) {
      setLatencyMs(Date.now() - start);
      setResponseOutput({ error: err.message || 'Diagnostic call failed' });
    } finally {
      setExecuting(false);
    }
  };

  const copyPayload = () => {
    navigator.clipboard.writeText(
      typeof responseOutput === 'object' ? JSON.stringify(responseOutput, null, 2) : String(responseOutput)
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const presets = [
    { id: 'enrich' as const, label: 'VC Enrichment', desc: 'Extract stages, checks, sectors', icon: Sparkles },
    { id: 'discover' as const, label: 'Geo Discovery', desc: 'Search funds in zip or radius', icon: Globe },
    { id: 'announcement' as const, label: 'Fund News', desc: 'Search grounding and links', icon: Search },
    { id: 'custom' as const, label: 'Custom Prompt', desc: 'Direct endpoint benchmark', icon: Code },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
          Extraction &amp; Grounding Diagnostics
        </h2>
        <p className="text-slate-500 text-xs mt-0.5">
          Test live research endpoints, search grounding latency, and structured JSON output fidelity.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Control Panel */}
        <div className="lg:col-span-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="text-xs font-semibold text-slate-700">Diagnostic Presets</h3>

            <div className="grid grid-cols-2 gap-2">
              {presets.map((preset) => {
                const Icon = preset.icon;
                const active = selectedTool === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSelectedTool(preset.id)}
                    className={`p-3 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="font-semibold flex items-center gap-1.5">
                      <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-slate-200' : 'text-slate-400'}`} />
                      <span className="truncate">{preset.label}</span>
                    </div>
                    <div className={`text-[11px] mt-1 ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                      {preset.desc}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Dynamic Inputs */}
            <div className="pt-3 border-t border-slate-100 space-y-3">
              {(selectedTool === 'enrich' || selectedTool === 'announcement') && (
                <div>
                  <label htmlFor="diag-vc-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Target fund name
                  </label>
                  <input
                    id="diag-vc-name"
                    type="text"
                    value={vcName}
                    onChange={(e) => setVcName(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 focus:bg-white"
                  />
                </div>
              )}

              {selectedTool === 'discover' && (
                <div>
                  <label htmlFor="diag-location" className="block text-xs font-medium text-slate-700 mb-1">
                    Target location or zip
                  </label>
                  <input
                    id="diag-location"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 focus:bg-white"
                  />
                </div>
              )}

              {selectedTool === 'custom' && (
                <div>
                  <label htmlFor="diag-prompt" className="block text-xs font-medium text-slate-700 mb-1">
                    Test prompt
                  </label>
                  <textarea
                    id="diag-prompt"
                    rows={3}
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 focus:bg-white resize-none"
                  />
                </div>
              )}

              <button
                type="button"
                onClick={handleRunDiagnostic}
                disabled={executing}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2.5 px-4 rounded-lg text-xs inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {executing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Running Diagnostic...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Run Diagnostic</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right Output Inspector */}
        <div className="lg:col-span-7">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col min-h-[380px]">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <Terminal className="w-4 h-4 text-slate-500" />
                <span>Payload Inspector</span>
              </div>
              <div className="flex items-center gap-3 text-xs">
                {latencyMs !== null && (
                  <span className="font-mono text-slate-600 tabular-nums">{latencyMs}ms</span>
                )}
                {responseOutput && (
                  <button
                    type="button"
                    onClick={copyPayload}
                    className="text-slate-600 hover:text-slate-900 px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50 text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4 font-mono text-xs bg-slate-50/70">
              {executing ? (
                <div className="h-full flex flex-col items-center justify-center py-16 text-slate-500 gap-2.5">
                  <Loader2 className="w-5 h-5 animate-spin text-slate-700" />
                  <span className="text-xs font-sans">Running live research diagnostic...</span>
                </div>
              ) : responseOutput ? (
                <pre className="p-3.5 bg-white rounded-lg border border-slate-200 text-slate-800 whitespace-pre-wrap leading-relaxed overflow-x-auto">
                  {typeof responseOutput === 'object' ? JSON.stringify(responseOutput, null, 2) : responseOutput}
                </pre>
              ) : (
                <div className="h-full flex flex-col items-center justify-center py-16 text-slate-400 text-center px-4 font-sans">
                  <p className="text-xs text-slate-500">
                    Choose a preset on the left and click Run Diagnostic to inspect live JSON output and latency.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
