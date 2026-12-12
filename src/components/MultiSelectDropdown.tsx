import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Check, X, Search, Layers } from 'lucide-react';

export interface MultiSelectOption {
  label: string;
  value: string;
  count?: number;
  badge?: string;
}

export interface MultiSelectDropdownProps {
  label: string;
  options: MultiSelectOption[];
  selected: string[];
  onChange: (newSelected: string[]) => void;
  icon?: React.ReactNode;
  placeholder?: string;
  themeColor?: 'blue' | 'indigo' | 'purple' | 'emerald' | 'amber';
}

export function MultiSelectDropdown({
  label,
  options,
  selected,
  onChange,
  icon,
  placeholder = 'All selected',
  themeColor = 'blue'
}: MultiSelectDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Filter options by search query
  const filteredOptions = useMemo(() => {
    if (!searchQuery.trim()) return options;
    const q = searchQuery.toLowerCase().trim();
    return options.filter(opt => 
      opt.label.toLowerCase().includes(q) || opt.value.toLowerCase().includes(q)
    );
  }, [options, searchQuery]);

  // Toggle single option
  const toggleOption = (val: string) => {
    if (selected.includes(val)) {
      onChange(selected.filter(item => item !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  // Select all currently filtered options
  const handleSelectAll = () => {
    const allFilteredValues = filteredOptions.map(o => o.value);
    const combined = Array.from(new Set([...selected, ...allFilteredValues]));
    onChange(combined);
  };

  // Clear all selections for this filter
  const handleClear = () => {
    onChange([]);
  };

  // Color themes
  const colorStyles = {
    blue: {
      badge: 'bg-blue-100 text-blue-800 border-blue-200',
      activeButton: 'border-blue-500 ring-2 ring-blue-100 bg-blue-50/40',
      checkbox: 'text-blue-600 focus:ring-blue-500',
      dot: 'bg-blue-600',
      tag: 'bg-blue-50 text-blue-700 border-blue-200'
    },
    indigo: {
      badge: 'bg-indigo-100 text-indigo-800 border-indigo-200',
      activeButton: 'border-indigo-500 ring-2 ring-indigo-100 bg-indigo-50/40',
      checkbox: 'text-indigo-600 focus:ring-indigo-500',
      dot: 'bg-indigo-600',
      tag: 'bg-indigo-50 text-indigo-700 border-indigo-200'
    },
    purple: {
      badge: 'bg-purple-100 text-purple-800 border-purple-200',
      activeButton: 'border-purple-500 ring-2 ring-purple-100 bg-purple-50/40',
      checkbox: 'text-purple-600 focus:ring-purple-500',
      dot: 'bg-purple-600',
      tag: 'bg-purple-50 text-purple-700 border-purple-200'
    },
    emerald: {
      badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      activeButton: 'border-emerald-500 ring-2 ring-emerald-100 bg-emerald-50/40',
      checkbox: 'text-emerald-600 focus:ring-emerald-500',
      dot: 'bg-emerald-600',
      tag: 'bg-emerald-50 text-emerald-700 border-emerald-200'
    },
    amber: {
      badge: 'bg-amber-100 text-amber-800 border-amber-200',
      activeButton: 'border-amber-500 ring-2 ring-amber-100 bg-amber-50/40',
      checkbox: 'text-amber-600 focus:ring-amber-500',
      dot: 'bg-amber-600',
      tag: 'bg-amber-50 text-amber-700 border-amber-200'
    }
  }[themeColor];

  // Summary label
  const summaryText = useMemo(() => {
    if (selected.length === 0) return `All (${options.length})`;
    if (selected.length === 1) {
      const found = options.find(o => o.value === selected[0]);
      return found ? found.label : selected[0];
    }
    if (selected.length === 2) {
      const labels = selected.map(val => {
        const found = options.find(o => o.value === val);
        return found ? found.label : val;
      });
      return labels.join(', ');
    }
    return `${selected.length} selected`;
  }, [selected, options]);

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Field Label */}
      <div className="flex items-center justify-between mb-1">
        <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1">
          {icon}
          <span>{label}</span>
        </label>
        {selected.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="text-[10px] text-slate-400 hover:text-red-600 font-semibold transition-colors"
          >
            Clear ({selected.length})
          </button>
        )}
      </div>

      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full text-left bg-slate-50 hover:bg-white border rounded-xl px-3 py-2 text-xs font-medium text-slate-700 flex items-center justify-between gap-2 transition-all shadow-2xs ${
          selected.length > 0 
            ? `${colorStyles.activeButton} border-slate-300` 
            : 'border-slate-200 hover:border-slate-300'
        }`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-2 truncate">
          {selected.length > 0 && (
            <span className={`w-2 h-2 rounded-full ${colorStyles.dot} shrink-0`} />
          )}
          <span className={`truncate ${selected.length > 0 ? 'font-bold text-slate-900' : 'text-slate-600'}`}>
            {summaryText}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {selected.length > 0 && (
            <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full border ${colorStyles.badge}`}>
              {selected.length}
            </span>
          )}
          <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {/* Dropdown Popover */}
      {isOpen && (
        <div className="absolute top-full left-0 mt-1.5 w-72 sm:w-80 bg-white rounded-xl border border-slate-200 shadow-xl z-50 overflow-hidden animate-in fade-in-50 zoom-in-95 duration-100 flex flex-col max-h-96">
          {/* Header Action Bar */}
          <div className="p-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800">
              Select {label}
            </span>
            <div className="flex items-center gap-2 text-[11px] font-semibold">
              <button
                type="button"
                onClick={handleSelectAll}
                className="text-blue-600 hover:text-blue-800 hover:underline px-1 py-0.5 rounded"
              >
                Select All
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={handleClear}
                className="text-slate-500 hover:text-red-600 hover:underline px-1 py-0.5 rounded"
              >
                Reset
              </button>
            </div>
          </div>

          {/* Search within dropdown if > 5 options */}
          {options.length > 5 && (
            <div className="p-2 border-b border-slate-100 bg-white">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${label.toLowerCase()}...`}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-7 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  autoFocus
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Options Checklist */}
          <div className="overflow-y-auto custom-scrollbar p-1.5 space-y-0.5 max-h-56">
            {filteredOptions.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                No matching options for "{searchQuery}"
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isChecked = selected.includes(opt.value);
                return (
                  <div
                    key={opt.value}
                    onClick={() => toggleOption(opt.value)}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                      isChecked 
                        ? 'bg-blue-50/70 font-semibold text-blue-900' 
                        : 'hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 pr-2">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}} // Handled by div onClick
                        className={`w-3.5 h-3.5 rounded border-slate-300 ${colorStyles.checkbox} focus:ring-offset-0 pointer-events-none`}
                      />
                      <span className="truncate">{opt.label}</span>
                    </div>

                    {typeof opt.count === 'number' && (
                      <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full shrink-0 ${
                        isChecked 
                          ? 'bg-blue-200/70 text-blue-800' 
                          : 'bg-slate-100 text-slate-500'
                      }`}>
                        {opt.count}
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Footer Bar */}
          <div className="p-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
            <span className="text-[11px] text-slate-500">
              {selected.length} of {options.length} selected
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold shadow-2xs transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
