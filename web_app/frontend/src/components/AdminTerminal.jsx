import React, { useState, useEffect, useRef } from 'react';
import { Terminal, Play, Pause, Trash2, Radio, Search, Server, ArrowDown } from 'lucide-react';

export default function AdminTerminal() {
  const [logs, setLogs] = useState([]);
  const [speed, setSpeed] = useState({});
  const [workerStream, setWorkerStream] = useState(null);
  const [source, setSource] = useState('all');
  const [search, setSearch] = useState('');
  const [live, setLive] = useState(true);
  const [stickToBottom, setStickToBottom] = useState(true);
  const containerRef = useRef(null);

  const fetchLogs = async () => {
    try {
      const res = await fetch(`/api/observability/live-logs?source=${source}&limit=200`);
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs || []);
        setSpeed(data.speed_layer || {});
        setWorkerStream(data.worker_stream || null);
      }
    } catch (e) {
      console.error('Failed to fetch live logs:', e);
    }
  };

  useEffect(() => {
    fetchLogs();
    if (!live) return;
    const timer = setInterval(fetchLogs, 2000);
    return () => clearInterval(timer);
  }, [source, live]);

  useEffect(() => {
    if (live && stickToBottom && containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [logs, live, stickToBottom]);

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
    setStickToBottom(atBottom);
  };

  const jumpToLatest = () => {
    setStickToBottom(true);
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  };

  const filteredLogs = search
    ? logs.filter(l => l.message?.toLowerCase().includes(search.toLowerCase()))
    : logs;

  const prices = speed.latest_prices || {};

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Lambda Speed Layer Live Pulse Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3 bg-zinc-900/60 border border-emerald-500/30 rounded-xl">
          <div className="flex items-center justify-between text-[10px] uppercase font-semibold text-zinc-400 mb-1">
            <span>Speed Layer Stream</span>
            <Radio className={`w-3.5 h-3.5 ${speed.speed_active ? 'text-emerald-400 animate-pulse' : 'text-zinc-500'}`} />
          </div>
          <div className={`text-base font-bold font-mono ${speed.speed_active ? 'text-emerald-400' : 'text-zinc-400'}`}>
            {speed.speed_active ? 'LIVE CONNECTED' : 'DISCONNECTED'}
          </div>
          <div className="text-[10px] text-zinc-400 mt-0.5 font-mono">
            Lag: {speed.lag_ms !== null && speed.lag_ms !== undefined ? `${speed.lag_ms} ms` : '—'}
          </div>
        </div>

        <div className="p-3 bg-zinc-900/60 border border-zinc-800 rounded-xl">
          <div className="text-[10px] uppercase font-semibold text-zinc-400 mb-1">Live Ticks Buffered</div>
          <div className="text-base font-bold font-mono text-zinc-100">
            {(speed.total_ticks_ingested || 0).toLocaleString()}
          </div>
          <div className="text-[10px] text-zinc-400 mt-0.5 font-mono">
            S3 Hot Flushes: {speed.s3_hot_flushes || 0}
          </div>
        </div>

        <div className="p-3 bg-zinc-900/60 border border-zinc-800 rounded-xl col-span-2">
          <div className="flex items-center justify-between text-[10px] uppercase font-semibold text-zinc-400 mb-1">
            <span>Live Binance Tick Prices</span>
            <Server className="w-3.5 h-3.5 text-sky-400" />
          </div>
          <div className="flex flex-wrap gap-4 font-mono text-xs mt-1">
            {['BTCUSDT', 'ETHUSDT', 'SOLUSDT'].map(sym => (
              <div key={sym} className="flex items-center gap-1.5">
                <span className="text-zinc-400">{sym}:</span>
                <span className="text-amber-300 font-bold">
                  {prices[sym] ? `$${Number(prices[sym]).toLocaleString()}` : '—'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live Terminal Console */}
      <div className="bg-zinc-950 border border-zinc-800 rounded-xl overflow-hidden shadow-2xl">
        <div className="px-4 py-3 bg-zinc-900/80 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-bold text-zinc-100 font-mono">
              Live Backend & CloudWatch Telemetry Terminal
            </span>
            {workerStream && (
              <span className="hidden md:inline text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-sky-300 border border-zinc-700 truncate max-w-[240px]">
                Stream: {workerStream}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter logs..."
                className="pl-8 pr-2.5 py-1 bg-zinc-950 border border-zinc-800 rounded text-xs font-mono text-zinc-200 focus:outline-none focus:border-emerald-500/50 w-40"
              />
            </div>

            <select
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="px-2.5 py-1 bg-zinc-950 border border-zinc-800 rounded text-xs font-mono text-zinc-200"
            >
              <option value="all">All Sources</option>
              <option value="webapp">Web App Backend</option>
              <option value="worker">AWS de-worker (CloudWatch)</option>
            </select>

            <button
              onClick={() => setLive(prev => !prev)}
              className={`px-2.5 py-1 rounded text-xs font-mono font-bold border inline-flex items-center gap-1 ${
                live
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                  : 'bg-zinc-800 border-zinc-700 text-zinc-300'
              }`}
            >
              {live ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{live ? 'Live (2s)' : 'Paused'}</span>
            </button>

            {!stickToBottom && (
              <button
                onClick={jumpToLatest}
                className="px-2.5 py-1 rounded text-xs font-mono font-bold bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 inline-flex items-center gap-1"
                title="Resume following latest logs"
              >
                <ArrowDown className="w-3 h-3" />
                <span>Jump to Latest</span>
              </button>
            )}

            <button
              onClick={() => setLogs([])}
              className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-zinc-200"
              title="Clear View"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div
          ref={containerRef}
          onScroll={handleScroll}
          className="p-4 font-mono text-[11px] leading-relaxed h-[460px] overflow-y-auto space-y-1"
        >
          {filteredLogs.length === 0 ? (
            <div className="text-zinc-500 text-center py-12">
              Waiting for backend or CloudWatch log events...
            </div>
          ) : (
            filteredLogs.map((l, idx) => {
              const isErr = l.level === 'ERROR' || l.level === 'CRITICAL';
              const isWarn = l.level === 'WARNING' || l.level === 'WARN';
              const isWorker = l.source === 'de-worker';
              return (
                <div key={idx} className="flex items-start gap-2 hover:bg-zinc-900/50 px-1 rounded">
                  <span className={`shrink-0 px-1.5 py-0.2 rounded text-[9px] font-bold uppercase ${
                    isWorker ? 'bg-sky-500/20 text-sky-300' : 'bg-zinc-800 text-zinc-400'
                  }`}>
                    {l.source}
                  </span>
                  <span className={`break-all ${
                    isErr ? 'text-rose-400' : isWarn ? 'text-amber-300' : 'text-zinc-300'
                  }`}>
                    {l.message}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
