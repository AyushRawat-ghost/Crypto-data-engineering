import React from 'react';
import { 
  Database, 
  Layers, 
  Coins, 
  Cpu, 
  Globe, 
  Server,
  GitBranch,
  Activity, 
  AlertTriangle, 
  Table2, 
  ChevronRight, 
  ChevronDown,
  ChevronLeft,
  X,
  Code2,
  BookOpen,
  Sliders,
  BarChart3,
  Bot,
  Lock,
  ShieldAlert,
  Terminal,
  LayoutDashboard
} from 'lucide-react';

export const MEDALLION_LAYERS = [
  {
    id: 'bronze',
    name: 'Bronze Layer',
    subtitle: 'Raw Lakehouse Ingestion',
    color: '#f59e0b',
    borderClass: 'border-amber-500/40',
    bgClass: 'bg-amber-500/10',
    icon: Database,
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
    icon: Layers,
    statusDot: 'bg-emerald-400',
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
    icon: Coins,
    statusDot: 'bg-emerald-400',
    subcategories: [
      { id: 'telemetry', name: 'Reporting & Telemetry', icon: Activity },
      { id: 'errors', name: 'Error Handling & Logs', icon: AlertTriangle },
      { id: 'models', name: 'Data Models & Schemas', icon: Table2 },
    ]
  }
];

export const PLATFORM_LAYERS = [
  {
    id: 'ai',
    name: 'AI Engine',
    subtitle: 'LSTM & XGBoost Models',
    color: '#a855f7',
    borderClass: 'border-purple-500/40',
    bgClass: 'bg-purple-500/10',
    icon: Cpu,
    statusDot: 'bg-emerald-400 animate-pulse',
    subcategories: [
      { id: 'telemetry', name: 'Reporting & Telemetry', icon: Activity },
      { id: 'errors', name: 'Error Handling & Logs', icon: AlertTriangle },
      { id: 'models', name: 'Data Models & Schemas', icon: Table2 },
    ]
  },
  {
    id: 'webapp',
    name: 'Web App',
    subtitle: 'FastAPI & React Platform',
    color: '#10b981',
    borderClass: 'border-emerald-500/40',
    bgClass: 'bg-emerald-500/10',
    icon: Globe,
    statusDot: 'bg-emerald-400',
    subcategories: [
      { id: 'telemetry', name: 'Reporting & Telemetry', icon: Activity },
      { id: 'errors', name: 'Error Handling & Logs', icon: AlertTriangle },
      { id: 'models', name: 'Data Models & Schemas', icon: Table2 },
    ]
  },
  {
    id: 'infra',
    name: 'Infrastructure',
    subtitle: 'Containers & Lifecycle',
    color: '#38bdf8',
    borderClass: 'border-sky-500/40',
    bgClass: 'bg-sky-500/10',
    icon: Server,
    statusDot: 'bg-emerald-400',
    subcategories: [
      { id: 'containers', name: 'Container Controls', icon: Server }
    ]
  },
  {
    id: 'orchestration',
    name: 'Orchestration',
    subtitle: 'Pipeline & Step Runners',
    color: '#f97316',
    borderClass: 'border-orange-500/40',
    bgClass: 'bg-orange-500/10',
    icon: GitBranch,
    statusDot: 'bg-emerald-400 animate-pulse',
    subcategories: [
      { id: 'dag', name: 'Pipeline Task Nodes', icon: GitBranch }
    ]
  }
];

export const ADMIN_LAYERS = [...MEDALLION_LAYERS, ...PLATFORM_LAYERS];

export const ADMIN_TOOLS = [
  {
    id: 'admin_mlflow',
    name: 'MLflow Registry',
    subtitle: 'Experiments & Runs',
    color: '#8b5cf6',
    icon: GitBranch
  },
  {
    id: 'admin_sql',
    name: 'SQL & dbt Runner',
    subtitle: 'DuckDB & Postgres Query',
    color: '#f59e0b',
    icon: Code2
  },
  {
    id: 'admin_jupyter',
    name: 'JupyterLab Hub',
    subtitle: 'AI Research Notebooks',
    color: '#a855f7',
    icon: BookOpen
  },
  {
    id: 'admin_ai_studio',
    name: 'AI Testing Studio',
    subtitle: 'Real-Time Stress Tester',
    color: '#ec4899',
    icon: Sliders
  },
  {
    id: 'admin_terminal',
    name: 'Live Telemetry Terminal',
    subtitle: 'Backend & CloudWatch Logs',
    color: '#10b981',
    icon: Terminal
  }
];

