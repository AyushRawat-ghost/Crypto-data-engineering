import React, { useState, useRef, useEffect } from 'react';
import { 
  Bot, 
  Send, 
  User, 
  Sparkles, 
  TrendingUp, 
  Activity, 
  RefreshCw,
  Coins
} from 'lucide-react';

const SUGGESTIONS = [
  "What is the 5m volatility forecast for SOL?",
  "Show current VWAP spread and deviations",
  "What is the order flow and taker buy ratio?",
  "Give me a 24h market summary"
];

export default function MarketChatbot() {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: "Hello! I am your **Crypto Lakehouse AI Market Assistant**.\n\nI have direct access to your real-time DuckDB Gold financial marts and PyTorch BiLSTM feature vectors.\n\nHow can I help you analyze the crypto markets today?",
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [input, setInput] = useState("");
  const [symbol, setSymbol] = useState("SOLUSDT");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSend = async (textToSend) => {
    const text = textToSend || input;
    if (!text.trim() || loading) return;

    const userMsg = {
      role: 'user',
      content: text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch('/api/user/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          symbol: symbol
        })
      });

      const json = await res.json();
      if (res.ok && json.reply) {
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: json.reply,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }]);
      } else {
        throw new Error(json.detail || "Failed to receive AI response.");
      }
    } catch (err) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `⚠️ Error fetching response: ${err.message}`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 animate-fade-in flex flex-col h-[calc(100vh-140px)]">
      {/* Header Banner */}
      <div className="p-4 bg-gradient-to-r from-emerald-950/40 via-zinc-900 to-zinc-950 border border-emerald-500/30 rounded-xl shadow-xl flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-zinc-950 shadow-md">
            <Bot className="w-5 h-5 fill-zinc-950" />
          </div>
          <div>
            <div className="font-bold text-sm text-zinc-100 flex items-center gap-2">
              <span>Market AI Financial Assistant</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            </div>
            <div className="text-[10px] text-zinc-400 font-mono">
              Grounded in continuous DuckDB Gold Marts & BiLSTM predictions
            </div>
          </div>
        </div>

        <select
          value={symbol}
          onChange={(e) => setSymbol(e.target.value)}
          className="bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs rounded-lg px-3 py-1 font-mono font-bold"
        >
          <option value="SOLUSDT">SOL / USDT</option>
          <option value="BTCUSDT">BTC / USDT</option>
          <option value="ETHUSDT">ETH / USDT</option>
        </select>
      </div>

      {/* Chat Messages Scrollable Box */}
      <div className="flex-1 overflow-y-auto bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 space-y-3.5 custom-scrollbar shadow-inner">
        {messages.map((m, idx) => {
          const isUser = m.role === 'user';
          return (
            <div
              key={idx}
              className={`flex items-start gap-2.5 ${isUser ? 'flex-row-reverse' : ''}`}
            >
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${
                isUser 
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' 
                  : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
              }`}>
                {isUser ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
              </div>

              <div className={`max-w-[80%] rounded-2xl p-3.5 text-xs font-sans leading-relaxed shadow-lg ${
                isUser
                  ? 'bg-amber-600 text-white rounded-tr-none'
                  : 'bg-zinc-950/90 border border-zinc-800 text-zinc-200 rounded-tl-none font-mono whitespace-pre-wrap'
              }`}>
                {m.content}
                <div className={`text-[9px] mt-1.5 font-mono ${isUser ? 'text-amber-200 text-right' : 'text-zinc-500'}`}>
                  {m.time}
                </div>
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-400 p-2">
            <Bot className="w-4 h-4 text-emerald-400 animate-bounce" />
            <span>AI analyzing market marts and feature store...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Quick Question Pills */}
      <div className="flex flex-wrap gap-1.5 shrink-0">
        {SUGGESTIONS.map((s, idx) => (
          <button
            key={idx}
            onClick={() => handleSend(s)}
            className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 rounded-lg text-[11px] font-mono text-zinc-300 hover:text-white transition-colors flex items-center gap-1.5"
          >
            <Sparkles className="w-3 h-3 text-emerald-400" />
            <span>{s}</span>
          </button>
        ))}
      </div>

      {/* Message Input Box */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`Ask anything about ${symbol} market structure, volatility, or trades...`}
          className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500/60 font-mono shadow-inner"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-emerald-600/20 disabled:opacity-50 disabled:pointer-events-none inline-flex items-center gap-1.5"
        >
          <span>Send</span>
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
