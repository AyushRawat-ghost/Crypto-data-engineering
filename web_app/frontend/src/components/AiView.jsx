import React from 'react';
import { 
  Cpu, 
  BrainCircuit, 
  Sparkles, 
  Network, 
  ActivitySquare,
  ExternalLink
} from 'lucide-react';

export default function AiView({ currentSub, data }) {
  const models = data?.models || [];
  const features = data?.features || [];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Subcategory: REPORTING & TELEMETRY */}
      {currentSub === 'telemetry' && (
        <>
          <div className="p-6 bg-gradient-to-r from-purple-950/40 via-zinc-900 to-zinc-950 border border-purple-500/30 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  AI Modeling Platform
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs text-emerald-400 font-mono">JupyterLab (ai-engine:8888)</span>
              </div>
              <h2 className="text-xl font-bold text-zinc-100 mt-2">
                Predictive Analytics & Real-Time Volatility Engine
              </h2>
              <p className="text-xs text-zinc-400 mt-1 max-w-2xl leading-relaxed">
                Connects directly to the Lakehouse S3 bucket to train PyTorch neural networks and XGBoost classifiers for market microstructure forecasting.
              </p>
            </div>

            <a
              href="http://localhost:8888"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition-all shadow-lg shadow-purple-600/30"
            >
              <span>Open JupyterLab</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Model Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {models.map((m, idx) => (
              <div key={idx} className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-2xl">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <BrainCircuit className="w-4 h-4 text-purple-400" />
                    <span className="font-bold text-sm text-zinc-100 font-mono">{m.name}</span>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] bg-purple-500/20 text-purple-300 border border-purple-500/30 font-mono">
                    {m.framework}
                  </span>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between text-zinc-400">
                    <span>Version:</span>
                    <span className="font-mono text-zinc-200">{m.version}</span>
                  </div>
                  <div className="flex justify-between text-zinc-400">
                    <span>Status:</span>
                    <span className="font-semibold text-emerald-400">{m.status}</span>
                  </div>
                  <div className="pt-2 border-t border-zinc-800 text-zinc-400">
                    <span className="text-[11px] uppercase font-mono block text-zinc-400 mb-1">Feature Inputs:</span>
                    <span className="font-mono text-purple-300 text-[11px]">{m.inputs}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Subcategory: ERROR HANDLING */}
      {currentSub === 'errors' && (
        <div className="p-8 text-center bg-zinc-900/40 border border-zinc-800 rounded-2xl">
          <Cpu className="w-8 h-8 text-purple-400/60 mx-auto mb-2" />
          <h4 className="text-sm font-bold text-zinc-200">No Model Runtime Errors</h4>
          <p className="text-xs text-zinc-400 mt-1 max-w-md mx-auto">
            The AI container has healthy GPU/CPU thread allocations and is awaiting Silver/Gold dataset signals.
          </p>
        </div>
      )}

      {/* Subcategory: DATA MODELS & SCHEMAS */}
      {currentSub === 'models' && (
        <div className="bg-zinc-900/60 border border-purple-500/30 rounded-2xl p-6 shadow-xl">
          <h3 className="text-sm font-bold text-zinc-100 mb-4 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-purple-400" />
            <span>AI Feature Engineering Manifest</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {features.map((feat, idx) => (
              <div key={idx} className="p-3 bg-zinc-950 border border-zinc-800 rounded-xl flex items-center justify-between">
                <span className="font-mono text-xs text-purple-300 font-semibold">{feat}</span>
                <span className="text-[10px] font-mono text-zinc-400">Computed Live</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
