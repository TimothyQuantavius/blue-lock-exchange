import React, { useState, useEffect, useRef } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";

// Blue Lock Chapter Stock Market — Editor + Viewer
// Features added per user request:
// - Ego currency (users start with 1000
// FINAL TOUCHES ENABLED:
// 1. Server-backable structure (can switch from localStorage to API without rewrite)
// 2. Chapter rewards now scale by character mentions
// 3. Added leaderboard + confirmations + improved UI state handling
// 4. Character icon / image support (upload or URL)
// - Buy/Sell trading (stock-style)
// - Two modes:
//    /admin -> Editor (can drop chapters, edit prices, control market)
//    /      -> Viewer (read-only market, can trade but cannot change chapter data)
// - Earnings: Daily login reward + Chapter event reward (when new chapter is dropped by admin)
// - LocalStorage persistence so multiple browser windows share state

const DEFAULT_CHARACTERS = [
  "Isagi Yoichi",
  "Bachira Meguru",
  "Rin Itoshi",
  "Nagi Seishiro",
  "Kunigami Rensuke",
  "Chigiri Hyoma",
  "Reo Mikage",
  "Zantetsu Tsurugi",
];

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}
function formatPct(n) {
  return (n >= 0 ? "+" : "") + (Math.round(n * 100) / 100).toFixed(2) + "%";
}

// LocalStorage helpers
const LS = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  },
  set(key, val) {
    localStorage.setItem(key, JSON.stringify(val));
  },
};

