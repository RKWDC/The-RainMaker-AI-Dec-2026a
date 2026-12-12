import React, { useState, useEffect } from 'react';
import { 
  X, Sparkles, Loader2, MapPin, Globe, Filter, DollarSign, Users, 
  Briefcase, Zap, Heart, Calendar, Plus, Trash2, CheckCircle2, Building2,
  Compass, Check, ShieldCheck
} from 'lucide-react';
import { Company, CustomerAccount } from '../../types';
import { extractHqZipCode, resolveHqZipCodeAsync } from '../../lib/geoUtils';

interface AIProspectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  company: Company | null;
  onImport: (accounts: any[]) => void;
  gtmModel: 'B2B' | 'B2C' | 'Hybrid';
  existingAccounts?: CustomerAccount[];
}

export type GeoScope = 'global' | 'regions' | 'country_hub' | 'us_national' | 'local_radius';

export const GLOBAL_REGIONS = [
  { id: 'EMEA (Europe, UK & Middle East)', label: 'EMEA', sub: 'Europe, UK & Middle East' },
  { id: 'APAC (Asia-Pacific)', label: 'APAC', sub: 'Asia-Pacific, Japan & Australia' },
  { id: 'North America (US & Canada)', label: 'North America', sub: 'US & Canada' },
  { id: 'LATAM (Latin America)', label: 'LATAM', sub: 'Brazil, Mexico & South America' },
  { id: 'United Kingdom & Ireland', label: 'UK & Ireland', sub: 'British Isles Tech Hubs' },
  { id: 'DACH (Germany, Austria, Switzerland)', label: 'DACH', sub: 'Germany, Austria & Switzerland' },
  { id: 'Nordics (Sweden, Norway, Denmark, Finland)', label: 'Nordics', sub: 'Northern Europe' },
  { id: 'MENA (Middle East & North Africa)', label: 'MENA', sub: 'UAE, Saudi Arabia, Israel' },
];

export const GLOBAL_COUNTRY_HUBS = [
  { name: 'United Kingdom', label: '🇬🇧 UK (London)', query: 'London, United Kingdom' },
  { name: 'Germany', label: '🇩🇪 Germany (Berlin / Munich)', query: 'Munich / Berlin, Germany' },
  { name: 'Japan', label: '🇯🇵 Japan (Tokyo)', query: 'Tokyo, Japan' },
  { name: 'Canada', label: '🇨🇦 Canada (Toronto / Montreal)', query: 'Toronto / Vancouver, Canada' },
  { name: 'Singapore', label: '🇸🇬 Singapore', query: 'Singapore' },
  { name: 'Australia', label: '🇦🇺 Australia (Sydney / Melbourne)', query: 'Sydney / Melbourne, Australia' },
  { name: 'France', label: '🇫🇷 France (Paris)', query: 'Paris, France' },
  { name: 'Switzerland', label: '🇨🇭 Switzerland (Zurich)', query: 'Zurich, Switzerland' },
  { name: 'Netherlands', label: '🇳🇱 Netherlands (Amsterdam)', query: 'Amsterdam, Netherlands' },
  { name: 'Brazil', label: '🇧🇷 Brazil (São Paulo)', query: 'São Paulo, Brazil' },
];

export const COMPLIANCE_OPTIONS = [
  'GDPR', 'ISO 27001', 'SOC2 Type II', 'DORA / NIS2', 'HIPAA', 'PIPEDA'
];

export const CURRENCY_OPTIONS = [
  { code: 'USD', symbol: '$', label: 'USD ($)' },
  { code: 'EUR', symbol: '€', label: 'EUR (€)' },
  { code: 'GBP', symbol: '£', label: 'GBP (£)' },
  { code: 'CAD', symbol: 'CA$', label: 'CAD (CA$)' },
  { code: 'AUD', symbol: 'A$', label: 'AUD (A$)' },
  { code: 'JPY', symbol: '¥', label: 'JPY (¥)' },
];



