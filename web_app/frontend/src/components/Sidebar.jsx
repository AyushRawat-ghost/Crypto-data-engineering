import React from 'react';
import { 
  Database, 
  Layers, 
  Coins, 
  Cpu, 
  Globe, 
  Activity, 
  AlertTriangle, 
  Table2, 
  ChevronRight, 
  ChevronDown,
  X
} from 'lucide-react';

export const LAYERS = [
  {
    id: 'bronze',
    name: 'Bronze Layer',
    subtitle: 'Raw Lakehouse Ingestion',
    color: '#f59e0b',
    borderClass: 'border-amber-500/40',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-400',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    icon: Database,
    status: 'ACTIVE STREAMING',
    statusDot: 'bg-emerald-400 animate-pulse',
    subcategories: [
      { id: 'telemetry', name: 'Reporting & Telemetry', icon: Activity },
      { id: 'errors', name: 'Error Handling & Logs', icon: AlertTriangle },
      { id: 'models', name: 'Data Models & Schemas', icon: Table2 },
    ]
  },
  {
    id: 'silver',
    name: 'Silver Layer',
    subtitle: 'Enriched & Deduplicated',
    color: '#94a3b8',
    borderClass: 'border-slate-400/40',
    bgClass: 'bg-slate-500/10',
    textClass: 'text-slate-300',
    badgeClass: 'bg-slate-500/20 text-slate-200 border-slate-400/30',
    icon: Layers,
    status: 'READY TO BUILD',
    statusDot: 'bg-amber-400',
    subcategories: [
      { id: 'telemetry', name: 'Reporting & Telemetry', icon: Activity },
      { id: 'errors', name: 'Error Handling & Logs', icon: AlertTriangle },
      { id: 'models', name: 'Data Models & Schemas', icon: Table2 },
    ]
  },
  {
    id: 'gold',
    name: 'Gold Layer',
    subtitle: 'Aggregates & OHLCV Candles',
    color: '#facc15',
    borderClass: 'border-yellow-400/40',
    bgClass: 'bg-yellow-500/10',
    textClass: 'text-yellow-400',
    badgeClass: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
    icon: Coins,
    status: 'PLANNED',
    statusDot: 'bg-zinc-500',
    subcategories: [
      { id: 'telemetry', name: 'Reporting & Telemetry', icon: Activity },
      { id: 'errors', name: 'Error Handling & Logs', icon: AlertTriangle },
      { id: 'models', name: 'Data Models & Schemas', icon: Table2 },
    ]
  },
  {
    id: 'ai',
    name: 'AI Engine',
    subtitle: 'LSTM & XGBoost Models',
    color: '#a855f7',
    borderClass: 'border-purple-500/40',
    bgClass: 'bg-purple-500/10',
    textClass: 'text-purple-400',
    badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
    icon: Cpu,
    status: 'CONTAINER READY',
    statusDot: 'bg-emerald-400',
    subcategories: [
      { id: 'telemetry', name: 'Reporting & Telemetry', icon: Activity },
      { id: 'errors', name: 'Error Handling & Logs', icon: AlertTriangle },
      { id: 'models', name: 'Feature Models & Specs', icon: Table2 },
    ]
  },
  {
    id: 'webapp',
    name: 'Web App',
    subtitle: 'FastAPI & React Platform',
    color: '#10b981',
    borderClass: 'border-emerald-500/40',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-400',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    icon: Globe,
    status: 'HEALTHY',
    statusDot: 'bg-emerald-400',
    subcategories: [
      { id: 'telemetry', name: 'System Telemetry', icon: Activity },
      { id: 'errors', name: 'Error Handling & Logs', icon: AlertTriangle },
      { id: 'models', name: 'API Specifications', icon: Table2 },
    ]
  }
];

