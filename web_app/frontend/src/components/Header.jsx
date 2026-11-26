import React from 'react';
import { Menu, RefreshCw, Radio, Shield, User, Lock, ArrowRightLeft } from 'lucide-react';
import { ADMIN_LAYERS, ADMIN_TOOLS, GENERAL_ITEMS } from './Sidebar';

export default function Header({ 
  userRole = 'admin',
  onToggleRole,
  currentLayer, 
  currentSub, 
  onToggleSidebar, 
  onRefresh, 
  isRefreshing,
  countdown 
}) {
  const isAdmin = userRole === 'admin';

  // Find active label
  let activeName = "Overview";
  let activeSubName = "";
  let activeColor = "#f59e0b";

  if (isAdmin) {
    const layer = ADMIN_LAYERS.find(l => l.id === currentLayer);
    const tool = ADMIN_TOOLS.find(t => t.id === currentLayer);
    if (layer) {
      activeName = layer.name;
      activeColor = layer.color;
      const sub = layer.subcategories?.find(s => s.id === currentSub);
      activeSubName = sub?.name || "";
    } else if (tool) {
      activeName = tool.name;
      activeColor = tool.color;
      activeSubName = "Developer Console";
    }
  } else {
    const item = GENERAL_ITEMS.find(g => g.id === currentLayer);
    if (item) {
      activeName = item.name;
      activeColor = item.color;
      activeSubName = "Live Portal";
    }
  }

  return (
    <header className="h-16 border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-30 px-4 lg:px-6 flex items-center justify-between">
      {/* Left: Hamburger & breadcrumbs */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSidebar}
          className="p-2 text-zinc-400 hover:text-zinc-100 rounded-lg hover:bg-zinc-800 border border-zinc-800 transition-colors"
          title="Toggle Navigation Menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2">
          <div 
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: activeColor }}
          />
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-zinc-100">
            <span>{activeName}</span>
            {activeSubName && (
              <>
                <span className="text-zinc-600">/</span>
                <span className="text-zinc-400 font-normal">{activeSubName}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Right: Role Switcher & Live Controls */}
      <div className="flex items-center gap-3">
        {/* Role Switcher Pill */}
        <button
          onClick={onToggleRole}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-mono font-bold transition-all shadow-md ${
            isAdmin
              ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
              : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
          }`}
          title="Toggle between Admin Control Plane and General User Portal"
        >
          {isAdmin ? (
            <>
              <Shield className="w-3.5 h-3.5 text-amber-400" />
              <span>👑 ADMIN VIEW</span>
              <span className="hidden sm:inline text-[10px] text-amber-400/80 font-normal">
                (Click to switch to User)
              </span>
            </>
          ) : (
            <>
              <User className="w-3.5 h-3.5 text-emerald-400" />
              <span>👤 GENERAL USER</span>
              <span className="hidden sm:inline text-[10px] text-emerald-400/80 font-normal">
                (Click to switch to Admin)
              </span>
            </>
          )}
        </button>

        {/* Live Streaming Indicator */}
        <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950/40 border border-emerald-500/30 text-emerald-400 text-xs">
          <Radio className="w-3.5 h-3.5 animate-pulse text-emerald-400" />
          <span className="font-mono text-[11px] font-semibold">STREAMING ACTIVE</span>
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
