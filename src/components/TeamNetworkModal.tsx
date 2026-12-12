import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import LinkedInNetworkManager from './LinkedInNetworkManager';
import { LinkedInConnection } from '../types';

interface TeamNetworkModalProps {
  open: boolean;
  onClose: () => void;
  onConnectionsUpdated?: (connections: LinkedInConnection[]) => void;
}

export default function TeamNetworkModal({ open, onClose, onConnectionsUpdated }: TeamNetworkModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (open) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[70] bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col">
        <div className="p-5 border-b border-slate-200 flex justify-between items-center bg-slate-50 rounded-t-2xl shrink-0">
          <h2 className="text-xl font-bold text-slate-900">Team LinkedIn Network</h2>
          <button 
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-0">
          <LinkedInNetworkManager onConnectionsUpdated={onConnectionsUpdated} onUploadSuccess={onClose} />
        </div>
      </div>
    </div>,
    document.body
  );
}
