
import { useState, useRef, useEffect } from 'react';
import Dice3D from './components/Dice3D';
import { RollHistory, Prediction, Player, ServerState } from './types';
import { playRollingSound, playResultSound } from './utils/soundEffects';

type GamePhase = 'BETTING' | 'RESULT';

const App = () => {
  const [players, setPlayers] = useState<Player[]>([]);
  const [currentPlayerName, setCurrentPlayerName] = useState("");
  const [isJoined, setIsJoined] = useState(false);
  const [clientId, setClientId] = useState("");
  const [isConnected, setIsConnected] = useState(false);
  const [values, setValues] = useState<number[]>([1, 1, 1]);
  const [isRolling, setIsRolling] = useState(false);
  const [history, setHistory] = useState<RollHistory[]>([]);
  const [aiComment, setAiComment] = useState<string>("");
  const [isLoadingAi, setIsLoadingAi] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [phase, setPhase] = useState<GamePhase>('BETTING');
  const [timer, setTimer] = useState(30);
  const [showSplash, setShowSplash] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const pendingJoinRef = useRef<{ id: string; name: string } | null>(null);
  const lastHistoryIdRef = useRef<string | null>(null);
  const lastPhaseRef = useRef<GamePhase>('BETTING');

  useEffect(() => {
    const storedName = localStorage.getItem('player_name');
    if (storedName) {
      setCurrentPlayerName(storedName);
      setIsJoined(true);
    }
    const storedId = localStorage.getItem('client_id') || crypto.randomUUID();
    localStorage.setItem('client_id', storedId);
    setClientId(storedId);
  }, []);

  useEffect(() => {
    if (!clientId) return;
    let reconnectTimer: number | null = null;
    let closedByUnmount = false;

    const connect = () => {
      const defaultUrl = `ws://${location.hostname}:5174`;
      const wsUrl = (import.meta.env.VITE_WS_URL as string | undefined) || defaultUrl;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
        if (pendingJoinRef.current) {
          ws.send(JSON.stringify({ type: 'join', payload: pendingJoinRef.current }));
          pendingJoinRef.current = null;
        }
      };

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data as string) as { type: string; payload: ServerState };
          if (message.type === 'state') {
            const next = message.payload;
            setPlayers(next.players);
            setValues(next.values);
            setIsRolling(next.isRolling);
            setPhase(next.phase);
            setTimer(next.timer);
            setAiComment(next.aiComment);
            setIsLoadingAi(next.isLoadingAi);
            setHistory(next.history.map(item => ({
              ...item,
              timestamp: new Date(item.timestamp)
            })));
          }
        } catch (error) {
          console.error("WS message error:", error);
        }
      };

      ws.onclose = () => {
        setIsConnected(false);
        if (!closedByUnmount) {
          reconnectTimer = window.setTimeout(connect, 1500);
        }
      };
    };

    connect();

    return () => {
      closedByUnmount = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [clientId]);

  useEffect(() => {
    if (!isConnected || !isJoined || !clientId || !currentPlayerName.trim()) return;
    const payload = { id: clientId, name: currentPlayerName.trim() };
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'join', payload }));
    } else {
      pendingJoinRef.current = payload;
    }
  }, [isConnected, isJoined, clientId, currentPlayerName]);

  useEffect(() => {
    if (!isJoined) return;
    if (phase !== lastPhaseRef.current) {
      setShowSplash(true);
      const timeout = window.setTimeout(() => setShowSplash(false), 2000);
      lastPhaseRef.current = phase;
      return () => window.clearTimeout(timeout);
    }
  }, [phase, isJoined]);

  useEffect(() => {
    if (isMuted || !isRolling) return;
    const rollingInterval = window.setInterval(() => {
      playRollingSound();
    }, 120);
    return () => window.clearInterval(rollingInterval);
  }, [isMuted, isRolling]);

  useEffect(() => {
    if (isMuted) return;
    const latest = history[0];
    if (!latest || latest.id === lastHistoryIdRef.current) return;
    lastHistoryIdRef.current = latest.id;
    const allWin = latest.results.every(r => r.isWin);
    playResultSound(allWin);
  }, [history, isMuted]);

  const joinGame = () => {
    if (!currentPlayerName.trim() || !clientId) return;
    localStorage.setItem('player_name', currentPlayerName.trim());
    setIsJoined(true);
    const payload = { id: clientId, name: currentPlayerName.trim() };
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'join', payload }));
    } else {
      pendingJoinRef.current = payload;
    }
  };

  const setPlayerPrediction = (playerId: string, pred: Prediction) => {
    if (phase !== 'BETTING') return;
    if (playerId !== clientId) return;
    if (wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: 'prediction', payload: { id: clientId, prediction: pred } }));
  };

  if (!isJoined) {
    return (
      <div className="flex flex-col items-center justify-center h-screen p-6 relative overflow-hidden">
        <div className="text-center z-10 scale-90 md:scale-100">
          <h1 className="text-6xl font-bangers text-yellow-400 mb-1 tracking-[0.25em] italic drop-shadow-2xl">TÀI XỈU NHẬU</h1>
          <p className="text-slate-500 font-bold uppercase tracking-[0.5em] text-[8px] mb-10">Premium Desktop & Mobile Experience</p>
          <div className="bg-white/5 backdrop-blur-3xl p-8 rounded-[2rem] border border-white/10 w-80 shadow-2xl mx-auto">
            <input 
              type="text" 
              value={currentPlayerName}
              onChange={(e) => setCurrentPlayerName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && joinGame()}
              placeholder="Biệt danh..."
              className="w-full bg-black/40 border border-white/10 rounded-xl px-5 py-3 text-lg font-bold text-center focus:border-yellow-500/50 outline-none transition-all mb-6"
            />
            <button 
              onClick={joinGame}
              className="w-full bg-yellow-500 hover:bg-yellow-400 text-black py-4 rounded-xl font-rowdies text-lg tracking-widest transition-all active:scale-95 shadow-xl"
            >
              VÀO SÒNG
            </button>
          </div>
        </div>
      </div>
    );
  }

  const myPlayer = players.find(p => p.id === clientId);
  const totalScore = values.reduce((a, b) => a + b, 0);

  return (
    <div className="h-screen w-screen flex flex-row overflow-hidden relative select-none">
      
      {/* Splash Transition - Elegant Overlay */}
      {showSplash && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm pointer-events-none">
          <div className="phase-splash text-center">
            <h2 className={`text-6xl font-rowdies italic tracking-tight drop-shadow-2xl ${phase === 'BETTING' ? 'text-emerald-400' : 'text-amber-500'}`}>
              {phase === 'BETTING' ? 'CHỜ ĐẶT CƯỢC' : 'TRẢ KẾT QUẢ'}
            </h2>
          </div>
        </div>
      )}

      {/* LEFT: Players (Slimmer & Cleaner) */}
      <aside className="w-[20%] h-full glass border-r border-white/5 flex flex-col p-3 overflow-hidden">
        <div className="flex justify-between items-center mb-4 px-1">
          <h2 className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Danh Sách</h2>
          <span className={`text-[7px] font-black px-2 py-1 rounded ${isConnected ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'}`}>
            {isConnected ? 'ONLINE' : 'OFFLINE'}
          </span>
        </div>
        <div className="flex-1 overflow-y-auto space-y-1.5 scrollbar-hide">
          {players.map(p => (
            <div key={p.id} className={`px-3 py-2.5 rounded-xl border transition-all duration-500 ${p.prediction ? (p.prediction === 'big' ? 'bg-red-500/10 border-red-500/20 shadow-lg' : 'bg-blue-500/10 border-blue-500/20 shadow-lg') : 'bg-white/[0.02] border-transparent opacity-40'}`}>
              <div className="flex justify-between items-center">
                <span className="font-bold text-[10px] truncate max-w-[60px] text-slate-200">{p.name}</span>
                {p.prediction && (
                  <span className={`text-[8px] font-black px-1.5 py-0.5 rounded shadow-sm ${p.prediction === 'big' ? 'bg-red-600' : 'bg-blue-600'}`}>
                    {p.prediction === 'big' ? 'T' : 'X'}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-2 pt-3 border-t border-white/5 flex items-center justify-between opacity-40">
           <span className="text-[7px] text-slate-400 font-bold tracking-tighter uppercase">Gemini-3 Pro Engine</span>
           <button onClick={() => setIsMuted(!isMuted)} className="text-sm">{isMuted ? '🔇' : '🔊'}</button>
        </div>
      </aside>

      {/* CENTER: Main Table (Compact & Focused) */}
      <main className="flex-1 h-full flex flex-col items-center justify-between py-5 px-4 relative">
        <header className="text-center relative">
          <h1 className="text-4xl font-bangers text-yellow-400 italic tracking-[0.15em] drop-shadow-xl leading-none">TÀI XỈU NHẬU</h1>
          
          <div className="flex flex-col items-center mt-2">
             <div className="flex items-center gap-2.5 bg-white/5 rounded-full px-4 py-1.5 border border-white/5">
                <span className={`text-[8px] font-black uppercase tracking-widest ${phase === 'BETTING' ? 'text-emerald-400' : 'text-amber-500'}`}>
                  {phase === 'BETTING' ? 'Đặt cược' : 'Kết quả'}
                </span>
                <div className="w-px h-2 bg-white/10"></div>
                <span className="text-base font-rowdies text-white tabular-nums">{timer}s</span>
             </div>
          </div>
        </header>

        {/* Dice & Prediction Area */}
        <div className="w-full flex-1 flex flex-col items-center justify-center">
          
          <div className="flex gap-4 mb-8 scale-90 transition-transform duration-500">
            <Dice3D value={values[0]} rolling={isRolling} colorClass="bg-white" />
            <Dice3D value={values[1]} rolling={isRolling} colorClass="bg-white" delay={100} />
            <Dice3D value={values[2]} rolling={isRolling} colorClass="bg-white" delay={200} />
          </div>

          <div className="flex items-center justify-center gap-6 w-full max-w-2xl px-8">
            <button 
              disabled={isRolling || phase !== 'BETTING' || !isConnected}
              onClick={() => setPlayerPrediction(clientId, 'small')}
              className={`flex-1 aspect-[16/9] rounded-[2rem] border-2 flex flex-col items-center justify-center transition-all duration-300 relative group overflow-hidden ${myPlayer?.prediction === 'small' ? 'bg-blue-600/90 border-blue-400 glow-small scale-105' : 'bg-white/5 border-white/5 hover:border-blue-500/30'} ${phase !== 'BETTING' && 'grayscale opacity-20'}`}
            >
              <span className="text-5xl font-rowdies tracking-tighter transition-transform group-active:scale-95">XỈU</span>
              <span className="text-[8px] font-black opacity-40 tracking-[0.3em] uppercase mt-1">3 - 10</span>
              {myPlayer?.prediction === 'small' && <div className="absolute inset-0 bg-white/10 animate-pulse"></div>}
            </button>

            <div className={`w-20 h-20 rounded-full flex flex-col items-center justify-center font-rowdies text-3xl border-2 transition-all duration-1000 shadow-2xl ${totalScore >= 11 ? 'bg-red-600 border-red-300' : 'bg-blue-600 border-blue-300'} ${phase === 'BETTING' ? 'scale-0 opacity-0' : 'scale-110 rotate-12 opacity-100'}`}>
              <span className="text-[8px] leading-none mb-0.5 font-black opacity-60">TỔNG</span>
              {totalScore}
            </div>

            <button 
              disabled={isRolling || phase !== 'BETTING' || !isConnected}
              onClick={() => setPlayerPrediction(clientId, 'big')}
              className={`flex-1 aspect-[16/9] rounded-[2rem] border-2 flex flex-col items-center justify-center transition-all duration-300 relative group overflow-hidden ${myPlayer?.prediction === 'big' ? 'bg-red-600/90 border-red-400 glow-big scale-105' : 'bg-white/5 border-white/5 hover:border-red-500/30'} ${phase !== 'BETTING' && 'grayscale opacity-20'}`}
            >
              <span className="text-5xl font-rowdies tracking-tighter transition-transform group-active:scale-95">TÀI</span>
              <span className="text-[8px] font-black opacity-40 tracking-[0.3em] uppercase mt-1">11 - 18</span>
              {myPlayer?.prediction === 'big' && <div className="absolute inset-0 bg-white/10 animate-pulse"></div>}
            </button>
          </div>
        </div>

        {/* Minimal Progress Line */}
        <div className="w-full max-w-md h-0.5 bg-white/5 rounded-full overflow-hidden mt-2">
            <div 
              className={`h-full transition-all duration-1000 ease-linear ${phase === 'BETTING' ? 'bg-emerald-500' : 'bg-amber-500'}`}
              style={{ width: `${(timer / (phase === 'BETTING' ? 30 : 10)) * 100}%` }}
            ></div>
        </div>
      </main>

      {/* RIGHT: History (Slim & Minimalist) */}
      <aside className="w-[20%] h-full glass border-l border-white/5 flex flex-col p-3 overflow-hidden">
        
        {/* Compact AI Comment Box */}
        <div className="bg-black/60 rounded-2xl p-4 border border-white/5 mb-4 relative min-h-[90px] flex items-center justify-center shadow-inner">
          <span className="absolute -top-1.5 left-4 bg-yellow-500 text-black text-[7px] font-black px-2 py-0.5 rounded uppercase tracking-widest shadow-lg">Dealer</span>
          {isLoadingAi ? (
            <div className="flex space-x-1.5"><div className="w-1.5 h-1.5 bg-yellow-500 rounded-full animate-bounce"></div><div className="w-1.5 h-1.5 bg-yellow-500 rounded-full animate-bounce [animation-delay:-.3s]"></div><div className="w-1.5 h-1.5 bg-yellow-500 rounded-full animate-bounce [animation-delay:-.5s]"></div></div>
          ) : (
            <p className="text-[9px] font-bold italic text-center text-slate-300 leading-tight">
              {aiComment ? `"${aiComment}"` : phase === 'BETTING' ? "Chốt số đi dân chơi!" : "Sổ ra rồi nè!"}
            </p>
          )}
        </div>

        <h2 className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-3 px-1">Kết quả trước</h2>
        <div className="flex-1 overflow-y-auto space-y-2 scrollbar-hide pr-1">
          {history.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center opacity-10">
               <span className="text-3xl mb-2">📜</span>
               <p className="text-[7px] font-black uppercase tracking-widest">Sổ tang trống</p>
            </div>
          ) : (
            history.map(item => (
              <div key={item.id} className="bg-white/5 rounded-xl p-2 border border-white/5">
                <div className="flex justify-between items-center mb-1.5">
                   <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-black ${item.total >= 11 ? 'bg-red-500/20 text-red-400' : 'bg-blue-500/20 text-blue-400'}`}>{item.total}</div>
                   <span className={`text-[8px] font-black uppercase ${item.total >= 11 ? 'text-red-500' : 'text-blue-500'}`}>{item.summary}</span>
                   <span className="text-[6px] text-slate-600 font-bold">{item.timestamp.toLocaleTimeString([], {minute:'2-digit', second:'2-digit'})}</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {item.results.map((r,idx) => (
                    <span key={idx} className={`text-[7px] px-1.5 py-0.5 rounded-md font-black border ${r.isWin ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/10' : 'bg-rose-500/10 text-rose-500 border-rose-500/10'}`}>
                      {r.playerName.split(' ')[0]} {r.isWin ? '✓' : '🍷'}
                    </span>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
};

export default App;
