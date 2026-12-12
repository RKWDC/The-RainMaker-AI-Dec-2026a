import React, { useState } from 'react';
import { Investor } from '../../types';
import { X, Check } from 'lucide-react';

interface Props {
  selectedIds: string[];
  investors: Investor[];
  onClose: () => void;
  onUpdate: (ids: string[], updates: Partial<Investor>) => Promise<void>;
}

export default function BulkEditModal({ selectedIds, investors, onClose, onUpdate }: Props) {
  const [field, setField] = useState('stages');
  const [value, setValue] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  const handleSubmit = async () => {
    setIsUpdating(true);
    try {
      let finalValue: any = value;
      if (['stages', 'sectors', 'investorTypes'].includes(field)) {
        finalValue = value.split(',').map(s => s.trim()).filter(Boolean);
      }
      await onUpdate(selectedIds, { [field]: finalValue });
      onClose();
    } catch (e) {
      console.error(e);
      alert('Failed to update');
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
      <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-sm">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-bold text-slate-900">Bulk Edit {selectedIds.length} Investors</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Field to Update</label>
            <select 
              value={field} 
              onChange={e => setField(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option value="stages">Stages (comma separated)</option>
              <option value="sectors">Sectors (comma separated)</option>
              <option value="investorTypes">Investor Types (comma separated)</option>
              <option value="headquarters">Headquarters</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">New Value</label>
            <input 
              type="text"
              value={value}
              onChange={e => setValue(e.target.value)}
              placeholder="e.g. Series A, Series B"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
        </div>
        
        <button 
          onClick={handleSubmit}
          disabled={isUpdating || !value}
          className="mt-6 w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {isUpdating ? 'Updating...' : <><Check className="w-4 h-4" /> Apply to All</>}
        </button>
      </div>
    </div>
  );
}