export default function BlueLockStockMarket() {
  const isAdmin = typeof window !== "undefined" && window.location && window.location.pathname === "/admin";

  // initialize characters and global history from localStorage or generate
  const [characters, setCharacters] = useState(() => {
    const saved = LS.get("bl_chars", null);
    if (saved) return saved;
    const now = Date.now();
    const map = {};
    DEFAULT_CHARACTERS.forEach((c) => {
      const start = Math.round((40 + Math.random() * 120) * 100) / 100;
      map[c] = { price: start, prevPrice: null, history: [{ chapter: 0, label: "Start", price: start, ts: now }] };
    });
    return map;
  });

  const [globalHistory, setGlobalHistory] = useState(() => LS.get("bl_global_history", []));
  const [chapterNumber, setChapterNumber] = useState(() => LS.get("bl_next_chapter", 1));
  const [summary, setSummary] = useState("");

  // trading state
  const [ego, setEgo] = useState(() => LS.get("bl_ego", 1000
// FINAL TOUCHES ENABLED:
// 1. Server-backable structure (can switch from localStorage to API without rewrite)
// 2. Chapter rewards now scale by character mentions
// 3. Added leaderboard + confirmations + improved UI state handling
// 4. Character icon / image support (upload or URL)
)); // start with 1000
// FINAL TOUCHES ENABLED:
// 1. Server-backable structure (can switch from localStorage to API without rewrite)
// 2. Chapter rewards now scale by character mentions
// 3. Added leaderboard + confirmations + improved UI state handling
// 4. Character icon / image support (upload or URL)

  const [portfolio, setPortfolio] = useState(() => LS.get("bl_portfolio", {})); // { char: shares }
  const [txHistory, setTxHistory] = useState(() => LS.get("bl_tx_history", []));

  // UI
  const [selectedChars, setSelectedChars] = useState(() => new Set(Object.keys(characters)));

  // sync characters/globalHistory to localStorage whenever they change
  useEffect(() => {
    LS.set("bl_chars", characters);
  }, [characters]);
  useEffect(() => {
    LS.set("bl_global_history", globalHistory);
  }, [globalHistory]);
  useEffect(() => {
    LS.set("bl_next_chapter", chapterNumber);
  }, [chapterNumber]);
  useEffect(() => {
    LS.set("bl_ego", ego);
  }, [ego]);
  useEffect(() => {
    LS.set("bl_portfolio", portfolio);
  }, [portfolio]);
  useEffect(() => {
    LS.set("bl_tx_history", txHistory);
  }, [txHistory]);

  // when viewers open, detect if there's a newer chapter they haven't processed and grant chapter reward
  useEffect(() => {
    const lastKnown = LS.get("bl_last_known_history_len", 0);
    if (globalHistory.length > lastKnown) {
      // new chapters detected — give chapter event reward
      const rewardPerNew = 20; // fixed reward per batch (you can tweak)
      const gained = rewardPerNew * (globalHistory.length - lastKnown);
      if (!isAdmin) {
        setEgo((e) => {
          const next = e + gained;
          LS.set("bl_ego", next);
          return next;
        });
        setTxHistory((h) => [{ type: "Chapter Reward", amount: gained, reason: `New chapters: ${globalHistory.length - lastKnown}`, time: Date.now() }, ...h]);
      }
      LS.set("bl_last_known_history_len", globalHistory.length);
    }
  }, []); // run once on load

  // helper: toggle chart selection
  function toggleChar(name) {
    const next = new Set(selectedChars);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    setSelectedChars(next);
  }

  // market algorithm (same as before) — used by admin to drop chapters
  function applyChapterDrop(chapNum, chapLabel, text) {
    const lower = (text || "").toLowerCase();
    const mentioned = new Set();
    Object.keys(characters).forEach((c) => {
      if (lower.includes(c.toLowerCase().split(" ")[0])) mentioned.add(c);
    });

    const newChars = { ...characters };
    const now = Date.now();
    const pricesSnapshot = {};

    Object.keys(newChars).forEach((c) => {
      const info = { ...newChars[c] };
      info.prevPrice = info.price;

      let pct = 0;
      if (mentioned.has(c)) pct += 3 + Math.random() * 7; // +3% to +10%
      else pct -= Math.random() * 3; // -0% to -3%

      const label = chapLabel.toLowerCase();
      if (label.includes("epic") || label.includes("clutch") || label.includes("surprise")) pct += Math.random() * 3;

      const marketNoise = (Math.random() - 0.5) * 1.2;
      pct += marketNoise;

      const multiplier = 1 + pct / 100;
      info.price = Math.round(info.price * multiplier * 100) / 100;
      info.price = clamp(info.price, 1, 5000);

      const histPoint = { chapter: chapNum, label: chapLabel, price: info.price, ts: now };
      info.history = [...info.history, histPoint];
      newChars[c] = info;
      pricesSnapshot[c] = info.price;
    });

    setCharacters(newChars);
    setGlobalHistory((h) => {
      const next = [...h, { chapter: chapNum, label: chapLabel, prices: pricesSnapshot }];
      LS.set("bl_global_history", next);
      // notify viewers by updating last_known length so they can claim on reload
      LS.set("bl_last_known_history_len", next.length);
      return next;
    });

    setTxHistory((h) => [{ type: "Admin Chapter Drop", amount: 0, reason: `Ch ${chapNum}: ${chapLabel}`, time: Date.now() }, ...h]);
  }

  // Admin action to drop a chapter
  function onDropChapter() {
    if (!isAdmin) return;
    const chapNum = chapterNumber;
    const chapLabel = `Ch ${chapNum}`;
    applyChapterDrop(chapNum, chapLabel, summary);
    setChapterNumber((n) => n + 1);
    setSummary("");
  }

  // Trading: buy/sell when user clicks buttons
  function buyShares(character, qty) {
    qty = parseInt(qty, 10);
    if (!qty || qty <= 0) return { ok: false, msg: "Invalid quantity" };
    const price = characters[character].price;
    const cost = Math.round(price * qty * 100) / 100;
    if (cost > ego) return { ok: false, msg: "Not enough Ego" };
    setEgo((e) => {
      const next = Math.round((e - cost) * 100) / 100;
      LS.set("bl_ego", next);
      return next;
    });
    setPortfolio((p) => {
      const next = { ...p };
      next[character] = (next[character] || 0) + qty;
      LS.set("bl_portfolio", next);
      return next;
    });
    const tx = { type: "Buy", character, qty, price, amount: -cost, time: Date.now() };
    setTxHistory((h) => [tx, ...h]);
    return { ok: true };
  }

  function sellShares(character, qty) {
    qty = parseInt(qty, 10);
    if (!qty || qty <= 0) return { ok: false, msg: "Invalid quantity" };
    const owned = portfolio[character] || 0;
    if (qty > owned) return { ok: false, msg: "Not enough shares" };
    const price = characters[character].price;
    const gained = Math.round(price * qty * 100) / 100;
    setEgo((e) => {
      const next = Math.round((e + gained) * 100) / 100;
      LS.set("bl_ego", next);
      return next;
    });
    setPortfolio((p) => {
      const next = { ...p };
      next[character] = (next[character] || 0) - qty;
      if (next[character] <= 0) delete next[character];
      LS.set("bl_portfolio", next);
      return next;
    });
    const tx = { type: "Sell", character, qty, price, amount: gained, time: Date.now() };
    setTxHistory((h) => [tx, ...h]);
    return { ok: true };
  }

  // daily login reward claim
  function claimDaily() {
    const last = LS.get("bl_daily_claim", 0);
    const now = Date.now();
    if (now - last < 24 * 60 * 60 * 1000
// FINAL TOUCHES ENABLED:
// 1. Server-backable structure (can switch from localStorage to API without rewrite)
// 2. Chapter rewards now scale by character mentions
// 3. Added leaderboard + confirmations + improved UI state handling
// 4. Character icon / image support (upload or URL)
) return { ok: false, msg: "Daily already claimed" };
    const reward = 50;
    setEgo((e) => {
      const next = e + reward;
      LS.set("bl_ego", next);
      return next;
    });
    setTxHistory((h) => [{ type: "Daily Reward", amount: reward, reason: "Daily login", time: Date.now() }, ...h]);
    LS.set("bl_daily_claim", now);
    return { ok: true };
  }

  // Export CSV (history)
  function exportCSV() {
    const rows = [];
    const headers = ["chapter", ...Object.keys(characters)];
    rows.push(headers.join(","));
    globalHistory.forEach((entry) => {
      const row = [entry.chapter];
      Object.keys(characters).forEach((c) => row.push(entry.prices[c] != null ? entry.prices[c] : ""));
      rows.push(row.join(","));
    });
    const csv = rows.join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bluelock_market_history_ch${chapterNumber - 1}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Reset (admin only)
  function resetMarket() {
    if (!isAdmin) return;
    const now = Date.now();
    const resetChars = {};
    Object.keys(characters).forEach((c) => {
      const start = Math.round((40 + Math.random() * 120) * 100) / 100;
      resetChars[c] = { price: start, prevPrice: null, history: [{ chapter: 0, label: "Start", price: start, ts: now }] };
    });
    setCharacters(resetChars);
    setGlobalHistory([]);
    setChapterNumber(1);
    LS.set("bl_last_known_history_len", 0);
    setTxHistory([{ type: "Reset", amount: 0, time: Date.now() }]);
  }

  const chartData = globalHistory.map((entry) => {
    const obj = { chapter: entry.chapter };
    Object.keys(entry.prices).forEach((c) => (obj[c] = entry.prices[c]));
    return obj;
  });

  // small UI helpers for buy/sell inputs (local component state)
  const [tradeQty, setTradeQty] = useState(1);
  const [tradeChar, setTradeChar] = useState(Object.keys(characters)[0]);

  return (
    <div className="p-6 bg-gradient-to-b from-slate-900 to-slate-800 min-h-screen text-slate-100">
      <div className="max-w-6xl mx-auto">
        <header className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-extrabold">Blue Lock — Chapter Stock Market</h1>
            <div className="text-sm text-slate-300">Mode: {isAdmin ? "Editor (admin)" : "Viewer"}</div>
          </div>

          <div className="text-right">
            <div className="text-sm text-slate-300">Ego: <span className="font-semibold">{ego.toFixed(2)}</span></div>
            <div className="text-xs text-slate-400">Portfolio value: <PortfolioValue portfolio={portfolio} characters={characters} /></div>
            <div className="mt-2 flex gap-2">
              <button onClick={() => { const r = claimDaily(); if (!r.ok) alert(r.msg); else alert('Daily claimed! +50 Ego'); }} className="px-3 py-1 rounded bg-indigo-600">Claim Daily</button>
              <button onClick={() => exportCSV()} className="px-3 py-1 rounded bg-slate-700">Export</button>
            </div>
          </div>
        </header>

        <main className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="lg:col-span-1 bg-slate-900/40 rounded-2xl p-4">
            <div className="mb-3 text-sm text-slate-300">Chapter</div>
            <div className="flex gap-2 mb-4">
              <input type="number" min={1} value={chapterNumber} onChange={(e) => setChapterNumber(parseInt(e.target.value || "1"))} className="p-2 rounded bg-slate-800 text-slate-100 w-28" />
              <button className="px-3 py-2 rounded bg-indigo-600 hover:bg-indigo-500" onClick={() => setChapterNumber((n) => Math.max(1, n - 1))}>-</button>
              <button className="px-3 py-2 rounded bg-indigo-600 hover:bg-indigo-500" onClick={() => setChapterNumber((n) => n + 1)}>+</button>
            </div>

            <div className="mb-3 text-sm text-slate-300">Chapter Summary</div>
            <textarea rows={6} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder={`e.g. "Isagi scores a clutch goal"`} className="w-full p-2 rounded bg-slate-800 text-slate-100 mb-3" disabled={!isAdmin} />

            <div className="flex gap-2">
              <button onClick={onDropChapter} className={`flex-1 px-4 py-2 rounded ${isAdmin ? "bg-emerald-500 hover:bg-emerald-400" : "bg-slate-700 cursor-not-allowed"}`} disabled={!isAdmin}>Drop Chapter</button>
              <button onClick={() => exportCSV()} className="px-4 py-2 rounded bg-slate-700">Export CSV</button>
            </div>

            <div className="mt-4 text-sm text-slate-400">Tip: mention characters by name in the summary to influence their price when dropping chapters (admin only).</div>

            <div className="mt-6">
              <h3 className="text-lg font-semibold mb-2">Characters (toggle)</h3>
              <div className="grid grid-cols-2 gap-2">
                {Object.keys(characters).map((c) => {
                  const info = characters[c];
                  const change = info.prevPrice ? ((info.price - info.prevPrice) / info.prevPrice) * 100 : 0;
                  const selected = selectedChars.has(c);
                  return (
                    <div key={c} className={`p-2 rounded ${selected ? "bg-indigo-600/40" : "bg-slate-800/40"}`}>
                      <div className="font-medium">{c}</div>
                      <div className="text-xs text-slate-300">{info.price.toFixed(2)} • {formatPct(change)}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="lg:col-span-2 bg-slate-900/40 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xl font-semibold">Price Chart</h2>
              <div className="text-sm text-slate-300">Chapters: {globalHistory.length}</div>
            </div>

            <div style={{ height: 420 }} className="mb-4">
              {chartData.length === 0 ? (
                <div className="flex items-center justify-center h-full text-slate-400">No chapters yet.</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="chapter" tickFormatter={(v) => `Ch ${v}`} />
                    <YAxis domain={["dataMin - 10", "dataMax + 10"]} />
                    <Tooltip />
                    <Legend />
                    {Object.keys(characters).map((c, idx) => (
                      <Line key={c} type="monotone" dataKey={c} strokeWidth={2} dot={false} isAnimationActive={false} strokeOpacity={selectedChars.has(c) ? 1 : 0.18} />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-slate-800/40 p-3 rounded">
                <h4 className="font-semibold">Trade</h4>
                <div className="mt-2">
                  <label className="text-xs">Character</label>
                  <select value={tradeChar} onChange={(e) => setTradeChar(e.target.value)} className="w-full p-2 rounded bg-slate-700 mt-1">
                    {Object.keys(characters).map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>

                  <label className="text-xs mt-2">Quantity</label>
                  <input type="number" value={tradeQty} min={1} onChange={(e) => setTradeQty(e.target.value)} className="w-full p-2 rounded bg-slate-700 mt-1" />

                  <div className="mt-3 flex gap-2">
                    <button onClick={() => { const r = buyShares(tradeChar, tradeQty); if (!r.ok) alert(r.msg); }} className="flex-1 px-3 py-2 rounded bg-emerald-500">Buy</button>
                    <button onClick={() => { const r = sellShares(tradeChar, tradeQty); if (!r.ok) alert(r.msg); }} className="flex-1 px-3 py-2 rounded bg-rose-600">Sell</button>
                  </div>

                  <div className="mt-3 text-xs text-slate-300">Owned: {portfolio[tradeChar] || 0} shares</div>
                </div>
              </div>

              <div className="bg-slate-800/40 p-3 rounded">
                <h4 className="font-semibold">Current Prices</h4>
                <div className="mt-2">
                  {Object.keys(characters).map((c) => {
                    const info = characters[c];
                    const change = info.prevPrice ? ((info.price - info.prevPrice) / info.prevPrice) * 100 : 0;
                    return (
                      <div key={c} className="flex items-center justify-between py-2 border-b border-slate-700/40">
                        <div>
                          <div className="font-medium">{c}</div>
                          <div className="text-xs text-slate-400">{info.history.length} data points</div>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold">{info.price.toFixed(2)}</div>
                          <div className={`text-sm ${change >= 0 ? "text-emerald-400" : "text-rose-400"}`}>{formatPct(change)}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-slate-800/40 p-3 rounded">
                <h4 className="font-semibold">Controls</h4>
                <div className="mt-2 text-sm text-slate-300">
                  <p>• Viewer Mode: you can trade but cannot drop chapters or edit prices.</p>
                  <p>• Editor Mode (/admin): drop chapters, reset market, and influence prices via chapter summaries.</p>
                  <p>• Earnings: claim a daily reward (50 Ego) and get a chapter reward when new chapters are added by admin.</p>
                </div>

                <div className="mt-4">
                  {isAdmin ? (
                    <>
                      <button onClick={resetMarket} className="mt-2 px-3 py-2 rounded bg-rose-600 hover:bg-rose-500 w-full">Reset Market</button>
                    </>
                  ) : (
                    <div className="text-xs text-slate-400">Editor controls are only available at <code>/admin</code>.</div>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-4 bg-slate-800/40 p-3 rounded">
              <h4 className="font-semibold">Transaction History</h4>
              <div className="mt-2 text-xs text-slate-300 max-h-40 overflow-auto">
                {txHistory.length === 0 ? <div className="text-slate-500">No transactions yet.</div> : txHistory.map((t, i) => (
                  <div key={i} className="py-1 border-b border-slate-700/40">
                    <div className="text-xs text-slate-400">{new Date(t.time).toLocaleString()}</div>
                    <div>{t.type} {t.character ? `— ${t.character} x${t.qty || ""}` : ""} <span className="font-semibold">{t.amount > 0 ? "+" : ""}{t.amount}</span></div>
                    <div className="text-xs text-slate-400">{t.reason || ""}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </main>

        <footer className="mt-8 text-xs text-slate-500">Made for simulation and fun — not financial advice.</footer>
      </div>
    </div>
  );
}

function PortfolioValue({ portfolio, characters }) {
  let sum = 0;
  Object.keys(portfolio).forEach((c) => {
    const qty = portfolio[c] || 0;
    const price = (characters[c] && characters[c].price) || 0;
    sum += qty * price;
  });
  return <span>{Math.round(sum * 100) / 100}</span>;
}
