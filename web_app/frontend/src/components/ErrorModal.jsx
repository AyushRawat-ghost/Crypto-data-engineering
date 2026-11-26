import React from 'react';
import { X, CheckCircle2, RotateCcw, Copy, Check, Terminal } from 'lucide-react';

export default function ErrorModal({ error, onClose, onToggleStatus }) {
  const [copied, setCopied] = React.useState(false);
  const [updating, setUpdating] = React.useState(false);

  if (!error) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(error.stack_trace || error.error_message);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleToggle = async () => {
    setUpdating(true);
    try {
      if (onToggleStatus) {
        await onToggleStatus(error.error_id);
      }
      onClose();
    } catch (e) {
      console.error(e);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-3xl bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400">
              <Terminal className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                <span>Error Diagnostic #{error.error_id}</span>
                <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-mono font-bold ${
                  error.severity === 'FATAL' 
                    ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' 
                    : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                }`}>
                  {error.severity}
                </span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                  error.resolved ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                }`}>
                  {error.resolved ? 'RESOLVED' : 'ACTIVE INCIDENT'}
                </span>
              </div>
              <div className="text-xs text-zinc-400 font-mono mt-0.5">
                {error.symbol || 'SYSTEM'} · Step: {error.pipeline_step || 'EXECUTION'} · {error.occurred_at ? new Date(error.occurred_at).toLocaleString() : ''}
              </div>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-4">
          <div>
            <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1">
              Error Message
            </div>
            <div className="p-3 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-rose-300 font-mono break-words">
              {error.error_message}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                Python Stack Trace
              </div>
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Trace'}</span>
              </button>
            </div>
            <pre className="p-4 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-300 font-mono overflow-x-auto leading-relaxed max-h-80 whitespace-pre-wrap">
              {error.stack_trace || 'No detailed stack trace recorded for this event.'}
            </pre>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-zinc-800 bg-zinc-950/40 flex items-center justify-between">
          <div className="text-xs text-zinc-500 font-mono">
            Stored in PostgreSQL: observability.bronze_error_logs
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-xs font-semibold transition-colors"
            >
              Close
            </button>
            <button
              onClick={handleToggle}
              disabled={updating}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all shadow-lg ${
                error.resolved
                  ? 'bg-amber-600 hover:bg-amber-500 text-white shadow-amber-600/20'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20'
              }`}
            >
              {error.resolved ? (
                <>
                  <RotateCcw className="w-4 h-4" />
                  <span>{updating ? 'Reopening...' : 'Reopen Incident (Set Active)'}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{updating ? 'Resolving...' : 'Mark as Resolved'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
