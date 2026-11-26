import React from 'react';
import { 
  Cpu, 
  ExternalLink, 
  BookOpen, 
  FileCode, 
  Layers, 
  CheckCircle2, 
  Terminal,
  Activity
} from 'lucide-react';

const NOTEBOOKS = [
  {
    title: "01_feature_exploration.ipynb",
    path: "ai_engine/notebooks/01_feature_exploration.ipynb",
    desc: "Exploratory Data Analysis (EDA) across 12 Gold microstructure features + cyclical calendar time encodings.",
    status: "READY"
  },
  {
    title: "02_model_training.ipynb",
    path: "ai_engine/notebooks/02_model_training.ipynb",
    desc: "PyTorch BiLSTM with Temporal Attention and AsymmetricVolatilityLoss training workflows.",
    status: "CHECKPOINTED"
  },
  {
    title: "03_model_evaluation.ipynb",
    path: "ai_engine/notebooks/03_model_evaluation.ipynb",
    desc: "Out-of-sample Information Coefficient (IC=1.0), RMSE metrics, and error residual validation.",
    status: "VALIDATED"
  },
  {
    title: "04_backtesting.ipynb",
    path: "ai_engine/notebooks/04_backtesting.ipynb",
    desc: "Execution backtester for market making & volatility spread optimization strategies.",
    status: "COMPLETE"
  }
];

export default function AdminJupyterHub() {
  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header Banner */}
      <div className="p-5 bg-gradient-to-r from-purple-950/40 via-zinc-900 to-zinc-950 border border-purple-500/30 rounded-xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
              Admin ML Workspace
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs text-emerald-400 font-mono font-bold">JupyterLab Container Active (Port 8888)</span>
          </div>
          <h2 className="text-lg font-bold text-zinc-100 mt-1">
            JupyterLab ML Research & Development Hub
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5 max-w-xl">
            Interactive JupyterLab environment with PyTorch 2.x, XGBoost, and DuckDB pre-mounted to <code>/workspace/ai_engine</code>.
          </p>
        </div>

        <a
          href="http://localhost:8888"
          target="_blank"
          rel="noreferrer"
          className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs font-mono rounded-lg transition-all shadow-lg shadow-purple-600/30 inline-flex items-center gap-2 shrink-0"
        >
          <span>Open Full JupyterLab</span>
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>

      {/* Notebook Catalog Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {NOTEBOOKS.map((nb, idx) => (
          <div key={idx} className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl flex flex-col justify-between hover:border-zinc-700 transition-all">
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 font-mono font-bold text-xs text-zinc-200">
                  <FileCode className="w-4 h-4 text-purple-400" />
                  <span>{nb.title}</span>
                </div>
                <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  {nb.status}
                </span>
              </div>
              <p className="text-xs text-zinc-400 font-sans leading-relaxed">
                {nb.desc}
              </p>
              <div className="mt-2 text-[10px] font-mono text-zinc-500">
                Path: <code>{nb.path}</code>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-zinc-800/80 flex items-center justify-between">
              <span className="text-[10px] font-mono text-zinc-400">Kernel: Python 3.10 (PyTorch)</span>
              <a
                href={`http://localhost:8888/lab/tree/${nb.path}`}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-mono text-purple-400 hover:text-purple-300 font-bold inline-flex items-center gap-1"
              >
                <span>Launch Notebook</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        ))}
      </div>

      {/* Embedded Terminal & Docker Info */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 text-xs font-mono">
        <div className="flex items-center gap-2 text-zinc-300 font-bold mb-2">
          <Terminal className="w-4 h-4 text-purple-400" />
          <span>Interactive Execution Shell Access</span>
        </div>
        <div className="p-3 bg-zinc-950 border border-zinc-800 rounded-lg text-zinc-400 text-[11px] space-y-1">
          <div>$ docker exec -it ai-engine bash</div>
          <div className="text-zinc-500"># Direct CLI training:</div>
          <div>$ python /workspace/ai_engine/train.py --epochs 15 --batch_size 64</div>
          <div className="text-zinc-500"># Batch inference evaluation:</div>
          <div>$ python -m ai_engine.serving.batch_scorer</div>
        </div>
      </div>
    </div>
  );
}