export default function Sidebar({ 
  currentLayer, 
  currentSub, 
  onSelect, 
  isOpen, 
  onClose,
  stats 
}) {
  const [expandedLayers, setExpandedLayers] = React.useState({
    bronze: true,
    silver: true,
    gold: false,
    ai: false,
    webapp: false
  });

  const toggleExpand = (layerId, e) => {
    e.stopPropagation();
    setExpandedLayers(prev => ({ ...prev, [layerId]: !prev[layerId] }));
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div 
          onClick={onClose}
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 lg:hidden"
        />
      )}

      {/* Sidebar Container */}
      <aside className={`
        fixed top-0 bottom-0 left-0 z-50 w-72 bg-zinc-950/95 border-r border-zinc-800/80
        flex flex-col backdrop-blur-xl transition-transform duration-300 ease-in-out
        ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-5 border-b border-zinc-800/80 bg-zinc-900/40">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 flex items-center justify-center shadow-lg shadow-amber-500/20 text-zinc-950 font-bold">
              ⚡
            </div>
            <div>
              <div className="font-bold text-sm text-zinc-100 tracking-wide flex items-center gap-1.5">
                Crypto Lakehouse
              </div>
              <div className="text-[10px] text-zinc-400 tracking-wider uppercase font-mono">
                Observability Hub
              </div>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="lg:hidden p-1.5 text-zinc-400 hover:text-zinc-100 rounded-lg hover:bg-zinc-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Layers List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          <div className="px-3 py-1 text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
            Lakehouse Architecture
          </div>

          {LAYERS.map(layer => {
            const Icon = layer.icon;
            const isSelected = currentLayer === layer.id;
            const isExpanded = expandedLayers[layer.id];

            return (
              <div 
                key={layer.id} 
                className={`rounded-xl border transition-all duration-200 overflow-hidden ${
                  isSelected ? `${layer.borderClass} ${layer.bgClass}` : 'border-zinc-800/60 bg-zinc-900/30 hover:border-zinc-700'
                }`}
              >
                {/* Category Header */}
                <div 
                  onClick={() => {
                    onSelect(layer.id, 'telemetry');
                    setExpandedLayers(prev => ({ ...prev, [layer.id]: true }));
                  }}
                  className="p-3 flex items-center justify-between cursor-pointer select-none group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div 
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border"
                      style={{ 
                        backgroundColor: `${layer.color}18`, 
                        borderColor: `${layer.color}40`,
                        color: layer.color 
                      }}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="truncate">
                      <div className="text-xs font-semibold text-zinc-200 group-hover:text-white flex items-center gap-2">
                        {layer.name}
                        <span className={`w-1.5 h-1.5 rounded-full ${layer.statusDot}`} />
                      </div>
                      <div className="text-[10px] text-zinc-400 truncate">
                        {layer.subtitle}
                      </div>
                    </div>
                  </div>

                  <button 
                    onClick={(e) => toggleExpand(layer.id, e)}
                    className="p-1 text-zinc-400 hover:text-zinc-200 rounded"
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Subcategories (Accordions) */}
                {isExpanded && (
                  <div className="px-2 pb-2 pt-0.5 space-y-0.5 border-t border-zinc-800/40">
                    {layer.subcategories.map(sub => {
                      const SubIcon = sub.icon;
                      const isSubActive = isSelected && currentSub === sub.id;

                      return (
                        <button
                          key={sub.id}
                          onClick={() => onSelect(layer.id, sub.id)}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors text-left ${
                            isSubActive 
                              ? 'bg-zinc-800/90 text-white font-semibold shadow-inner' 
                              : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40'
                          }`}
                        >
                          <SubIcon 
                            className="w-3.5 h-3.5 shrink-0" 
                            style={{ color: isSubActive ? layer.color : undefined }}
                          />
                          <span className="truncate flex-1">{sub.name}</span>
                          {sub.id === 'errors' && layer.id === 'bronze' && stats?.unresolvedErrors > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-rose-500/20 text-rose-400 border border-rose-500/30 font-mono">
                              {stats.unresolvedErrors}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer System Status */}
        <div className="p-3 border-t border-zinc-800/80 bg-zinc-900/30">
          <div className="flex items-center justify-between text-[11px] text-zinc-400 px-2 py-1">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Lakehouse Stack
            </span>
            <span className="font-mono text-zinc-300">8 / 8 Healthy</span>
          </div>
        </div>
      </aside>
    </>
  );
}
