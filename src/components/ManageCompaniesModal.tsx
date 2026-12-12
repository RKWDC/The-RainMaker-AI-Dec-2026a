import React, { useState, useMemo } from 'react';
import { 
  Building2, Trash2, CheckCircle2, AlertTriangle, X, Plus, 
  ExternalLink, Check, Layers, MapPin, DollarSign, ArrowRight,
  Sparkles, Globe, Edit3, ShieldAlert
} from 'lucide-react';
import { Company } from '../types';
import { useCompany } from '../lib/companyContext';
import { useNavigate } from 'react-router';
import { formatCurrency, formatCapitalRaised } from '../lib/currencyUtils';

interface ManageCompaniesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectCompanyForEdit?: (company: Company) => void;
}

export default function ManageCompaniesModal({ 
  isOpen, 
  onClose,
  onSelectCompanyForEdit
}: ManageCompaniesModalProps) {
  const { 
    companies, 
    activeCompany, 
    setActiveCompanyId, 
    deleteCompany, 
    deleteMultipleCompanies 
  } = useCompany();
  
  const navigate = useNavigate();

  // Selection state for multi-delete
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Confirmation state
  const [confirmTarget, setConfirmTarget] = useState<{
    type: 'single' | 'batch';
    company?: Company;
    ids?: string[];
  } | null>(null);

  const [deleting, setDeleting] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filteredCompanies = useMemo(() => {
    if (!searchQuery.trim()) return companies;
    const q = searchQuery.toLowerCase();
    return companies.filter(c => 
      c.name.toLowerCase().includes(q) ||
      (c.sectors || []).some(s => s.toLowerCase().includes(q)) ||
      (c.stage || '').toLowerCase().includes(q) ||
      (c.headquarters || '').toLowerCase().includes(q)
    );
  }, [companies, searchQuery]);

  if (!isOpen) return null;

  const isAllSelected = filteredCompanies.length > 0 && filteredCompanies.every(c => selectedIds.includes(c.id));

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredCompanies.map(c => c.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter(i => i !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const handleSwitchActive = (company: Company) => {
    setActiveCompanyId(company.id);
    setActionSuccess(`Switched active profile to "${company.name}".`);
    setTimeout(() => setActionSuccess(null), 3000);
  };

  const handleEdit = (company: Company) => {
    setActiveCompanyId(company.id);
    onClose();
    if (onSelectCompanyForEdit) {
      onSelectCompanyForEdit(company);
    } else {
      navigate('/onboarding');
    }
  };

  const handleAddNew = () => {
    onClose();
    navigate('/onboarding?new=true');
  };

  const executeDelete = async () => {
    if (!confirmTarget) return;
    setDeleting(true);
    setActionError(null);

    try {
      if (confirmTarget.type === 'single' && confirmTarget.company) {
        const targetName = confirmTarget.company.name;
        await deleteCompany(confirmTarget.company.id);
        setSelectedIds(prev => prev.filter(id => id !== confirmTarget.company!.id));
        setActionSuccess(`Profile "${targetName}" deleted successfully.`);
      } else if (confirmTarget.type === 'batch' && confirmTarget.ids && confirmTarget.ids.length > 0) {
        const count = confirmTarget.ids.length;
        await deleteMultipleCompanies(confirmTarget.ids);
        setSelectedIds([]);
        setActionSuccess(`Successfully deleted ${count} company profile${count === 1 ? '' : 's'}.`);
      }

      setConfirmTarget(null);
      setTimeout(() => setActionSuccess(null), 4000);
    } catch (err: any) {
      console.error("Error executing profile deletion:", err);
      setActionError(err.message || 'Failed to delete company profile. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  const formatCurrency = (val: number | undefined) => {
    if (!val) return '$0';
    if (val >= 1000000) return `$${(val / 1000000).toFixed(val % 1000000 === 0 ? 0 : 1)}M`;
    if (val >= 1000) return `$${(val / 1000).toFixed(0)}k`;
    return `$${val.toLocaleString()}`;
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex items-start justify-between gap-4 bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                  Manage Company Profiles
                </h2>
                <span className="bg-slate-200 text-slate-700 text-xs font-bold px-2 py-0.5 rounded-full">
                  {companies.length} {companies.length === 1 ? 'Profile' : 'Profiles'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Switch active startup thesis, edit calibrations, or delete one or more profiles when no longer needed.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-200 transition-colors"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Feedback Banners */}
        {actionSuccess && (
          <div className="mx-6 mt-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{actionSuccess}</span>
            </div>
            <button onClick={() => setActionSuccess(null)} className="text-emerald-600 hover:text-emerald-900">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {actionError && (
          <div className="mx-6 mt-4 p-3 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{actionError}</span>
            </div>
            <button onClick={() => setActionError(null)} className="text-red-600 hover:text-red-900">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Search & Actions Bar */}
        <div className="p-4 sm:px-6 border-b border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white">
          <div className="flex items-center gap-2 flex-1 max-w-sm">
            <input
              type="text"
              placeholder="Search profiles by name, sector, stage..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-between sm:justify-end">
            {/* Batch Selection Action Button */}
            {selectedIds.length > 0 && (
              <button
                id="batch-delete-btn"
                onClick={() => setConfirmTarget({ type: 'batch', ids: selectedIds })}
                className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer animate-in fade-in"
              >
                <Trash2 className="w-3.5 h-3.5 text-red-600" />
                <span>Delete Selected ({selectedIds.length})</span>
              </button>
            )}

            <button
              onClick={handleAddNew}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Company</span>
            </button>
          </div>
        </div>

        {/* Select All Checkbox Strip */}
        {filteredCompanies.length > 0 && (
          <div className="px-6 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <label className="flex items-center gap-2 cursor-pointer select-none font-semibold">
              <input
                type="checkbox"
                checked={isAllSelected}
                onChange={toggleSelectAll}
                className="w-4 h-4 rounded text-blue-600 bg-white border-slate-300 focus:ring-blue-500 cursor-pointer accent-blue-600"
              />
              <span>Select All ({filteredCompanies.length})</span>
            </label>
            {selectedIds.length > 0 && (
              <span className="text-[11px] font-bold text-blue-600">
                {selectedIds.length} of {filteredCompanies.length} selected
              </span>
            )}
          </div>
        )}

        {/* Company Profiles List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
          {filteredCompanies.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-700">
                  {searchQuery ? "No company profiles match your search" : "No company profiles available"}
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  {searchQuery ? "Try searching with a different keyword or clear the search." : "Create your first company profile to start matching with top venture capital firms."}
                </p>
              </div>
              <button
                onClick={handleAddNew}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Company Profile</span>
              </button>
            </div>
          ) : (
            filteredCompanies.map((company) => {
              const isActive = activeCompany?.id === company.id;
              const isSelected = selectedIds.includes(company.id);

              return (
                <div
                  key={company.id}
                  className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    isActive 
                      ? 'bg-blue-50/40 border-blue-300 ring-1 ring-blue-300/60 shadow-xs' 
                      : isSelected
                        ? 'bg-slate-50 border-slate-300'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
                  }`}
                >
                  {/* Left: Checkbox & Company Details */}
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="pt-1">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectOne(company.id)}
                        className="w-4 h-4 rounded text-blue-600 bg-white border-slate-300 focus:ring-blue-500 cursor-pointer accent-blue-600"
                        title="Select for batch action"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-slate-900 text-sm truncate">
                          {company.name}
                        </h3>
                        {isActive && (
                          <span className="bg-blue-600 text-white text-[10px] font-bold px-2 py-0.2 rounded-full uppercase tracking-wider">
                            Active
                          </span>
                        )}
                        <span className={`text-[10px] font-bold px-2 py-0.2 rounded border ${
                          company.entityType === 'business_unit'
                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                            : company.entityType === 'practice_group'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-blue-50 text-blue-700 border-blue-200'
                        }`}>
                          {company.entityType === 'business_unit'
                            ? 'Enterprise BU'
                            : company.entityType === 'practice_group'
                            ? 'Practice Group'
                            : 'Standalone'}
                        </span>
                        <span className="bg-slate-100 text-slate-700 text-[10px] font-bold px-2 py-0.2 rounded border border-slate-200">
                          {company.stage || 'Seed'}
                        </span>
                        {company.parentOrganization && (
                          <span className="text-[11px] text-slate-500 font-medium truncate">
                            via {company.parentOrganization}
                          </span>
                        )}
                      </div>

                      {company.oneLineDescription && (
                        <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                          {company.oneLineDescription}
                        </p>
                      )}

                      {/* Sectors and Metrics */}
                      <div className="flex items-center gap-3 mt-2 flex-wrap text-[11px] text-slate-500">
                        {company.headquarters && (
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-slate-400" />
                            {company.headquarters}
                          </span>
                        )}
                        {company.currentRoundTarget > 0 && (
                          <span className="flex items-center gap-1 font-semibold text-slate-700">
                            <DollarSign className="w-3 h-3 text-emerald-600" />
                            Target: {formatCurrency(company.currentRoundTarget)}
                          </span>
                        )}
                        <span className="flex items-center gap-1 text-slate-600">
                          <span className="text-slate-400">Raised:</span>
                          <span className={company.capitalRaised > 0 ? "font-semibold text-slate-800" : "font-normal text-emerald-700"}>
                            {formatCapitalRaised(company.capitalRaised)}
                          </span>
                        </span>
                        {Array.isArray(company.sectors) && company.sectors.length > 0 && (
                          <div className="flex items-center gap-1 flex-wrap">
                            {company.sectors.slice(0, 2).map((s) => (
                              <span key={s} className="bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded text-[10px] font-medium border border-slate-200">
                                {s}
                              </span>
                            ))}
                            {company.sectors.length > 2 && (
                              <span className="text-slate-400 text-[10px]">
                                +{company.sectors.length - 2}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center border-t sm:border-t-0 pt-3 sm:pt-0 w-full sm:w-auto justify-end">
                    {!isActive ? (
                      <button
                        onClick={() => handleSwitchActive(company)}
                        className="px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors cursor-pointer"
                        title="Set as active working profile"
                      >
                        Set Active
                      </button>
                    ) : (
                      <span className="text-[11px] font-bold text-blue-700 bg-blue-100/70 px-2.5 py-1 rounded-lg">
                        Selected
                      </span>
                    )}

                    <button
                      onClick={() => handleEdit(company)}
                      className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                      title="Edit Profile"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => setConfirmTarget({ type: 'single', company })}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      title="Delete Profile"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-4 sm:px-6 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            {companies.length} registered {companies.length === 1 ? 'company' : 'companies'}
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-xl transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmTarget && (
        <div className="fixed inset-0 z-60 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-900">
                {confirmTarget.type === 'single'
                  ? `Delete "${confirmTarget.company?.name || 'Company Profile'}"?`
                  : `Delete ${confirmTarget.ids?.length} Selected Company Profiles?`}
              </h3>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                This action cannot be undone. This will permanently remove the company profile, its fundraising calibrations, thesis scoring parameters, and any active CRM shortlists associated with it.
              </p>
            </div>

            <div className="flex items-center gap-2.5 justify-end pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmTarget(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={deleting}
                onClick={executeDelete}
                className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-2 shadow-xs cursor-pointer disabled:opacity-50"
              >
                {deleting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>Yes, Permanently Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