export default function AIProspectorModal({ 
  isOpen, 
  onClose, 
  company, 
  onImport, 
  gtmModel,
  existingAccounts = []
}: AIProspectorModalProps) {
  const [prospectMode, setProspectMode] = useState<'B2B' | 'B2C'>(gtmModel === 'B2C' ? 'B2C' : 'B2B');
  const [prospectCount, setProspectCount] = useState(5);
  
  // Geospatial & Global Scoping — default to Local Radius with active company's HQ ZIP prepopulated
  const [geoScope, setGeoScope] = useState<GeoScope>('local_radius');
  const [selectedRegions, setSelectedRegions] = useState<string[]>([
    'EMEA (Europe, UK & Middle East)',
    'APAC (Asia-Pacific)'
  ]);
  const [targetCountryOrCity, setTargetCountryOrCity] = useState('');
  const [distanceUnit, setDistanceUnit] = useState<'miles' | 'km'>('miles');
  const [resolvedHqZip, setResolvedHqZip] = useState<string>(() => extractHqZipCode(company?.headquarters));
  const [zipCode, setZipCode] = useState(() => extractHqZipCode(company?.headquarters));
  const [radius, setRadius] = useState(25);
  const [nationalGlobal, setNationalGlobal] = useState(false);
  const lastSyncedCompanyKeyRef = React.useRef<string>('');

  // Global Currency & Compliance
  const [currency, setCurrency] = useState('USD');
  const [complianceStandards, setComplianceStandards] = useState<string[]>([]);

  const toggleRegion = (regId: string) => {
    setSelectedRegions(prev => 
      prev.includes(regId) ? prev.filter(r => r !== regId) : [...prev, regId]
    );
  };

  const toggleCompliance = (std: string) => {
    setComplianceStandards(prev => 
      prev.includes(std) ? prev.filter(s => s !== std) : [...prev, std]
    );
  };

  // B2B Filters
  const [targetIndustries, setTargetIndustries] = useState('');
  const [companySizes, setCompanySizes] = useState('');
  const [targetACV, setTargetACV] = useState('');
  const [techStack, setTechStack] = useState('');
  const [b2bTriggers, setB2bTriggers] = useState('');

  // B2C Filters
  const [targetAgeRanges, setTargetAgeRanges] = useState('');
  const [incomeBrackets, setIncomeBrackets] = useState('');
  const [affinities, setAffinities] = useState('');
  const [consumerTriggers, setConsumerTriggers] = useState('');

  const [isDiscovering, setIsDiscovering] = useState(false);
  const [discoveredAccounts, setDiscoveredAccounts] = useState<any[]>([]);
  const [selectedForImport, setSelectedForImport] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [latestAddedCount, setLatestAddedCount] = useState<number | null>(null);
  const [importSuccessCount, setImportSuccessCount] = useState<number | null>(null);

  // Automatically resolve and sync the active company profile's HQ zip code whenever profile or HQ changes
  useEffect(() => {
    const companyKey = `${company?.id || ''}::${company?.headquarters || ''}`;
    let cancelled = false;

    if (!company?.headquarters) {
      if (lastSyncedCompanyKeyRef.current !== companyKey) {
        lastSyncedCompanyKeyRef.current = companyKey;
        setResolvedHqZip('');
        setZipCode('');
      }
      return;
    }

    const profileChanged = lastSyncedCompanyKeyRef.current !== companyKey;
    const instantZip = extractHqZipCode(company.headquarters);

    if (instantZip) {
      lastSyncedCompanyKeyRef.current = companyKey;
      setResolvedHqZip(instantZip);
      if (profileChanged) {
        setZipCode(instantZip);
      } else {
        setZipCode(prev => prev || instantZip);
      }
      return;
    }

    // Async lookup via server endpoint for cities/regions not in instant dictionary
    resolveHqZipCodeAsync(company.headquarters)
      .then((resolved) => {
        if (cancelled || !resolved) return;
        lastSyncedCompanyKeyRef.current = companyKey;
        setResolvedHqZip(resolved);
        if (profileChanged) {
          setZipCode(resolved);
        } else {
          setZipCode(prev => prev || resolved);
        }
      })
      .catch(err => console.warn('Could not auto-resolve HQ zip code:', err));

    return () => {
      cancelled = true;
    };
  }, [company?.id, company?.headquarters, isOpen]);

  if (!isOpen) return null;

  // Normalization helper for duplicate check
  const normalize = (s: string) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  const handleDiscoverProspects = async () => {
    setIsDiscovering(true);
    setError(null);
    setLatestAddedCount(null);
    setImportSuccessCount(null);

    // Collect all existing names and domains from the customer database
    const existingDbNames = (existingAccounts || []).map(a => a.name).filter(Boolean);
    const existingDbDomains = (existingAccounts || []).map((a: any) => a.domain).filter(Boolean);
    
    // Also include any prospects already discovered in the current session so consecutive clicks fetch net-new accounts
    const alreadyDiscoveredNames = discoveredAccounts.map(a => a.name).filter(Boolean);
    const alreadyDiscoveredDomains = discoveredAccounts.map(a => a.domain).filter(Boolean);

    const allExcludedNames = Array.from(new Set([...existingDbNames, ...alreadyDiscoveredNames]));
    const allExcludedDomains = Array.from(new Set([...existingDbDomains, ...alreadyDiscoveredDomains]));

    try {
      const activeZip = geoScope === 'local_radius' ? (zipCode || resolvedHqZip || '') : '';

      const payload: any = {
        prospectType: prospectMode,
        companyName: company?.name || '',
        companyDescription: company?.fullDescription || company?.oneLineDescription || '',
        coreValueProposition: company?.icp?.coreValueProposition || company?.oneLineDescription || '',
        targetBuyerPersonas: company?.icp?.targetBuyerPersonas || [],
        headquarters: company?.headquarters || '',
        count: prospectCount,
        geoScope,
        selectedRegions: geoScope === 'regions' ? selectedRegions : [],
        targetCountryOrCity: (geoScope === 'country_hub' || geoScope === 'local_radius') ? targetCountryOrCity : '',
        complianceStandards,
        currency,
        distanceUnit,
        nationalGlobal: geoScope === 'global' || geoScope === 'regions' || geoScope === 'us_national',
        zipCode: activeZip,
        radius: geoScope === 'local_radius' ? radius : 0,
        excludedCompanyNames: allExcludedNames,
        excludedDomains: allExcludedDomains
      };

      if (prospectMode === 'B2B') {
        payload.targetIndustries = targetIndustries ? targetIndustries.split(',').map(s => s.trim()).filter(Boolean) : (company?.icp?.targetIndustries || company?.sectors || []);
        payload.companySizes = companySizes ? [companySizes] : (company?.icp?.companySizes || []);
        payload.targetACV = targetACV ? Number(targetACV) : (company?.icp?.targetACV || 0);
        payload.techStack = techStack ? techStack.split(',').map(s => s.trim()).filter(Boolean) : (company?.icp?.techStackDependencies || []);
        payload.b2bTriggers = b2bTriggers ? b2bTriggers.split(',').map(s => s.trim()).filter(Boolean) : (company?.icp?.willingnessToPaySignals || []);
      } else {
        payload.targetAgeRanges = targetAgeRanges ? [targetAgeRanges] : [];
        payload.incomeBrackets = incomeBrackets ? [incomeBrackets] : [];
        payload.affinities = affinities ? affinities.split(',').map(s => s.trim()).filter(Boolean) : [];
        payload.consumerTriggers = consumerTriggers ? consumerTriggers.split(',').map(s => s.trim()).filter(Boolean) : [];
      }

      const response = await fetch('/api/gemini/discover-customer-accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      const list = data.result || [];
      
      if (Array.isArray(list)) {
        // Strict client-side filter against customer database
        const dbNamesSet = new Set((existingAccounts || []).map(a => normalize(a.name)));
        const dbDomainsSet = new Set(
          (existingAccounts || [])
            .map((a: any) => (a.domain || '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0].trim())
            .filter(Boolean)
        );

        // Filter out any candidates already in customer database
        const nonExistingList = list.filter(item => {
          const normName = normalize(item.name || '');
          if (normName && dbNamesSet.has(normName)) return false;
          const normDom = (item.domain || '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0].trim();
          if (normDom && dbDomainsSet.has(normDom)) return false;
          return true;
        });

        // Add new companies to the EXISTING list of prospects (rather than removing existing prospects)
        setDiscoveredAccounts(prev => {
          const prevNames = new Set(prev.map(p => normalize(p.name)));
          const genuinelyNew = nonExistingList.filter(p => !prevNames.has(normalize(p.name)));
          
          if (genuinelyNew.length === 0) {
            setError(
              list.length > 0 
                ? 'All candidate companies returned were already present in your customer database or existing prospects list.'
                : 'No new prospects found matching current criteria. Try expanding search radius or loosening filters.'
            );
            return prev;
          }

          setLatestAddedCount(genuinelyNew.length);

          // Auto-select newly appended items for import while preserving previous selections
          const prevLength = prev.length;
          setSelectedForImport(prevSelected => {
            const next = new Set(prevSelected);
            for (let i = prevLength; i < prevLength + genuinelyNew.length; i++) {
              next.add(i);
            }
            return next;
          });

          return [...prev, ...genuinelyNew];
        });
      } else {
        setError('Received invalid data from AI service.');
      }
    } catch (err: any) {
      console.error(err);
      setError('Failed to discover prospects.');
    } finally {
      setIsDiscovering(false);
    }
  };

  const handleImport = () => {
    const selected = discoveredAccounts.filter((_, idx) => selectedForImport.has(idx));
    if (selected.length === 0) return;

    onImport(selected);

    const count = selected.length;
    setImportSuccessCount(count);
    setError(null);
    setLatestAddedCount(null);

    // Remove imported companies from the search results so they disappear
    setDiscoveredAccounts(prev => prev.filter((_, idx) => !selectedForImport.has(idx)));
    setSelectedForImport(new Set());
  };

  const handleClearProspects = () => {
    setDiscoveredAccounts([]);
    setSelectedForImport(new Set());
    setLatestAddedCount(null);
    setImportSuccessCount(null);
    setError(null);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="p-6 bg-slate-900 text-white border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white">AI Account Prospector</h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 font-bold uppercase">
                  {company?.name || 'Company Profile'}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Discover context-aware prospects tailored to your ICP, excluding companies already in your customer database.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Area */}
        <div className="p-6 overflow-y-auto space-y-6">
          {gtmModel === 'Hybrid' && (
            <div className="flex bg-slate-100 p-1 rounded-xl">
              <button
                className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${prospectMode === 'B2B' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'}`}
                onClick={() => setProspectMode('B2B')}
              >
                B2B Accounts
              </button>
              <button
                className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${prospectMode === 'B2C' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600'}`}
                onClick={() => setProspectMode('B2C')}
              >
                B2C Consumers
              </button>
            </div>
          )}

          {/* Geospatial Block */}
          {/* Geospatial & Global Scope Block */}
          <div className="space-y-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-slate-800 font-bold text-sm">
                <Globe className="w-4 h-4 text-blue-600" />
                <span>Geographic Scope & International Market Targeting</span>
              </div>
              {company?.headquarters && (
                <div className="text-[11px] text-slate-500 flex items-center gap-1 font-mono">
                  <Building2 className="w-3.5 h-3.5 text-slate-400" />
                  <span>HQ: {company.headquarters}</span>
                </div>
              )}
            </div>

            {/* Scope Selection Tabs — Local Radius first as default */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-1 bg-slate-200/70 rounded-xl text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setGeoScope('local_radius');
                  setNationalGlobal(false);
                  if (resolvedHqZip) {
                    setZipCode(resolvedHqZip);
                  } else if (company?.headquarters) {
                    const extracted = extractHqZipCode(company.headquarters);
                    if (extracted) setZipCode(extracted);
                  }
                }}
                className={`py-2 px-2 rounded-lg text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  geoScope === 'local_radius'
                    ? 'bg-white text-blue-700 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>📍</span>
                <span>Local Radius</span>
              </button>

              <button
                type="button"
                onClick={() => { setGeoScope('us_national'); setNationalGlobal(true); }}
                className={`py-2 px-2 rounded-lg text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  geoScope === 'us_national'
                    ? 'bg-white text-blue-700 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>🇺🇸</span>
                <span>US Nationwide</span>
              </button>

              <button
                type="button"
                onClick={() => { setGeoScope('country_hub'); setNationalGlobal(false); }}
                className={`py-2 px-2 rounded-lg text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  geoScope === 'country_hub'
                    ? 'bg-white text-blue-700 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>🏙️</span>
                <span>Country / Hub</span>
              </button>

              <button
                type="button"
                onClick={() => { setGeoScope('regions'); setNationalGlobal(true); }}
                className={`py-2 px-2 rounded-lg text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  geoScope === 'regions'
                    ? 'bg-white text-blue-700 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>🌐</span>
                <span>Global Regions</span>
              </button>

              <button
                type="button"
                onClick={() => { setGeoScope('global'); setNationalGlobal(true); }}
                className={`py-2 px-2 rounded-lg text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  geoScope === 'global'
                    ? 'bg-white text-blue-700 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>🌍</span>
                <span>Global Multi-Nat'l</span>
              </button>
            </div>

            {/* Scope 1: Global Worldwide */}
            {geoScope === 'global' && (
              <div className="p-3 bg-blue-50/70 border border-blue-200/80 rounded-xl text-xs text-blue-900 flex items-start gap-2.5">
                <Globe className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-blue-900">Worldwide & Multi-National Enterprise Discovery Active</div>
                  <p className="text-[11px] text-blue-700 mt-0.5 leading-relaxed">
                    Surfaces authentic multinational corporations and international enterprises headquartered across all global economic centers (EMEA, APAC, North America, LATAM, UK) with verified cross-border headquarters and executive contacts.
                  </p>
                </div>
              </div>
            )}

            {/* Scope 2: Selected Global Regions */}
            {geoScope === 'regions' && (
              <div className="space-y-2 pt-2 border-t border-slate-200/80">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Target Global Regions / Continents:</span>
                  <div className="flex gap-2 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setSelectedRegions(GLOBAL_REGIONS.map(r => r.id))}
                      className="text-blue-600 hover:underline font-semibold cursor-pointer"
                    >
                      Select All
                    </button>
                    <span>&bull;</span>
                    <button
                      type="button"
                      onClick={() => setSelectedRegions([])}
                      className="text-slate-500 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {GLOBAL_REGIONS.map(reg => {
                    const isSelected = selectedRegions.includes(reg.id);
                    return (
                      <button
                        key={reg.id}
                        type="button"
                        onClick={() => toggleRegion(reg.id)}
                        className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span>{reg.label}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-white" />}
                        </div>
                        <div className={`text-[10px] mt-0.5 truncate ${isSelected ? 'text-blue-100' : 'text-slate-400'}`}>
                          {reg.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Scope 3: Country / Global Hub */}
            {geoScope === 'country_hub' && (
              <div className="space-y-3 pt-2 border-t border-slate-200/80">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Quick-Pick Major International Hubs:</span>
                  {targetCountryOrCity && (
                    <button
                      type="button"
                      onClick={() => setTargetCountryOrCity('')}
                      className="text-[10px] text-slate-500 hover:underline cursor-pointer"
                    >
                      Clear Selected
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {GLOBAL_COUNTRY_HUBS.map(hub => {
                    const isSelected = targetCountryOrCity === hub.query || targetCountryOrCity === hub.name;
                    return (
                      <button
                        key={hub.name}
                        type="button"
                        onClick={() => setTargetCountryOrCity(hub.query)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs font-semibold'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                        }`}
                      >
                        {hub.label}
                      </button>
                    );
                  })}
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block">
                    Or Enter Any Specific International Country, State, or City:
                  </label>
                  <input
                    type="text"
                    value={targetCountryOrCity}
                    onChange={e => setTargetCountryOrCity(e.target.value)}
                    placeholder="e.g. Ireland, South Korea, Sweden, Dubai, Toronto, Stockholm..."
                    className="w-full mt-1.5 px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 bg-white"
                  />
                </div>
              </div>
            )}

            {/* Scope 4: US Nationwide */}
            {geoScope === 'us_national' && (
              <div className="p-3 bg-slate-100 rounded-xl text-xs text-slate-700">
                <span className="font-semibold text-slate-900">US Nationwide Search Active:</span> Targeting top accounts headquartered across all 50 US states.
              </div>
            )}

            {/* Scope 5: Local / Regional Radius */}
            {geoScope === 'local_radius' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200/80">
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">
                      Center City or Postal Code (Global/US)
                    </label>
                    {resolvedHqZip && zipCode !== resolvedHqZip && (
                      <button
                        type="button"
                        onClick={() => setZipCode(resolvedHqZip)}
                        className="text-[10px] text-blue-600 hover:underline font-semibold cursor-pointer"
                      >
                        Reset to HQ ({resolvedHqZip})
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={zipCode}
                    onChange={e => setZipCode(e.target.value)}
                    placeholder={resolvedHqZip ? `e.g. ${resolvedHqZip}` : "e.g. 20001, 94105, EC2A 4NE, M5V 2T6"}
                    className="w-full mt-1.5 px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-mono bg-white"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    {resolvedHqZip && zipCode === resolvedHqZip && company?.headquarters
                      ? `Prepopulated from ${company.name} HQ (${company.headquarters}).`
                      : 'Accepts US 5-digit ZIPs or international postal codes (UK, EU, Canada).'}
                  </p>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">
                      Search Radius ({radius} {distanceUnit})
                    </label>
                    <div className="flex rounded-md border border-slate-200 bg-white p-0.5 text-[10px]">
                      <button
                        type="button"
                        onClick={() => setDistanceUnit('miles')}
                        className={`px-1.5 py-0.5 rounded cursor-pointer ${distanceUnit === 'miles' ? 'bg-blue-600 text-white font-bold' : 'text-slate-600'}`}
                      >
                        Miles
                      </button>
                      <button
                        type="button"
                        onClick={() => setDistanceUnit('km')}
                        className={`px-1.5 py-0.5 rounded cursor-pointer ${distanceUnit === 'km' ? 'bg-blue-600 text-white font-bold' : 'text-slate-600'}`}
                      >
                        Km
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min="5" max="150" step="5"
                    value={radius}
                    onChange={e => setRadius(Number(e.target.value))}
                    className="w-full mt-3 accent-blue-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 mt-1 font-mono">
                    <span>5 {distanceUnit}</span>
                    <span>25 {distanceUnit} (Metro)</span>
                    <span>75 {distanceUnit}</span>
                    <span>150 {distanceUnit}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Contextual Filters */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-slate-800 font-bold text-sm">
              <Filter className="w-4 h-4 text-slate-600" />
              {prospectMode === 'B2B' ? 'B2B Account Parameters & Global Criteria' : 'B2C Consumer Parameters'}
            </div>

            {prospectMode === 'B2B' ? (
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-xs font-semibold text-slate-700">Target Industries</label>
                  <input 
                    type="text" 
                    value={targetIndustries} 
                    onChange={e => setTargetIndustries(e.target.value)} 
                    placeholder={company?.icp?.targetIndustries?.join(', ') || "e.g. FinTech, Healthcare, Cybersecurity"} 
                    className="w-full mt-1.5 px-3 py-2 text-xs rounded-xl border border-slate-200" 
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-xs font-semibold text-slate-700">Headcount Tiers</label>
                  <select 
                    value={companySizes} 
                    onChange={e => setCompanySizes(e.target.value)} 
                    className="w-full mt-1.5 px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="">Any / All Sizes</option>
                    <option value="1-10">1-10 employees</option>
                    <option value="11-50">11-50 employees</option>
                    <option value="51-200">51-200 employees</option>
                    <option value="201-1000">201-1000 employees</option>
                    <option value="1000+">1000+ employees</option>
                  </select>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">Min. ACV / Target Contract</label>
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] text-slate-400">Currency:</span>
                      <select
                        value={currency}
                        onChange={e => setCurrency(e.target.value)}
                        className="text-[10px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded px-1 py-0.5"
                      >
                        {CURRENCY_OPTIONS.map(c => (
                          <option key={c.code} value={c.code}>{c.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <input 
                    type="number" 
                    value={targetACV} 
                    onChange={e => setTargetACV(e.target.value)} 
                    placeholder={company?.icp?.targetACV ? String(company.icp.targetACV) : "e.g. 35000"} 
                    className="w-full mt-1.5 px-3 py-2 text-xs rounded-xl border border-slate-200 font-mono" 
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-xs font-semibold text-slate-700">Required Tech Stack (comma sep)</label>
                  <input 
                    type="text" 
                    value={techStack} 
                    onChange={e => setTechStack(e.target.value)} 
                    placeholder="e.g. AWS, Snowflake, Kubernetes" 
                    className="w-full mt-1.5 px-3 py-2 text-xs rounded-xl border border-slate-200" 
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-xs font-semibold text-slate-700">Recent Trigger Events</label>
                  <input 
                    type="text" 
                    value={b2bTriggers} 
                    onChange={e => setB2bTriggers(e.target.value)} 
                    placeholder="e.g. Recently Funded, International Expansion, Executive Hire, Modernization Mandate" 
                    className="w-full mt-1.5 px-3 py-2 text-xs rounded-xl border border-slate-200" 
                  />
                </div>

                {/* International Regulatory & Compliance Standards */}
                <div className="col-span-2">
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                    International Compliance & Regulatory Standards (Optional)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {COMPLIANCE_OPTIONS.map(std => {
                      const isSelected = complianceStandards.includes(std);
                      return (
                        <button
                          key={std}
                          type="button"
                          onClick={() => toggleCompliance(std)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-mono transition-all cursor-pointer border ${
                            isSelected
                              ? 'bg-emerald-600 text-white border-emerald-600 font-bold shadow-2xs'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300'
                          }`}
                        >
                          {std}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-xs font-semibold text-slate-700">Target Age Ranges</label>
                  <select value={targetAgeRanges} onChange={e => setTargetAgeRanges(e.target.value)} className="w-full mt-1.5 px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white">
                    <option value="">Any / All Ages</option>
                    <option value="18-24">18-24</option>
                    <option value="25-34">25-34</option>
                    <option value="35-44">35-44</option>
                    <option value="45-54">45-54</option>
                    <option value="55+">55+</option>
                  </select>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-xs font-semibold text-slate-700">Income Brackets</label>
                  <select value={incomeBrackets} onChange={e => setIncomeBrackets(e.target.value)} className="w-full mt-1.5 px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white">
                    <option value="">Any / All Income Tiers</option>
                    <option value="<$50k">&lt;$50k</option>
                    <option value="$50k-$100k">$50k-$100k</option>
                    <option value="$100k-$150k">$100k-$150k</option>
                    <option value="$150k+">$150k+</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="text-xs font-semibold text-slate-700">Primary Affinities/Interests (comma sep)</label>
                  <input type="text" value={affinities} onChange={e => setAffinities(e.target.value)} placeholder="e.g. Fitness, Sustainable Living (Optional)" className="w-full mt-1.5 px-3 py-2 text-xs rounded-xl border border-slate-200" />
                </div>
                <div className="col-span-2">
                  <label className="text-xs font-semibold text-slate-700">Consumer Behavior Triggers</label>
                  <input type="text" value={consumerTriggers} onChange={e => setConsumerTriggers(e.target.value)} placeholder="e.g. Recent Mover, Life Event (Optional)" className="w-full mt-1.5 px-3 py-2 text-xs rounded-xl border border-slate-200" />
                </div>
              </div>
            )}
            
            <div className="flex items-center justify-between">
              <div>
                <label className="text-xs font-semibold text-slate-700 block">Prospects per Batch</label>
                <select 
                  value={prospectCount} 
                  onChange={e => setProspectCount(Number(e.target.value))} 
                  className="mt-1.5 px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 bg-white font-medium text-slate-800"
                >
                  <option value={3}>3 Prospects</option>
                  <option value={5}>5 Prospects</option>
                  <option value={10}>10 Prospects</option>
                  <option value={15}>15 Prospects (Dual-Batch AI)</option>
                  <option value={20}>20 Prospects (Dual-Batch AI)</option>
                </select>
              </div>

              {existingAccounts.length > 0 && (
                <div className="text-right text-[11px] text-slate-500">
                  <span className="font-semibold text-slate-700">{existingAccounts.length}</span> existing database companies automatically excluded
                </div>
              )}
            </div>
          </div>

          {/* Trigger Button */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleDiscoverProspects}
              disabled={isDiscovering}
              className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shadow-sm shadow-blue-500/20"
            >
              {isDiscovering ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>Searching for Net-New {prospectMode === 'B2B' ? 'Enterprise Accounts' : 'Personas'}...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>
                    {discoveredAccounts.length > 0 
                      ? `Run Again (+Add More ${prospectMode === 'B2B' ? 'Accounts' : 'Prospects'})` 
                      : `Run ${prospectMode === 'B2B' ? 'Account' : 'Consumer'} Prospector`}
                  </span>
                  {discoveredAccounts.length > 0 && (
                    <span className="bg-white/20 text-[10px] px-1.5 py-0.5 rounded font-mono font-bold">
                      Appends
                    </span>
                  )}
                </>
              )}
            </button>

            {discoveredAccounts.length > 0 && (
              <button
                type="button"
                onClick={handleClearProspects}
                disabled={isDiscovering}
                className="px-3.5 py-2.5 text-xs text-slate-500 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
                title="Clear current prospect list"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
          
          {error && (
            <div className="text-xs text-red-600 bg-red-50 p-3 rounded-xl border border-red-200">
              {error}
            </div>
          )}

          {importSuccessCount !== null && importSuccessCount > 0 && (
            <div className="text-xs text-emerald-800 bg-emerald-50 px-3.5 py-2.5 rounded-xl border border-emerald-300 flex items-center justify-between font-medium animate-in fade-in slide-in-from-top-1 shadow-xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Successfully imported <strong>{importSuccessCount}</strong> {importSuccessCount === 1 ? 'company' : 'companies'} to your Customer Database.
                </span>
              </div>
              <button 
                type="button" 
                onClick={() => setImportSuccessCount(null)}
                className="text-emerald-700 hover:text-emerald-900 text-xs font-semibold underline ml-2 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {latestAddedCount !== null && latestAddedCount > 0 && (
            <div className="text-xs text-emerald-700 bg-emerald-50 px-3 py-2 rounded-xl border border-emerald-200 flex items-center gap-1.5 font-medium animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Added {latestAddedCount} net-new {latestAddedCount === 1 ? 'prospect' : 'prospects'} to your list ({discoveredAccounts.length} total accumulated).
              </span>
            </div>
          )}

          {/* Results Display */}
          {discoveredAccounts.length > 0 && (
            <div className="space-y-3 pt-3 border-t border-slate-200">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-800">
                    Discovered Prospects ({discoveredAccounts.length})
                  </span>
                  <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 font-semibold font-mono">
                    Accumulated
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedForImport.size === discoveredAccounts.length) {
                      setSelectedForImport(new Set());
                    } else {
                      setSelectedForImport(new Set(discoveredAccounts.map((_, i) => i)));
                    }
                  }}
                  className="text-blue-700 hover:underline font-semibold cursor-pointer"
                >
                  {selectedForImport.size === discoveredAccounts.length ? 'Deselect All' : 'Select All'}
                </button>
              </div>

              <div className="space-y-2">
                {discoveredAccounts.map((acc, idx) => (
                  <div
                    key={`${acc.name}-${idx}`}
                    onClick={() => {
                      const next = new Set(selectedForImport);
                      if (next.has(idx)) next.delete(idx);
                      else next.add(idx);
                      setSelectedForImport(next);
                    }}
                    className={`p-3 rounded-xl border text-xs flex flex-col gap-2 transition-colors cursor-pointer ${
                      selectedForImport.has(idx)
                        ? 'bg-blue-50/60 border-blue-300 text-slate-900 ring-1 ring-blue-300'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-blue-300'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{acc.name}</span>
                          {acc.domain && (
                            <span className="text-[10px] text-slate-400 font-normal font-mono">({acc.domain})</span>
                          )}
                        </div>
                        {prospectMode === 'B2B' ? (
                          <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span>{acc.industry} &bull; {acc.employeeCount} employees</span>
                            {acc.globalRegion && (
                              <span className="text-[10px] font-semibold bg-blue-50 text-blue-700 px-1.5 py-0.2 rounded border border-blue-200">
                                🌍 {acc.globalRegion}
                              </span>
                            )}
                            {acc.complianceBadges?.map((b: string, bIdx: number) => (
                              <span key={bIdx} className="text-[9px] font-mono bg-emerald-50 text-emerald-700 px-1.5 py-0.2 rounded border border-emerald-200">
                                {b}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span>{acc.ageRange} &bull; {acc.incomeBracket}</span>
                            {acc.globalRegion && (
                              <span className="text-[10px] font-semibold bg-blue-50 text-blue-700 px-1.5 py-0.2 rounded border border-blue-200">
                                🌍 {acc.globalRegion}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        {prospectMode === 'B2B' ? (
                          <>
                            <div className="font-semibold text-blue-700">
                              ${((acc.estimatedACV || 35000) / 1000).toFixed(0)}k ACV
                            </div>
                            <div className="text-[10px] text-slate-500 font-medium">
                              {acc.headquarters || (acc.country ? `${acc.country}` : 'Global Enterprise')}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="font-semibold text-emerald-700">${acc.targetLTV || 1500} LTV</div>
                            <div className="text-[10px] text-slate-500 font-medium">
                              {acc.location || (acc.country ? `${acc.country}` : 'Global Metro')}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                    {acc.description && (
                      <div className="text-[11px] text-slate-600 line-clamp-2">{acc.description}</div>
                    )}
                    {acc.aiPitchAngle && (
                      <div className="text-[10px] bg-slate-100/70 text-slate-600 px-2 py-1 rounded border border-slate-200/80">
                        <span className="font-bold text-slate-700">Angle: </span>{acc.aiPitchAngle}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleImport}
                disabled={selectedForImport.size === 0}
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-colors disabled:opacity-50 cursor-pointer mt-2 flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4 text-emerald-400" />
                <span>Import {selectedForImport.size} Prospect{selectedForImport.size === 1 ? '' : 's'} to Database</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