export const GENERAL_ITEMS = [
  {
    id: 'bi_visualizer',
    name: 'BI Market Visualizer',
    subtitle: 'Candlestick & Volume Stream',
    color: '#10b981',
    icon: BarChart3
  },
  {
    id: 'market_chat',
    name: 'Market AI Assistant',
    subtitle: 'Intelligent Lakehouse Chatbot',
    color: '#06b6d4',
    icon: Bot
  }
];

export default function Sidebar({ 
  userRole = 'admin',
  currentLayer, 
  currentSub, 
  onSelect, 
  isOpen, 
  onClose,
  isCollapsed,
  onToggleCollapse,
  statsByLayer = {}
}) {
  const [expandedLayers, setExpandedLayers] = React.useState({
    bronze: true,
    silver: false,
    gold: false,
    ai: false,
    webapp: false,
    infra: false,
    orchestration: false
  });

  const [sectionsOpen, setSectionsOpen] = React.useState({
    medallion: true,
    platform: true,
    devStudio: true
  });

  const toggleSection = (sectionKey, e) => {
    e.stopPropagation();
    setSectionsOpen(prev => ({ ...prev, [sectionKey]: !prev[sectionKey] }));
  };

  const toggleExpand = (layerId, e) => {
    e.stopPropagation();
    setExpandedLayers(prev => ({ ...prev, [layerId]: !prev[layerId] }));
  };

  const isAdmin = userRole === 'admin';

  // Helper to render Medallion & Platform layer cards with identical UI
  const renderLayerCard = (layer) => {
    const Icon = layer.icon;
    const isSelected = currentLayer === layer.id;
    const isExpanded = expandedLayers[layer.id];
    const unresolvedCount = statsByLayer[layer.id]?.unresolved_errors || 0;

    if (isCollapsed) {
      return (
        <div key={layer.id} className="relative group flex justify-center py-1">
          <button
            onClick={() => onSelect(layer.id, layer.subcategories[0].id)}
            className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all ${
              isSelected
                ? 'bg-zinc-800 text-white shadow-lg border border-zinc-700'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/80'
            }`}
            style={{ borderColor: isSelected ? layer.color : undefined }}
          >
            <Icon className="w-5 h-5" style={{ color: layer.color }} />
            {unresolvedCount > 0 && (
              <span className="absolute top-1 right-2 w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            )}
          </button>
          <div className="absolute left-16 ml-2 px-2.5 py-1.5 bg-zinc-900 border border-zinc-700 text-xs text-white rounded-lg opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity z-50 whitespace-nowrap shadow-xl">
            <div className="font-bold flex items-center gap-1.5">{layer.name}</div>
            <div className="text-[10px] text-zinc-400">{layer.subtitle}</div>
          </div>
        </div>
      );
    }

    return (
      <div 
        key={layer.id} 
        className={`rounded-xl border transition-all duration-200 overflow-hidden ${
          isSelected ? `${layer.borderClass} ${layer.bgClass}` : 'border-zinc-800/60 bg-zinc-900/30 hover:border-zinc-700'
        }`}
      >
        <div 
          onClick={() => {
            onSelect(layer.id, layer.subcategories[0].id);
            setExpandedLayers(prev => ({ ...prev, [layer.id]: true }));
          }}
          className="p-2.5 flex items-center justify-between cursor-pointer select-none group"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div 
              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border"
              style={{ 
                backgroundColor: `${layer.color}18`, 
                borderColor: `${layer.color}40`,
                color: layer.color 
              }}
            >
              <Icon className="w-3.5 h-3.5" />
            </div>
            <div className="truncate">
              <div className="text-xs font-semibold text-zinc-200 group-hover:text-white flex items-center gap-1.5">
                <span className="truncate">{layer.name}</span>
                <span className={`w-1.5 h-1.5 rounded-full ${layer.statusDot}`} />
              </div>
              <div className="text-[10px] text-zinc-500 truncate">
                {layer.subtitle}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {unresolvedCount > 0 && (
              <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold">
                {unresolvedCount}
              </span>
            )}
            <button 
              onClick={(e) => toggleExpand(layer.id, e)}
              className="p-1 text-zinc-400 hover:text-zinc-200 rounded"
            >
              {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {isExpanded && (
          <div className="px-2 pb-2 pt-0.5 space-y-0.5 border-t border-zinc-800/40">
            {layer.subcategories.map(sub => {
              const SubIcon = sub.icon;
              const isSubActive = isSelected && currentSub === sub.id;

              return (
                <button
                  key={sub.id}
                  onClick={() => onSelect(layer.id, sub.id)}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors text-left ${
                    isSubActive 
                      ? 'bg-zinc-800/90 text-white font-semibold shadow-inner' 
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40'
                  }`}
                >
                  <SubIcon 
                    className="w-3.5 h-3.5 shrink-0" 
                    style={{ color: isSubActive ? layer.color : undefined }}
                  />
                  <span className="truncate flex-1 text-[11px]">{sub.name}</span>
                  {sub.id === 'errors' && unresolvedCount > 0 && (
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  // Helper to render Dev Studio tool buttons
  const renderToolCard = (tool) => {
    const ToolIcon = tool.icon;
    const isSelected = currentLayer === tool.id;

    if (isCollapsed) {
      return (
        <div key={tool.id} className="relative group flex justify-center py-1">
          <button
            onClick={() => onSelect(tool.id, 'default')}
            className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all ${
              isSelected
                ? 'bg-zinc-800 text-white shadow-lg border border-amber-500/60'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/80'
            }`}
          >
            <ToolIcon className="w-5 h-5" style={{ color: tool.color }} />
          </button>
          <div className="absolute left-16 ml-2 px-2.5 py-1.5 bg-zinc-900 border border-zinc-700 text-xs text-white rounded-lg opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity z-50 whitespace-nowrap shadow-xl">
            <div className="font-bold">{tool.name}</div>
            <div className="text-[10px] text-zinc-400">{tool.subtitle}</div>
          </div>
        </div>
      );
    }

    return (
      <button
        key={tool.id}
        onClick={() => onSelect(tool.id, 'default')}
        className={`w-full flex items-center gap-2.5 p-2 rounded-xl border transition-all text-left ${
          isSelected
            ? 'border-amber-500/40 bg-amber-500/10 text-white font-semibold'
            : 'border-zinc-800/60 bg-zinc-900/30 hover:border-zinc-700 text-zinc-300'
        }`}
      >
        <div 
          className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border"
          style={{ 
            backgroundColor: `${tool.color}18`, 
            borderColor: `${tool.color}40`,
            color: tool.color 
          }}
        >
          <ToolIcon className="w-3.5 h-3.5" />
        </div>
        <div className="truncate">
          <div className="text-xs font-semibold">{tool.name}</div>
          <div className="text-[10px] text-zinc-500 truncate">{tool.subtitle}</div>
        </div>
      </button>
    );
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
        fixed top-0 bottom-0 left-0 z-50 bg-zinc-950/95 border-r border-zinc-800/80
        flex flex-col backdrop-blur-xl transition-all duration-300 ease-in-out
        ${isOpen ? 'translate-x-0 w-72' : '-translate-x-full lg:translate-x-0'}
        ${isCollapsed ? 'lg:w-20' : 'lg:w-72'}
      `}>
        {/* Brand Header */}
        <div className={`h-16 flex items-center justify-between border-b border-zinc-800/80 bg-zinc-900/40 ${isCollapsed ? 'px-3 justify-center' : 'px-5'}`}>
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold shrink-0 shadow-lg ${
              isAdmin 
                ? 'bg-gradient-to-br from-amber-500 to-amber-700 text-zinc-950 shadow-amber-500/20' 
                : 'bg-gradient-to-br from-emerald-500 to-teal-700 text-zinc-950 shadow-emerald-500/20'
            }`}>
              {isAdmin ? '⚡' : '📊'}
            </div>
            {!isCollapsed && (
              <div className="overflow-hidden">
                <div className="font-bold text-sm text-zinc-100 tracking-wide flex items-center gap-1.5 whitespace-nowrap">
                  Crypto Lakehouse
                </div>
                <div className={`text-[10px] tracking-wider uppercase font-mono font-bold whitespace-nowrap ${isAdmin ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {isAdmin ? 'ADMIN CONTROL PLANE' : 'GENERAL USER PORTAL'}
                </div>
              </div>
            )}
          </div>
          <button 
            onClick={onClose} 
            className="lg:hidden p-1.5 text-zinc-400 hover:text-zinc-100 rounded-lg hover:bg-zinc-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Layers List */}
        <div className="flex-1 overflow-y-auto p-2.5 space-y-3 custom-scrollbar">
          {/* ADMIN SIDEBAR SECTIONS */}
          {isAdmin ? (
            isCollapsed ? (
              /* Collapsed Admin Sidebar: Minimal icons grouped by dividers */
              <div className="space-y-2">
                <div className="flex justify-center py-1">
                  <button
                    onClick={() => onSelect('overview', 'default')}
                    title="Command Center"
                    className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all ${
                      currentLayer === 'overview'
                        ? 'bg-zinc-800 text-amber-400 shadow-lg border border-amber-500/60'
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/80'
                    }`}
                  >
                    <LayoutDashboard className="w-5 h-5" />
                  </button>
                </div>
                <div className="border-t border-zinc-800/80 my-2" />
                <div className="space-y-1">
                  {MEDALLION_LAYERS.map(renderLayerCard)}
                </div>
                <div className="border-t border-zinc-800/80 my-2" />
                <div className="space-y-1">
                  {PLATFORM_LAYERS.map(renderLayerCard)}
                </div>
                <div className="border-t border-zinc-800/80 my-2" />
                <div className="space-y-1">
                  {ADMIN_TOOLS.map(renderToolCard)}
                </div>
              </div>
            ) : (
              /* Expanded Admin Sidebar: Command Center, Medallion Architecture, Platform, and Dev Studio */
              <div className="space-y-3">
                {/* 0. Command Center Overview */}
                <button
                  onClick={() => onSelect('overview', 'default')}
                  className={`w-full flex items-center gap-2.5 p-2.5 rounded-xl border transition-all text-left ${
                    currentLayer === 'overview'
                      ? 'border-amber-500/50 bg-amber-500/10 text-white shadow-sm'
                      : 'border-zinc-800/80 bg-zinc-900/40 hover:border-zinc-700 text-zinc-300'
                  }`}
                >
                  <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0">
                    <LayoutDashboard className="w-4 h-4" />
                  </div>
                  <div className="truncate">
                    <div className="text-xs font-bold">Command Center</div>
                    <div className="text-[10px] text-zinc-400 truncate">Unified Lakehouse Overview</div>
                  </div>
                </button>

                {/* 1. Medallion Architecture */}
                <div className="space-y-1.5">
                  <div 
                    onClick={(e) => toggleSection('medallion', e)}
                    className="flex items-center justify-between px-3 py-1 cursor-pointer select-none group"
                  >
                    <span className="text-[10px] font-bold text-amber-500/90 uppercase tracking-wider flex items-center gap-1.5 group-hover:text-amber-400">
                      <span>👑</span>
                      <span>Medallion Architecture</span>
                    </span>
                    <div className="flex items-center gap-1 text-zinc-500 group-hover:text-zinc-300">
                      <span className="text-[9px] font-mono lowercase">3 layers</span>
                      {sectionsOpen.medallion ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                    </div>
                  </div>

                  {sectionsOpen.medallion && (
                    <div className="space-y-1.5">
                      {MEDALLION_LAYERS.map(renderLayerCard)}
                    </div>
                  )}
                </div>

                {/* 2. Platform & Operations */}
                <div className="space-y-1.5 pt-2 border-t border-zinc-800/60">
                  <div 
                    onClick={(e) => toggleSection('platform', e)}
                    className="flex items-center justify-between px-3 py-1 cursor-pointer select-none group"
                  >
                    <span className="text-[10px] font-bold text-sky-400/90 uppercase tracking-wider flex items-center gap-1.5 group-hover:text-sky-300">
                      <span>⚙️</span>
                      <span>Platform & Operations</span>
                    </span>
                    <div className="flex items-center gap-1 text-zinc-500 group-hover:text-zinc-300">
                      <span className="text-[9px] font-mono lowercase">4 services</span>
                      {sectionsOpen.platform ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                    </div>
                  </div>

                  {sectionsOpen.platform && (
                    <div className="space-y-1.5">
                      {PLATFORM_LAYERS.map(renderLayerCard)}
                    </div>
                  )}
                </div>

                {/* 3. Admin Developer Studio */}
                <div className="space-y-1.5 pt-2 border-t border-zinc-800/60">
                  <div 
                    onClick={(e) => toggleSection('devStudio', e)}
                    className="flex items-center justify-between px-3 py-1 cursor-pointer select-none group"
                  >
                    <span className="text-[10px] font-bold text-purple-400/90 uppercase tracking-wider flex items-center gap-1.5 group-hover:text-purple-300">
                      <span>🔬</span>
                      <span>Admin Dev Studio</span>
                    </span>
                    <div className="flex items-center gap-1 text-zinc-500 group-hover:text-zinc-300">
                      <span className="text-[9px] font-mono lowercase">{ADMIN_TOOLS.length} tools</span>
                      {sectionsOpen.devStudio ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                    </div>
                  </div>

                  {sectionsOpen.devStudio && (
                    <div className="space-y-1.5">
                      {ADMIN_TOOLS.map(renderToolCard)}
                    </div>
                  )}
                </div>
              </div>
            )
          ) : (
            /* GENERAL USER SIDEBAR */
            <div className="space-y-3">
              {!isCollapsed && (
                <div className="px-3 py-1 text-[10px] font-semibold text-emerald-400 uppercase tracking-wider">
                  Market Analytics Workspace
                </div>
              )}

              {GENERAL_ITEMS.map(item => {
                const ItemIcon = item.icon;
                const isSelected = currentLayer === item.id;

                if (isCollapsed) {
                  return (
                    <div key={item.id} className="relative group flex justify-center py-1">
                      <button
                        onClick={() => onSelect(item.id, 'default')}
                        className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all ${
                          isSelected
                            ? 'bg-zinc-800 text-white shadow-lg border border-emerald-500'
                            : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/80'
                        }`}
                      >
                        <ItemIcon className="w-5 h-5 text-emerald-400" />
                      </button>
                      <div className="absolute left-16 ml-2 px-2.5 py-1.5 bg-zinc-900 border border-zinc-700 text-xs text-white rounded-lg opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity z-50 whitespace-nowrap shadow-xl">
                        <div className="font-bold">{item.name}</div>
                        <div className="text-[10px] text-zinc-400">{item.subtitle}</div>
                      </div>
                    </div>
                  );
                }

                return (
                  <button
                    key={item.id}
                    onClick={() => onSelect(item.id, 'default')}
                    className={`w-full flex items-center gap-2.5 p-3 rounded-xl border transition-all text-left ${
                      isSelected
                        ? 'border-emerald-500/50 bg-emerald-500/10 text-white font-semibold shadow'
                        : 'border-zinc-800/80 bg-zinc-900/40 hover:border-zinc-700 text-zinc-300'
                    }`}
                  >
                    <div 
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border"
                      style={{ 
                        backgroundColor: `${item.color}20`, 
                        borderColor: `${item.color}50`,
                        color: item.color 
                      }}
                    >
                      <ItemIcon className="w-4 h-4" />
                    </div>
                    <div className="truncate">
                      <div className="text-xs font-bold text-zinc-100">{item.name}</div>
                      <div className="text-[10px] text-zinc-400 truncate">{item.subtitle}</div>
                    </div>
                  </button>
                );
              })}

              {!isCollapsed && (
                <div className="p-3 bg-zinc-900/40 border border-zinc-800/80 rounded-xl text-center text-xs text-zinc-500 space-y-1">
                  <Lock className="w-4 h-4 mx-auto text-zinc-500" />
                  <div className="font-semibold text-zinc-400">Admin Controls Locked</div>
                  <div className="text-[10px] text-zinc-500">
                    Switch to Admin View via top-right pill to access Medallion lakehouse and container controls.
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer: Desktop Collapse Toggle */}
        <div className="p-2 border-t border-zinc-800/80 bg-zinc-950/90 flex items-center justify-between">
          {!isCollapsed ? (
            <>
              <div className="flex items-center gap-2 text-[11px] text-zinc-400 font-mono px-2">
                <span className={`w-2 h-2 rounded-full animate-pulse ${isAdmin ? 'bg-amber-400' : 'bg-emerald-400'}`} />
                <span>{isAdmin ? 'Admin Mode' : 'General User'}</span>
              </div>
              <button
                onClick={onToggleCollapse}
                className="hidden lg:flex p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800"
                title="Collapse Sidebar"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </>
          ) : (
            <button
              onClick={onToggleCollapse}
              className="w-full flex justify-center p-2 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800"
              title="Expand Sidebar"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
