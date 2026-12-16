import React, { useState, useEffect } from 'react';
import {
  ExternalLink,
  BookOpen,
  FileCode,
  Terminal,
  Play,
  Plus,
  Loader2,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

export default function AdminJupyterHub({ authToken }) {
  const [notebooks, setNotebooks] = useState([]);
  const [jupyterUrl, setJupyterUrl] = useState(null);
  const [activeNotebook, setActiveNotebook] = useState(null);
  const [cells, setCells] = useState([]);
  const [cellOutputs, setCellOutputs] = useState({});
  const [runningCell, setRunningCell] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingNb, setLoadingNb] = useState(false);

  const authHeaders = {
    'Content-Type': 'application/json',
    ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
  };

  useEffect(() => {
    const fetchList = async () => {
      try {
        const res = await fetch('/api/admin/jupyter/notebooks');
        if (res.ok) {
          const json = await res.json();
          setNotebooks(json.notebooks || []);
          setJupyterUrl(json.jupyter_url || null);
        }
      } catch (e) {
        console.error('Failed to fetch notebooks:', e);
      } finally {
        setLoadingList(false);
      }
    };
    fetchList();
  }, []);

  const openNotebook = async (nbName) => {
    setLoadingNb(true);
    setActiveNotebook(nbName);
    setCellOutputs({});
    try {
      const res = await fetch(`/api/admin/jupyter/notebook?name=${encodeURIComponent(nbName)}`);
      if (res.ok) {
        const json = await res.json();
        setCells(json.cells || []);
      }
    } catch (e) {
      console.error('Failed to load notebook:', e);
    } finally {
      setLoadingNb(false);
    }
  };

  const runCell = async (idx, code) => {
    setRunningCell(idx);
    try {
      const res = await fetch('/api/admin/jupyter/run-cell', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ code }),
      });
      const json = await res.json();
      setCellOutputs(prev => ({ ...prev, [idx]: json }));
    } catch (e) {
      setCellOutputs(prev => ({
        ...prev,
        [idx]: { status: 'error', stderr: e.message, stdout: '', duration_ms: 0 },
      }));
    } finally {
      setRunningCell(null);
    }
  };

  const runAllCells = async () => {
    for (let i = 0; i < cells.length; i += 1) {
      if (cells[i].cell_type === 'code') {
        await runCell(i, cells[i].source);
      }
    }
  };

  const openScratchNotebook = () => {
    setActiveNotebook('scratch_session.ipynb');
    setCellOutputs({});
    setCells([
      {
        index: 0,
        cell_type: 'code',
        source: "import os\nimport duckdb\ncon = duckdb.connect(os.environ.get('GOLD_DB_PATH', 'web_app/backend/app/gold.duckdb'), read_only=True)\nprint(con.execute('SHOW TABLES').fetchdf())",
      },
    ]);
  };

  const addScratchCell = () => {
    setCells(prev => [
      ...prev,
      {
        index: prev.length,
        cell_type: 'code',
        source: "import os, duckdb\ncon = duckdb.connect(os.environ.get('GOLD_DB_PATH'), read_only=True)\nprint(con.execute('SHOW TABLES').fetchdf())",
      },
    ]);
  };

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
            <span className="text-xs text-emerald-400 font-mono font-bold">
              {jupyterUrl ? 'External JupyterLab Connected' : 'Built-In Cloud Python Kernel Ready'}
            </span>
          </div>
          <h2 className="text-lg font-bold text-zinc-100 mt-1">
            JupyterLab ML Research &amp; Interactive Notebook Runner
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5 max-w-xl">
            Run <code>.ipynb</code> research notebooks directly in the cloud against live <code>gold.duckdb</code> marts and <code>ai_engine/registry</code> models.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {jupyterUrl ? (
            <a
              href={jupyterUrl}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs font-mono rounded-lg transition-all shadow-lg shadow-purple-600/30 inline-flex items-center gap-2"
            >
              <span>Open Full JupyterLab</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          ) : (
            <button
              onClick={() => (notebooks[0] ? openNotebook(notebooks[0].name) : openScratchNotebook())}
              disabled={loadingList}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-bold text-xs font-mono rounded-lg transition-all shadow-lg shadow-purple-600/30 inline-flex items-center gap-2"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>Open Interactive Notebook</span>
            </button>
          )}
        </div>
      </div>

      {/* Notebook Catalog Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {loadingList ? (
          <div className="col-span-3 p-6 text-center text-xs text-zinc-400 font-mono">
            Loading notebooks from ai_engine/notebooks...
          </div>
        ) : (
          notebooks.map((nb) => {
            const isActive = activeNotebook === nb.name;
            return (
              <div
                key={nb.name}
                className={`p-4 bg-zinc-900/60 border rounded-xl flex flex-col justify-between transition-all ${
                  isActive ? 'border-purple-500/60 bg-purple-950/10' : 'border-zinc-800 hover:border-zinc-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2 font-mono font-bold text-xs text-zinc-200 truncate">
                      <FileCode className="w-4 h-4 text-purple-400 shrink-0" />
                      <span className="truncate">{nb.name}</span>
                    </div>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
                      {nb.cell_count} cells
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 font-sans leading-relaxed">
                    {nb.desc}
                  </p>
                  <div className="mt-2 text-[10px] font-mono text-zinc-500 truncate">
                    Path: <code>{nb.path}</code>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-zinc-800/80 flex items-center justify-between">
                  <span className="text-[10px] font-mono text-zinc-400">Kernel: Python 3.11</span>
                  <button
                    onClick={() => openNotebook(nb.name)}
                    className="text-xs font-mono text-purple-400 hover:text-purple-300 font-bold inline-flex items-center gap-1"
                  >
                    <Play className="w-3 h-3 fill-purple-400" />
                    <span>{isActive ? 'Loaded' : 'Launch Notebook'}</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Interactive In-App Notebook Runner */}
      {activeNotebook && (
        <div className="bg-zinc-950 border border-purple-500/30 rounded-xl overflow-hidden shadow-2xl">
          <div className="px-4 py-3 bg-zinc-900/80 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-purple-400" />
              <span className="text-xs font-bold font-mono text-zinc-100">{activeNotebook}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={addScratchCell}
                className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-mono inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Cell</span>
              </button>
              <button
                onClick={runAllCells}
                disabled={runningCell !== null || loadingNb}
                className="px-3 py-1 rounded bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-mono font-bold inline-flex items-center gap-1.5"
              >
                <Play className="w-3 h-3 fill-white" />
                <span>Run All Cells</span>
              </button>
            </div>
          </div>

          <div className="p-4 space-y-4">
            {loadingNb ? (
              <div className="py-8 text-center text-xs font-mono text-zinc-400">
                Loading notebook cells...
              </div>
            ) : (
              cells.map((cell, idx) => {
                const out = cellOutputs[idx];
                const isRunning = runningCell === idx;
                if (cell.cell_type === 'markdown') {
                  return (
                    <div key={idx} className="p-3 rounded-lg bg-zinc-900/40 border border-zinc-800/80 text-xs text-zinc-300 whitespace-pre-wrap">
                      {cell.source}
                    </div>
                  );
                }
                return (
                  <div key={idx} className="rounded-lg border border-zinc-800 bg-zinc-900/50 overflow-hidden">
                    <div className="px-3 py-1.5 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between">
                      <span className="text-[10px] font-mono text-zinc-400">In [{idx + 1}] · Python</span>
                      <button
                        onClick={() => runCell(idx, cell.source)}
                        disabled={runningCell !== null}
                        className="px-2.5 py-0.5 rounded bg-purple-600/80 hover:bg-purple-500 disabled:opacity-50 text-white text-[11px] font-mono font-bold inline-flex items-center gap-1"
                      >
                        {isRunning ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3 fill-white" />}
                        <span>{isRunning ? 'Running...' : 'Run'}</span>
                      </button>
                    </div>
                    <textarea
                      value={cell.source}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCells(prev => prev.map((c, i) => (i === idx ? { ...c, source: val } : c)));
                      }}
                      rows={Math.max(3, cell.source.split('\n').length)}
                      spellCheck={false}
                      className="w-full p-3 bg-zinc-950 text-zinc-200 font-mono text-xs focus:outline-none resize-y"
                    />
                    {out && (
                      <div className="p-3 bg-black/70 border-t border-zinc-800 font-mono text-[11px] space-y-1">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className={`inline-flex items-center gap-1 font-bold ${out.status === 'success' ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {out.status === 'success' ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                            {out.status === 'success' ? 'Executed' : 'Error'}
                          </span>
                          <span className="text-zinc-500">{out.duration_ms} ms</span>
                        </div>
                        {out.stdout && <pre className="text-zinc-200 whitespace-pre-wrap overflow-x-auto">{out.stdout}</pre>}
                        {out.stderr && <pre className="text-rose-400 whitespace-pre-wrap overflow-x-auto">{out.stderr}</pre>}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Embedded Terminal & CLI Info */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 text-xs font-mono">
        <div className="flex items-center gap-2 text-zinc-300 font-bold mb-2">
          <Terminal className="w-4 h-4 text-purple-400" />
          <span>Interactive Execution Shell Access</span>
        </div>
        <div className="p-3 bg-zinc-950 border border-zinc-800 rounded-lg text-zinc-400 text-[11px] space-y-1">
          <div>$ docker exec -it ai-engine bash</div>
          <div className="text-zinc-500"># Direct CLI training:</div>
          <div>$ python -m ai_engine.training.train_lstm</div>
        </div>
      </div>
    </div>
  );
}
