import React, { useState, useEffect } from 'react';
import { 
  Sliders, Bell, Shield, Database, Save, Check, 
  AlertTriangle, RefreshCw, Sparkles, ToggleLeft, ToggleRight
} from 'lucide-react';
import { db } from '../../lib/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { logAuditEvent } from '../../lib/auditLogger';
import { useAuth } from '../../lib/auth';

export interface PlatformConfig {
  broadcastBanner: {
    enabled: boolean;
    message: string;
    type: 'info' | 'warning' | 'critical' | 'success';
  };
  featureFlags: {
    enableSearchGrounding: boolean;
    enableDemoNetworkFallback: boolean;
    autoEnrichDiscovery: boolean;
    debugTelemetryStream: boolean;
    maintenanceMode: boolean;
  };
}

const DEFAULT_CONFIG: PlatformConfig = {
  broadcastBanner: {
    enabled: false,
    message: "New Q3 2026 VC check size benchmarks are now active across Discovery and CRM.",
    type: "info"
  },
  featureFlags: {
    enableSearchGrounding: true,
    enableDemoNetworkFallback: true,
    autoEnrichDiscovery: true,
    debugTelemetryStream: false,
    maintenanceMode: false
  }
};

export default function AdminPlatformSettings() {
  const { user } = useAuth();
  const [config, setConfig] = useState<PlatformConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const loadConfig = async () => {
    setLoading(true);
    try {
      const docSnap = await getDoc(doc(db, 'platformConfig', 'global'));
      if (docSnap.exists()) {
        setConfig({
          ...DEFAULT_CONFIG,
          ...docSnap.data()
        } as PlatformConfig);
      }
    } catch (e) {
      console.warn("Using default config, could not load from Firestore:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await setDoc(doc(db, 'platformConfig', 'global'), config, { merge: true });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2500);

      logAuditEvent({
        actorUid: user?.uid || 'sys_admin',
        actorEmail: user?.email || 'admin@capitalcompass.ai',
        category: 'SYSTEM',
        action: 'Platform Configuration Updated',
        details: `Updated broadcast banner (${config.broadcastBanner.enabled ? 'ON' : 'OFF'}) and feature flags.`,
        status: 'success',
      });
    } catch (e) {
      console.error("Failed to save platform config:", e);
      alert("Failed to persist configuration.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
            Platform Configuration &amp; Feature Flags
          </h2>
          <p className="text-slate-500 text-xs mt-0.5">
            Configure global announcement banners, runtime feature flags, and workspace controls.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg text-xs inline-flex items-center gap-2 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
        >
          {savedSuccess ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span>Settings Saved</span>
            </>
          ) : saving ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              <Save className="w-3.5 h-3.5" />
              <span>Save Configuration</span>
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Global Broadcast Banner */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-amber-500" />
              <h4 className="text-sm font-bold text-slate-900">System Broadcast Banner</h4>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input 
                type="checkbox" 
                checked={config.broadcastBanner.enabled}
                onChange={e => setConfig({
                  ...config,
                  broadcastBanner: { ...config.broadcastBanner, enabled: e.target.checked }
                })}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Banner Type</label>
              <div className="grid grid-cols-4 gap-2">
                {(['info', 'warning', 'critical', 'success'] as const).map(type => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setConfig({
                      ...config,
                      broadcastBanner: { ...config.broadcastBanner, type }
                    })}
                    className={`py-1.5 text-xs font-semibold rounded-lg capitalize border transition-colors ${config.broadcastBanner.type === type ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'}`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Broadcast Message</label>
              <textarea 
                rows={3}
                value={config.broadcastBanner.message}
                onChange={e => setConfig({
                  ...config,
                  broadcastBanner: { ...config.broadcastBanner, message: e.target.value }
                })}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white resize-none"
                placeholder="Enter global broadcast text..."
              />
            </div>

            {config.broadcastBanner.enabled && (
              <div className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
                config.broadcastBanner.type === 'warning' ? 'bg-amber-50 text-amber-900 border-amber-200' :
                config.broadcastBanner.type === 'critical' ? 'bg-red-50 text-red-900 border-red-200' :
                config.broadcastBanner.type === 'success' ? 'bg-emerald-50 text-emerald-900 border-emerald-200' :
                'bg-blue-50 text-blue-900 border-blue-200'
              }`}>
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span className="font-medium">Live Preview: {config.broadcastBanner.message}</span>
              </div>
            )}
          </div>
        </div>

        {/* Feature Flags */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Sliders className="w-4 h-4 text-purple-600" />
            <h4 className="text-sm font-bold text-slate-900">Runtime Feature Flags</h4>
          </div>

          <div className="space-y-4 text-xs">
            {/* Grounding */}
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-slate-900">Google Search Grounding in AI Calls</div>
                <div className="text-slate-500 text-[11px]">Enables live web citations for VC funds and announcements.</div>
              </div>
              <input 
                type="checkbox"
                checked={config.featureFlags.enableSearchGrounding}
                onChange={e => setConfig({
                  ...config,
                  featureFlags: { ...config.featureFlags, enableSearchGrounding: e.target.checked }
                })}
                className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
              />
            </div>

            {/* Standard Ecosystem Network */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <div>
                <div className="font-semibold text-slate-900">1-Click Verified VC Ecosystem Network</div>
                <div className="text-slate-500 text-[11px]">Allows founders to initialize verified venture partners for warm intros.</div>
              </div>
              <input 
                type="checkbox"
                checked={config.featureFlags.enableDemoNetworkFallback}
                onChange={e => setConfig({
                  ...config,
                  featureFlags: { ...config.featureFlags, enableDemoNetworkFallback: e.target.checked }
                })}
                className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
              />
            </div>

            {/* Auto Enrich Discovery */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <div>
                <div className="font-semibold text-slate-900">Auto-Enrich Discovered Investors</div>
                <div className="text-slate-500 text-[11px]">Fills missing check sizes & stages during discovery runs.</div>
              </div>
              <input 
                type="checkbox"
                checked={config.featureFlags.autoEnrichDiscovery}
                onChange={e => setConfig({
                  ...config,
                  featureFlags: { ...config.featureFlags, autoEnrichDiscovery: e.target.checked }
                })}
                className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
              />
            </div>

            {/* Debug Telemetry */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <div>
                <div className="font-semibold text-slate-900">Verbose Telemetry Stream</div>
                <div className="text-slate-500 text-[11px]">Logs raw API payload headers in browser console.</div>
              </div>
              <input 
                type="checkbox"
                checked={config.featureFlags.debugTelemetryStream}
                onChange={e => setConfig({
                  ...config,
                  featureFlags: { ...config.featureFlags, debugTelemetryStream: e.target.checked }
                })}
                className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
