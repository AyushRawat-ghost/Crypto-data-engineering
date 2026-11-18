import React from 'react';
import { Menu, RefreshCw, Radio, HardDrive, Clock } from 'lucide-react';
import { LAYERS } from './Sidebar';

export default function Header({ 
  currentLayer, 
  currentSub, 
  onToggleSidebar, 
  onRefresh, 
  isRefreshing,
  countdown 
}) {
  const layer = LAYERS.find(l => l.id === currentLayer) || LAYERS[0];
  const subcategory = layer.subcategories.find(s => s.id === currentSub) || layer.subcategories[0];

  return (
    <header className="h-16 border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-30 px-4 lg:px-8 flex items-center justify-between">
      {/* Left: Mobile hamburger & breadcrumbs */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSidebar}
          className="p-2 text-zinc-400 hover:text-zinc-100 rounded-lg hover:bg-zinc-850 border border-zinc-800 lg:hidden"
          title="Toggle Navigation Menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2">
          <div 
            className="w-2.5 h-2.5 rounded-full"
            style={{ backgroundColor: layer.color }}
          />
          <div className="flex items-center gap-1.5 text-sm font-semibold text-zinc-100">
            <span>{layer.name}</span>
            <span className="text-zinc-600">/</span>
            <span className="text-zinc-400 font-normal">{subcategory.name}</span>
          </div>
        </div>
      </div>

      {/* Right: Telemetry pill & refresh */}
      <div className="flex items-center gap-3">
        {/* Live Streaming Indicator */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-950/40 border border-emerald-500/30 text-emerald-400 text-xs">
          <Radio className="w-3.5 h-3.5 animate-pulse text-emerald-400" />
          <span className="font-mono text-[11px] font-semibold">STREAMING ACTIVE</span>
          <span className="text-[10px] text-emerald-500/70 font-mono">BTC · ETH · SOL</span>
        </div>

        {/* Refresh button with countdown */}
        <button
          onClick={onRefresh}
          disabled={isRefreshing}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 text-xs transition-colors"
          title="Auto-refreshes every 5s"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-amber-400' : 'text-zinc-400'}`} />
          <span className="hidden md:inline font-mono text-[11px] text-zinc-400">
            {countdown}s
          </span>
        </button>
      </div>
    </header>
  );
}
