import React, { useState, useEffect } from 'react';
import { 
  Server, 
  Play, 
  Square, 
  RotateCw, 
  Activity, 
  ShieldCheck, 
  Cpu, 
  HardDrive,
  CheckCircle2,
  AlertTriangle,
  RefreshCw
} from 'lucide-react';

export default function InfrastructureView() {
  const [infraData, setInfraData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState({});

  const fetchInfra = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/infra/containers');
      if (res.ok) {
        const json = await res.json();
        setInfraData(json);
      }
    } catch (e) {
      console.error("Failed to fetch infrastructure telemetry:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInfra();
    const interval = setInterval(fetchInfra, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleContainerAction = async (name, action) => {
    setActionLoading(prev => ({ ...prev, [name]: action }));
    try {
      const res = await fetch(`/api/infra/containers/${name}/${action}`, {
        method: 'POST'
      });
      if (res.ok) {
        await fetchInfra();
      }
    } catch (e) {
      console.error(`Failed to ${action} container ${name}:`, e);
    } finally {
      setActionLoading(prev => ({ ...prev, [name]: null }));
    }
  };

  const containers = infraData?.containers || [];
  const runningCount = infraData?.running_containers || 0;
  const stoppedCount = infraData?.stopped_containers || 0;
  const totalCount = infraData?.total_containers || 8;

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Compact KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-3.5 bg-zinc-900/60 border border-sky-500/30 rounded-xl relative overflow-hidden group hover:border-sky-500/50 transition-all">
          <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
            <span className="text-sky-400">Total Containers</span>
            <Server className="w-3.5 h-3.5 text-sky-400" />
          </div>
          <div className="text-xl lg:text-2xl font-bold text-zinc-100 font-mono">
            {totalCount} Containers
          </div>
          <div className="text-[10px] text-zinc-400 mt-1 truncate">
            Docker Compose Lakehouse Stack
          </div>
        </div>

        <div className="p-3.5 bg-zinc-900/60 border border-emerald-500/30 rounded-xl relative overflow-hidden group hover:border-emerald-500/50 transition-all">
          <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
            <span className="text-emerald-400">Running Active</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="text-xl lg:text-2xl font-bold text-emerald-400 font-mono">
            {runningCount} Active
          </div>
          <div className="text-[10px] text-zinc-400 mt-1 flex items-center gap-1.5 truncate">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            Healthy & Serving Requests
          </div>
        </div>

        <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl relative overflow-hidden group hover:border-zinc-700 transition-all">
          <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
            <span>Stopped / Dormant</span>
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-xl lg:text-2xl font-bold text-zinc-200 font-mono">
            {stoppedCount} Dormant
          </div>
          <div className="text-[10px] text-zinc-500 mt-1 truncate">
            Can be started on demand
          </div>
        </div>

        <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl relative overflow-hidden group hover:border-zinc-700 transition-all">
          <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
            <span>Infrastructure Health</span>
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="text-xl lg:text-2xl font-bold text-emerald-400 font-mono">
            {infraData?.health_status || 'OPTIMAL'}
          </div>
          <div className="text-[10px] text-emerald-400/80 mt-1 truncate">
            Storage & Broker Synchronized
          </div>
        </div>
      </div>

      {/* Container Management & Controls Table */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl overflow-hidden shadow-xl">
        <div className="px-5 py-3 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-950/40">
          <div>
            <h3 className="text-xs font-bold text-zinc-100 flex items-center gap-2">
              <Server className="w-4 h-4 text-sky-400" />
              <span>Container Lifecycle Manager & Health Telemetry</span>
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Live lifecycle state with Start, Stop, and Restart controls
            </p>
          </div>
          <button
            onClick={fetchInfra}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-xs font-semibold transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-sky-400' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-950/70 border-b border-zinc-800 text-zinc-400 uppercase font-mono text-[10px]">
              <tr>
                <th className="py-2.5 px-3.5">Container</th>
                <th className="py-2.5 px-3.5">Service & Role</th>
                <th className="py-2.5 px-3.5">Category</th>
                <th className="py-2.5 px-3.5">Ports</th>
                <th className="py-2.5 px-3.5 text-center">Status</th>
                <th className="py-2.5 px-3.5 text-right">Resource Usage</th>
                <th className="py-2.5 px-3.5 text-right">Lifecycle Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 text-zinc-300 font-mono">
              {containers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-6 text-center text-zinc-500 font-sans">
                    Loading container infrastructure...
                  </td>
                </tr>
              ) : (
                containers.map((c) => {
                  const isRunning = c.status === 'RUNNING';
                  const currentAction = actionLoading[c.name];

                  return (
                    <tr key={c.name} className="hover:bg-zinc-800/40 transition-colors">
                      <td className="py-2 px-3.5">
                        <div className="font-bold text-zinc-100 flex items-center gap-1.5">
                          <span>{c.name}</span>
                          <span className={`w-1.5 h-1.5 rounded-full ${isRunning ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'}`} />
                        </div>
                        <div className="text-[10px] text-zinc-500 font-sans truncate">{c.image}</div>
                      </td>
                      <td className="py-2 px-3.5">
                        <div className="text-zinc-200 font-semibold text-[11px]">{c.service}</div>
                        <div className="text-[10px] text-zinc-400 font-sans">{c.role}</div>
                      </td>
                      <td className="py-2 px-3.5">
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-zinc-800 text-sky-300 border border-zinc-700">
                          {c.category}
                        </span>
                      </td>
                      <td className="py-2 px-3.5 text-zinc-400 text-[11px]">
                        {c.ports?.join(', ')}
                      </td>
                      <td className="py-2 px-3.5 text-center">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          isRunning 
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                            : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                        }`}>
                          {isRunning ? 'RUNNING' : 'STOPPED'}
                        </span>
                      </td>
                      <td className="py-2 px-3.5 text-right text-[11px]">
                        <div className="text-zinc-300">CPU: <span className="text-sky-300">{c.cpu_percent}</span></div>
                        <div className="text-[10px] text-zinc-500">Mem: {c.memory_usage}</div>
                      </td>
                      <td className="py-2 px-3.5 text-right space-x-1.5 whitespace-nowrap">
                        {Array.isArray(c.allowed_actions) ? (
                          c.allowed_actions.length === 0 ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-zinc-800/80 text-zinc-400 border border-zinc-700/60">
                              Managed by AWS
                            </span>
                          ) : (
                            <>
                              {c.allowed_actions.includes('start') && (
                                <button
                                  onClick={() => handleContainerAction(c.name, 'start')}
                                  disabled={!!currentAction}
                                  className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[11px] font-bold transition-all shadow-md shadow-emerald-600/20 inline-flex items-center gap-1"
                                >
                                  <Play className="w-3 h-3 fill-white" />
                                  <span>Start</span>
                                </button>
                              )}
                              {c.allowed_actions.includes('restart') && (
                                <button
                                  onClick={() => handleContainerAction(c.name, 'restart')}
                                  disabled={!!currentAction}
                                  className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-amber-300 rounded text-[11px] font-semibold transition-colors inline-flex items-center gap-1"
                                >
                                  <RotateCw className={`w-3 h-3 ${currentAction === 'restart' ? 'animate-spin' : ''}`} />
                                  <span>Restart</span>
                                </button>
                              )}
                              {c.allowed_actions.includes('stop') && (
                                <button
                                  onClick={() => handleContainerAction(c.name, 'stop')}
                                  disabled={!!currentAction}
                                  className="px-2.5 py-1 bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border border-rose-800/40 rounded text-[11px] font-semibold transition-colors inline-flex items-center gap-1"
                                >
                                  <Square className="w-3 h-3 fill-rose-300" />
                                  <span>Stop</span>
                                </button>
                              )}
                            </>
                          )
                        ) : isRunning ? (
                          <>
                            <button
                              onClick={() => handleContainerAction(c.name, 'restart')}
                              disabled={!!currentAction}
                              className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-amber-300 rounded text-[11px] font-semibold transition-colors inline-flex items-center gap-1"
                            >
                              <RotateCw className={`w-3 h-3 ${currentAction === 'restart' ? 'animate-spin' : ''}`} />
                              <span>Restart</span>
                            </button>
                            <button
                              onClick={() => handleContainerAction(c.name, 'stop')}
                              disabled={!!currentAction}
                              className="px-2.5 py-1 bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border border-rose-800/40 rounded text-[11px] font-semibold transition-colors inline-flex items-center gap-1"
                            >
                              <Square className="w-3 h-3 fill-rose-300" />
                              <span>Stop</span>
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => handleContainerAction(c.name, 'start')}
                            disabled={!!currentAction}
                            className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[11px] font-bold transition-all shadow-md shadow-emerald-600/20 inline-flex items-center gap-1"
                          >
                            <Play className="w-3 h-3 fill-white" />
                            <span>Start</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
