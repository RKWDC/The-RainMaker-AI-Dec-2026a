import React, { useState } from 'react';
import { 
  X, Send, Copy, Check, Mail, ExternalLink, Sparkles, 
  Building2, UserCheck, ShieldCheck, Clock, MessageSquareQuote, 
  HelpCircle, AlertCircle, CheckCircle2, ChevronRight
} from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { useCompany } from '../../lib/companyContext';
import { submitWarmIntroRequest } from '../../lib/linkedInUtils';

interface RequestWarmIntroModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetContact: {
    name: string;
    company: string;
    position?: string;
    url?: string;
    email?: string;
    connectedOn?: string;
  };
  contextType?: 'capital' | 'customer';
  targetEntityName?: string;
  onSuccess?: (msg: string) => void;
}

export default function RequestWarmIntroModal({
  isOpen,
  onClose,
  targetContact,
  contextType = 'capital',
  targetEntityName,
  onSuccess
}: RequestWarmIntroModalProps) {
  const { user } = useAuth();
  const { activeCompany } = useCompany();

  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startupName = activeCompany?.name || 'Our Company';
  const founderName = user?.displayName || user?.email?.split('@')[0] || 'Founder';
  const founderEmail = user?.email || 'founder@company.com';
  const companyDescription = activeCompany?.tagline || activeCompany?.description || 'enterprise B2B platform';

  // Generate a tailored, high-converting intro note to Robert
  const defaultSubject = `Warm Intro Request: ${founderName} (${startupName}) <> ${targetContact.name} (${targetContact.company})`;
  
  const defaultBody = `Hi Robert,

Hope you're having a productive week!

I noticed that you are directly connected on LinkedIn to ${targetContact.name} (${targetContact.position || 'Executive'} at ${targetContact.company}). 

${
  contextType === 'capital'
    ? `We are currently actively in market speaking with aligned investors for ${startupName}, and ${targetContact.company}'s investment thesis and track record align with our growth trajectory.`
    : `We are currently engaging enterprise leaders in the ${targetContact.company} ecosystem for ${startupName}, and ${targetContact.name}'s leadership scope makes them the ideal strategic stakeholder for a discussion.`
}

Would you be comfortable facilitating a warm introduction? To make this completely effortless for you, I have prepared a quick forwardable blurb below that you can pass along directly:

--------------------------------------------------
FORWARDABLE BLURB:
"Hi ${targetContact.name.split(' ')[0]},

I'd like to introduce you to ${founderName}, founder of ${startupName}. ${startupName} is building ${companyDescription}.

Given your work at ${targetContact.company}, I immediately thought of you and felt a short 15-minute conversation would be mutually valuable. 

I'll let you two take it from here!

Best,
Robert"
--------------------------------------------------

Thank you so much for opening your network to help us move faster. Let me know if you need any additional background or metrics before sending!

Best regards,
${founderName}
${founderEmail}`;

  const [emailSubject, setEmailSubject] = useState(defaultSubject);
  const [emailBody, setEmailBody] = useState(defaultBody);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(`Subject: ${emailSubject}\n\n${emailBody}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleMailTo = () => {
    const to = 'RobertKWilliams.DC@gmail.com';
    const mailtoUrl = `mailto:${to}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;
    window.location.href = mailtoUrl;
  };

  const handleSubmitRequest = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await submitWarmIntroRequest({
        requesterEmail: founderEmail,
        requesterName: founderName,
        targetContactName: targetContact.name,
        targetCompany: targetContact.company,
        targetPosition: targetContact.position,
        targetUrl: targetContact.url,
        contextType,
        blurb: emailBody
      });
      setSubmitted(true);
      if (onSuccess) {
        onSuccess(`Introduction request to ${targetContact.name} queued for Robert Williams!`);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to submit introduction request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 bg-linear-to-r from-amber-50 via-purple-50 to-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-linear-to-br from-amber-500 to-purple-600 flex items-center justify-center text-white shadow-sm font-bold text-lg">
              👑
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">Request Warm Intro via Robert Williams</h3>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                  1st Degree Network
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Leverage Robert's 12.4k master connections with an effortless forwardable note
              </p>
            </div>
          </div>
          <button 
            type="button" 
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-4">
          
          {/* Target & Connector Card */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Target Contact</span>
              <div className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <span>{targetContact.name}</span>
                {targetContact.url && (
                  <a 
                    href={targetContact.url} 
                    target="_blank" 
                    rel="noreferrer" 
                    className="text-blue-600 hover:text-blue-800"
                    title="View LinkedIn Profile"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
              <div className="text-slate-600 font-medium">{targetContact.position || 'Leadership'}</div>
              <div className="text-slate-500 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-semibold text-slate-700">{targetContact.company}</span>
              </div>
              {targetContact.connectedOn && (
                <div className="text-[11px] text-slate-400">
                  Connected with Robert on {targetContact.connectedOn}
                </div>
              )}
            </div>

            <div className="space-y-1 sm:border-l sm:border-slate-200 sm:pl-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> Connector (Platform Admin)
              </span>
              <div className="font-bold text-sm text-slate-900">Robert Williams</div>
              <div className="text-slate-600">Platform Admin & General Partner</div>
              <div className="text-slate-500 font-mono text-[11px]">RobertKWilliams.DC@gmail.com</div>
              <div className="text-[11px] text-amber-700 font-medium flex items-center gap-1 pt-0.5">
                <span>✨ 12,441 1st-degree LinkedIn relationships</span>
              </div>
            </div>
          </div>

          {/* Submission Notice */}
          {submitted ? (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
              <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-emerald-900">Introduction Request Submitted!</h4>
              <p className="text-xs text-emerald-700 max-w-md mx-auto">
                Your warm introduction request for <strong>{targetContact.name}</strong> at <strong>{targetContact.company}</strong> has been recorded in Platform Admin for Robert Williams. You can also copy the blurb or email him directly.
              </p>
            </div>
          ) : (
            <>
              {/* Draft Message Editor */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                    Double Opt-in Intro Request Note:
                  </label>
                  <span className="text-[11px] text-slate-400">Editable before sending</span>
                </div>

                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    placeholder="Subject line..."
                    className="w-full text-xs font-semibold px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-purple-500 focus:bg-white transition-all text-slate-800"
                  />
                  <textarea
                    rows={10}
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    className="w-full text-xs font-mono px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-purple-500 focus:bg-white transition-all text-slate-800 leading-relaxed"
                  />
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                  <span>{error}</span>
                </div>
              )}
            </>
          )}

        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-2 rounded-lg border border-slate-300 hover:bg-white text-slate-700 font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
              <span>{copied ? 'Copied to Clipboard!' : 'Copy Note'}</span>
            </button>
            <button
              type="button"
              onClick={handleMailTo}
              className="px-3 py-2 rounded-lg border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-700 font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
              title="Open email draft directly to RobertKWilliams.DC@gmail.com"
            >
              <Mail className="w-3.5 h-3.5 text-purple-600" />
              <span>Email Robert Directly</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg text-slate-600 hover:text-slate-800 text-xs font-semibold cursor-pointer"
            >
              {submitted ? 'Done' : 'Cancel'}
            </button>
            {!submitted && (
              <button
                type="button"
                onClick={handleSubmitRequest}
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-linear-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-xs shadow-sm hover:shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? 'Submitting...' : 'Log Request in Admin'}</span>
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
