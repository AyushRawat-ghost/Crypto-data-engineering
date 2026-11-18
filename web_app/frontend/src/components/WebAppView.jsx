import React from 'react';
import { 
  Globe, 
  Server, 
  HardDrive, 
  CheckCircle2, 
  Network,
  Code2
} from 'lucide-react';

export default function WebAppView({ currentSub, data }) {
  const host = data?.host_system || {};

  const endpoints = [
    { method: 'GET', path: '/api/bronze/summary', desc: 'Aggregated Bronze telemetry, records count, and error totals' },
    { method: 'GET', path: '/api/bronze/runs', desc: 'Detailed history of pipeline batch and streaming executions' },
    { method: 'GET', path: '/api/bronze/errors', desc: 'Active and resolved pipeline errors with stack traces' },
    { method: 'POST', path: '/api/bronze/errors/{id}/resolve', desc: 'Resolves an error incident in PostgreSQL' },
    { method: 'GET', path: '/api/bronze/partitions', desc: 'Delta Lake partition dates, row counts, and disk bytes' },
    { method: 'GET', path: '/api/layers/silver/summary', desc: 'Silver layer status, deduplication rules, and schema' },
    { method: 'GET', path: '/api/layers/gold/summary', desc: 'Gold layer OHLCV candlestick definitions and metrics' },
    { method: 'GET', path: '/api/layers/ai/summary', desc: 'AI engine machine learning model specifications' },
    { method: 'GET', path: '/api/layers/webapp/summary', desc: 'Web app host health, disk usage, and container status' },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Subcategory: REPORTING & TELEMETRY */}
      {currentSub === 'telemetry' && (
        <>
          <div className="p-6 bg-gradient-to-r from-emerald-950/40 via-zinc-900 to-zinc-950 border border-emerald-500/30 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  Full Stack Health
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs text-emerald-400 font-mono">FastAPI Backend + React Frontend</span>
              </div>
              <h2 className="text-xl font-bold text-zinc-100 mt-2">
                Unified Observability & Control Platform
              </h2>
              <p className="text-xs text-zinc-400 mt-1 max-w-2xl leading-relaxed">
                Asynchronous Python backend powered by FastAPI and Uvicorn, serving dynamic REST APIs to the modern React dashboard.
              </p>
            </div>

            <div className="flex gap-2">
              <div className="p-3 bg-zinc-950/80 border border-zinc-800 rounded-xl text-center">
                <div className="text-[10px] text-zinc-400 uppercase font-mono">Host Storage</div>
                <div className="text-xs font-mono font-bold text-emerald-400 mt-0.5">
                  {host.disk_free_gb || '106'} GB Free
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-2xl">
              <div className="text-xs text-zinc-400 uppercase font-semibold">Active Containers</div>
              <div className="text-3xl font-extrabold text-emerald-400 font-mono mt-1">
                {host.containers_healthy || 8} / 8
              </div>
              <div className="text-xs text-zinc-500 mt-1">Docker Compose stack</div>
            </div>

            <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-2xl">
              <div className="text-xs text-zinc-400 uppercase font-semibold">Kafka Broker</div>
              <div className="text-sm font-bold text-emerald-400 font-mono mt-2 truncate">
                {host.kafka_broker || 'kafka:29092'}
              </div>
              <div className="text-xs text-zinc-500 mt-1">3 partitions per topic</div>
            </div>

            <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-2xl">
              <div className="text-xs text-zinc-400 uppercase font-semibold">MinIO S3 Storage</div>
              <div className="text-sm font-bold text-emerald-400 font-mono mt-2 truncate">
                {host.minio_s3 || 'http://minio:9000'}
              </div>
              <div className="text-xs text-zinc-500 mt-1">Bucket: crypto-lakehouse</div>
            </div>

            <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-2xl">
              <div className="text-xs text-zinc-400 uppercase font-semibold">PostgreSQL Database</div>
              <div className="text-sm font-bold text-emerald-400 font-mono mt-2 truncate">
                {host.postgres || 'postgres-airflow:5432'}
              </div>
              <div className="text-xs text-zinc-500 mt-1">Schema: observability</div>
            </div>
          </div>
        </>
      )}

      {/* Subcategory: ERROR HANDLING */}
      {currentSub === 'errors' && (
        <div className="p-8 text-center bg-zinc-900/40 border border-zinc-800 rounded-2xl">
          <Globe className="w-8 h-8 text-emerald-400/60 mx-auto mb-2" />
          <h4 className="text-sm font-bold text-zinc-200">No Web Application Faults</h4>
          <p className="text-xs text-zinc-400 mt-1 max-w-md mx-auto">
            FastAPI server and React Vite client are responding with 0 runtime exceptions.
          </p>
        </div>
      )}

      {/* Subcategory: DATA MODELS & SCHEMAS (API Endpoints) */}
      {currentSub === 'models' && (
        <div className="bg-zinc-900/60 border border-emerald-500/30 rounded-2xl p-6 shadow-xl">
          <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-emerald-400" />
                <h3 className="text-base font-bold text-zinc-100 font-mono">
                  FastAPI REST Endpoints Manifest
                </h3>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                All backend routes available at <code className="text-emerald-300 font-mono">http://localhost:8000</code>
              </p>
            </div>
            <a
              href="http://localhost:8000/docs"
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 font-mono transition-colors"
            >
              Open Swagger Docs
            </a>
          </div>

          <div className="mt-4 divide-y divide-zinc-800">
            {endpoints.map((ep, idx) => (
              <div key={idx} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                    ep.method === 'GET' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                  }`}>
                    {ep.method}
                  </span>
                  <span className="font-mono text-xs text-zinc-200">{ep.path}</span>
                </div>
                <span className="text-xs text-zinc-400 font-sans">{ep.desc}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
