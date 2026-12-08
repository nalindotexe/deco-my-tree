import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import {
  TreePine, Gift, Star, MessageCircle, Share2, Send, X,
  Sparkles, Snowflake, Lock, Unlock, KeyRound, Plus,
  RefreshCw, AlertTriangle, LogOut, User, LogIn, Home, Trash2
} from 'lucide-react';
// Analytics removed to ensure compatibility in this environment

// Configuration
const isLocal = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
const API_URL = (import.meta.env.VITE_API_URL || (isLocal
  ? "http://localhost:8000"
  : "https://deco-my-tree-clone.onrender.com")).replace(/\/$/, '');
const SESSION_KEY = 'deco_session_token';
const sessionConfig = (token) => token ? { headers: { Authorization: `Bearer ${token}` } } : {};
const ornamentColors = { red: "bg-red-500", gold: "bg-yellow-400", blue: "bg-blue-500", purple: "bg-purple-500", green: "bg-green-400", silver: "bg-gray-300" };

// --- Styles & Helpers ---
const SNOW_ANIMATION = `
  @keyframes snowfall {
    0% { transform: translateY(-10vh) translateX(0); opacity: 1; }
    100% { transform: translateY(100vh) translateX(20px); opacity: 0; }
  }
  .snowflake {
    position: absolute;
    color: white;
    opacity: 0.8;
    pointer-events: none;
    animation: snowfall linear infinite;
  }
`;

const Snowfall = () => {
  const flakes = useMemo(() => Array.from({ length: 30 }).map((_, i) => ({
    id: i, left: `${Math.random() * 100}%`, animationDuration: `${Math.random() * 3 + 5}s`, animationDelay: `${Math.random() * 5}s`, size: Math.random() * 10 + 10,
  })), []);
  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
      <style>{SNOW_ANIMATION}</style>
      {flakes.map(f => <div key={f.id} className="snowflake" style={{ left: f.left, animationDuration: f.animationDuration, animationDelay: f.animationDelay, fontSize: `${f.size}px` }}>❄</div>)}
    </div>
  );
};

const Ornament = ({ type, color, onClick }) => {
  const colors = ornamentColors;
  return (
    <div onClick={(e) => { e.stopPropagation(); onClick(); }} className={`w-10 h-10 rounded-full shadow-lg cursor-pointer transform hover:scale-110 transition-all duration-300 border-2 border-white/30 flex items-center justify-center relative ${colors[color] || colors.red}`}>
      <div className="w-1 h-3 bg-yellow-600 absolute -top-3 left-1/2 -translate-x-1/2 rounded-t-sm"></div>
      <div className="w-2 h-2 bg-white/40 rounded-full absolute top-1 right-2"></div>
      <Sparkles className="w-5 h-5 text-white/80" />
    </div>
  );
};

// --- Modals ---

const AuthModal = ({ onClose, onLoginSuccess }) => {
  const [isSignup, setIsSignup] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setLoading(true);
    setError('');
    try {
      const endpoint = isSignup ? '/signup' : '/login';
      const res = await axios.post(`${API_URL}${endpoint}`, { username, password });
      await onLoginSuccess(res.data);
      onClose();
    } catch (e) {
      setError(typeof e.response?.data?.detail === "string" ? e.response.data.detail : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white rounded-3xl w-full max-w-xs p-6 shadow-2xl relative text-center">
        <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"><X size={24} /></button>
        <div className="w-16 h-16 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center mx-auto mb-4">
          <User size={32} />
        </div>
        <h2 className="text-xl font-bold text-gray-800 mb-6">{isSignup ? "Create Account" : "Welcome Back"}</h2>

        <div className="space-y-3 mb-4">
          <input type="text" placeholder="Username" className="w-full px-4 py-3 rounded-xl bg-gray-50 border outline-none focus:ring-2 focus:ring-blue-400" value={username} onChange={e => setUsername(e.target.value)} />
          <input type="password" placeholder="Password" className="w-full px-4 py-3 rounded-xl bg-gray-50 border outline-none focus:ring-2 focus:ring-blue-400" value={password} onChange={e => setPassword(e.target.value)} />
        </div>

        {error && <p className="text-red-500 text-sm mb-4">{error}</p>}

        <button onClick={handleSubmit} disabled={loading || !username || !password} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-lg transition-all">
          {loading ? "Processing..." : (isSignup ? "Sign Up" : "Log In")}
        </button>

        <div className="mt-4 text-sm text-gray-500">
          {isSignup ? "Already have an account?" : "No account yet?"}{" "}
          <button onClick={() => { setIsSignup(!isSignup); setError(''); }} className="text-blue-600 font-bold hover:underline">
            {isSignup ? "Log In" : "Sign Up"}
          </button>
        </div>
      </div>
    </div>
  );
};

const WriteModal = ({ onClose, onSend, senderName, setSenderName, newMessage, setNewMessage, selectedColor, setSelectedColor }) => {
  const [isSending, setIsSending] = useState(false);
  const handleSend = async () => { setIsSending(true); await onSend(); setIsSending(false); };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl relative overflow-hidden">
        <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"><X size={24} /></button>
        <h2 className="text-2xl font-bold text-gray-800 mb-2 font-serif flex items-center gap-2"><MessageCircle className="text-red-500" /> Leave a Message</h2>
        <div className="mb-6 flex justify-between px-2">{['red', 'gold', 'blue', 'green', 'purple', 'silver'].map(c => <button key={c} onClick={() => setSelectedColor(c)} className={`w-10 h-10 rounded-full border-4 ${selectedColor === c ? 'border-gray-800 scale-110' : 'border-transparent hover:scale-105'}`}><div className={`w-full h-full rounded-full ${ornamentColors[c]}`} /></button>)}</div>
        <div className="space-y-4">
          <input type="text" placeholder="Your Name / Santa" className="w-full bg-gray-50 border rounded-xl px-4 py-2" value={senderName} onChange={e => setSenderName(e.target.value)} maxLength={20} />
          <textarea placeholder="Write a message..." className="w-full bg-gray-50 border rounded-xl px-4 py-3 h-32 resize-none" value={newMessage} onChange={e => setNewMessage(e.target.value)} maxLength={300}></textarea>
        </div>
        <button onClick={handleSend} disabled={!newMessage.trim() || isSending} className="w-full mt-6 bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2">{isSending ? <RefreshCw className="animate-spin" /> : <Send size={18} />} Hang on Tree</button>
      </div>
    </div>
  );
};

const ReadModal = ({ onClose, msg, isOwner, archived, unlockAt, onDelete }) => {
  // The API decides what is readable; the browser clock never grants access.
  const canRead = msg.canRead === true && isOwner;
  const unlockLabel = new Date(unlockAt).toLocaleString(undefined, {
    dateStyle: 'medium', timeStyle: 'short'
  });
  let displayTitle = isOwner ? `From: ${msg.sender || 'Anonymous'}` : "🔒 Secret Message";
  let displayContent = canRead ? msg.content : (
    isOwner ? `This message is wrapped until ${unlockLabel}.` : "Only the tree owner can read this message!"
  );
  const icon = canRead ? <Sparkles className="text-white w-8 h-8" /> : (
    isOwner ? <Gift className="text-white w-8 h-8" /> : <Lock className="text-white w-8 h-8" />
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white rounded-3xl w-full max-w-sm p-8 shadow-2xl relative text-center">
        <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"><X size={24} /></button>

        {/* Delete Button for Owner */}
        {isOwner && !archived && (
          <button
            onClick={() => onDelete(msg.id)}
            className="absolute top-4 left-4 text-red-300 hover:text-red-500 transition-colors p-2"
            title="Delete Message"
          >
            <Trash2 size={20} />
          </button>
        )}

        <div className={`w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center ${ornamentColors[msg?.color] || ornamentColors.red} shadow-lg`}>
          {icon}
        </div>

        <h3 className="text-xl font-bold text-gray-800 mb-1 font-serif">{displayTitle}</h3>
        <p className="text-xs text-gray-400 mb-6">{msg?.createdAt ? new Date(msg.createdAt).toLocaleDateString() : 'Just now'}</p>

        <div className={`p-6 rounded-xl border relative ${canRead ? 'bg-yellow-50 border-yellow-100' : 'bg-gray-100 border-dashed border-gray-300'}`}>
          <p className={`${canRead ? 'text-gray-700 font-medium italic' : 'text-gray-500 italic'} relative z-10`}>
            {displayContent}
          </p>
        </div>

        {!canRead && isOwner && (
          <p className="mt-4 text-xs text-red-500 font-bold uppercase tracking-wider">
            Unlocks: {unlockLabel}
          </p>
        )}

        <button onClick={onClose} className="mt-6 text-gray-500 hover:text-gray-800 text-sm font-semibold">Close</button>
      </div>
    </div>
  );
};

// --- Main Views ---

const LandingView = ({ onCreate, onOpenAuth, currentUser, userTrees, onLoadTree, onLogout, season }) => {
  const [nameInput, setNameInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async () => {
    setIsLoading(true);
    await onCreate(nameInput);
    setIsLoading(false);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen text-center p-6 bg-gradient-to-b from-green-900 to-slate-900 text-white relative z-10">
      <div className="absolute top-6 right-6">
        {currentUser ? (
          <button
            onClick={() => {
              if (window.confirm("Do you want to logout?")) {
                onLogout();
              }
            }}
            className="bg-white/10 hover:bg-white/20 backdrop-blur-md px-4 py-2 rounded-full flex items-center gap-2 cursor-pointer transition-all"
            title="Click to Logout"
          >
            <User size={16} className="text-yellow-300" />
            <span className="font-bold">{currentUser.username}</span>
          </button>
        ) : (
          <button onClick={onOpenAuth} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-full font-bold shadow-lg transition-all flex items-center gap-2">
            <LogIn size={16} /> Login / Signup
          </button>
        )}
      </div>

      <div className="mb-8 animate-bounce"><TreePine size={80} className="text-green-400 drop-shadow-lg mx-auto" /></div>
      <h1 className="text-5xl font-bold mb-4 font-serif text-yellow-300 drop-shadow-md">Deco My Tree ka clone {season}</h1>
      <h1 className="text-4xl font-bold mb-4 font-serif text-yellow-300 drop-shadow-md">that nalin made cause he was angry at the original</h1>

      {currentUser ? (
        <>
          {userTrees.length > 0 && (
            <div className="w-full max-w-sm mb-6">
              <p className="text-lg text-green-100 mb-4">Welcome back! Your trees:</p>
              <div className="flex flex-col gap-3">
                {userTrees.map(tree => (
                  <button key={tree.id} onClick={() => onLoadTree(tree.id)} className="w-full bg-white/10 hover:bg-white/20 p-4 rounded-xl text-left flex justify-between items-center transition-all border border-white/10">
                    <span className="font-bold">{tree.name}</span>
                    <span className="text-xs text-green-300">{tree.season}{tree.archived ? " · Archive" : " · Open"} &rarr;</span>
                  </button>
                ))}
              </div>
              <div className="my-6 border-t border-white/10"></div>
              <p className="text-sm text-gray-400 mb-2">Or create a new one:</p>
            </div>
          )}

          <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl w-full max-w-sm border border-white/20 shadow-xl">
            <div className="space-y-4">
              <input type="text" placeholder="Tree Name" maxLength={100} className="w-full px-4 py-3 rounded-xl text-slate-900 outline-none font-medium" value={nameInput} onChange={(e) => setNameInput(e.target.value)} />

            </div>
            <button onClick={handleSubmit} disabled={!nameInput.trim() || isLoading} className="w-full mt-6 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold py-3 rounded-xl shadow-lg flex items-center justify-center gap-2">
              {isLoading ? <RefreshCw className="animate-spin" /> : <TreePine size={20} />} {isLoading ? "Creating..." : "Create Tree"}
            </button>
          </div>
        </>
      ) : (
        <div className="bg-white/10 backdrop-blur-md p-8 rounded-2xl w-full max-w-sm border border-white/20 shadow-xl">
          <p className="text-xl mb-6 text-green-100 font-semibold">Join the Fun!</p>
          <p className="text-sm mb-8 text-green-200/80">You need an account to create your own personal tree. Guests can decorate, but only you can create!</p>
          <button onClick={onOpenAuth} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2">
            <LogIn size={20} /> Login / Signup to Create
          </button>
        </div>
      )}
    </div>
  );
};

// --- App Controller ---

export default function DecoMyTree() {
  const [view, setView] = useState('loading'); // landing, tree, loading
  const [treeData, setTreeData] = useState(null);
  const [messages, setMessages] = useState([]);

  // User State
  const [currentUser, setCurrentUser] = useState(null);
  const [season, setSeason] = useState(2026);
  const [userTrees, setUserTrees] = useState([]);

  // Modals
  const [showAuth, setShowAuth] = useState(false);
  const [showWrite, setShowWrite] = useState(false);
  const [readMsg, setReadMsg] = useState(null);

  // Write Form
  const [newMessage, setNewMessage] = useState('');
  const [senderName, setSenderName] = useState('');
  const [selectedColor, setSelectedColor] = useState('red');

  const token = () => localStorage.getItem(SESSION_KEY);
  const auth = () => sessionConfig(token());
  const clearSession = () => {
    localStorage.removeItem(SESSION_KEY);
    setCurrentUser(null);
    setUserTrees([]);
    setReadMsg(null);
    setMessages([]);
    setTreeData(null);
  };

  const fetchUserTrees = async (sessionToken = token()) => {
    if (!sessionToken) return;
    try {
      const res = await axios.get(`${API_URL}/user-trees`, sessionConfig(sessionToken));
      if (token() === sessionToken) setUserTrees(res.data);
    } catch (e) {
      if (e.response?.status === 401 && token() === sessionToken) {
        clearSession();
        setView('landing');
      } else console.error("Failed to fetch trees", e);
    }
  };

  const loadTree = async (tid, sessionToken = token()) => {
    setReadMsg(null);
    setView('loading');
    try {
      const config = sessionConfig(sessionToken);
      const [tRes, mRes] = await Promise.all([
        axios.get(`${API_URL}/trees/${tid}`, config),
        axios.get(`${API_URL}/messages/${tid}`, config)
      ]);
      if (token() !== sessionToken) return;
      setTreeData(tRes.data);
      setMessages(mRes.data);
      setView('tree');
    } catch (e) {
      if (token() !== sessionToken) return;
      if (e.response?.status === 401 && sessionToken) {
        clearSession();
        return loadTree(tid, null);
      }
      alert(e.response?.status === 404 ? "Tree not found" : "Could not load tree. Please try again.");
      setView('landing');
    }
  };

  useEffect(() => {
    const initialize = async () => {
      // Legacy localStorage account IDs aren't proof of authentication.
      localStorage.removeItem('deco_user_account');
      const treeId = new URLSearchParams(window.location.search).get('treeId');
      try {
        const res = await axios.get(`${API_URL}/season`);
        setSeason(res.data.year);
      } catch { /* backend requests below report connection failures */ }
      const sessionToken = token();
      if (sessionToken) {
        try {
          const res = await axios.get(`${API_URL}/me`, sessionConfig(sessionToken));
          if (token() === sessionToken) setCurrentUser(res.data);
        } catch { if (token() === sessionToken) clearSession(); }
      }
      if (treeId) await loadTree(treeId);
      else {
        await fetchUserTrees();
        setView('landing');
      }
    };
    initialize();
  }, []);

  const handleAuthSuccess = async (user) => {
    localStorage.setItem(SESSION_KEY, user.token);
    setCurrentUser({ id: user.id, username: user.username });
    await fetchUserTrees(user.token);
    if (treeData) await loadTree(treeData.id, user.token);
  };

  const handleLogout = async () => {
    const oldToken = token();
    const treeId = view === 'tree' ? treeData.id : null;
    clearSession();
    setView(treeId ? 'loading' : 'landing');
    try {
      if (oldToken) await axios.post(`${API_URL}/logout`, {}, sessionConfig(oldToken));
    } catch { alert("Signed out on this device, but the server could not revoke the session."); }
    if (treeId) await loadTree(treeId, null);
    else window.history.pushState({}, '', window.location.pathname);
  };

  const createTree = async (name) => {
    if (!currentUser) {
      setShowAuth(true);
      return;
    }
    try {
      const res = await axios.post(`${API_URL}/trees`, { name }, auth());
      await fetchUserTrees();
      const newUrl = `${window.location.pathname}?treeId=${res.data.id}`;
      window.history.pushState({ path: newUrl }, '', newUrl);
      await loadTree(res.data.id);
    } catch (e) { alert("Failed to create tree. Please log in again if your session has expired."); }
  };

  const addMessage = async () => {
    try {
      await axios.post(`${API_URL}/messages`, { treeId: treeData.id, content: newMessage, sender: senderName || "Anonymous", color: selectedColor });
      setShowWrite(false); setNewMessage(''); setSenderName('');
      await loadTree(treeData.id);
    } catch (e) { alert(typeof e.response?.data?.detail === 'string' ? e.response.data.detail : "Failed to send"); }
  };

  const deleteMessage = async (msgId) => {
    if (!window.confirm("Are you sure you want to delete this message permanently?")) return;
    try {
      await axios.delete(`${API_URL}/messages/${msgId}`, auth());
      setMessages(prev => prev.filter(m => m.id !== msgId));
      setReadMsg(null);
    } catch { alert("Failed to delete message. Ensure you are logged in as the owner."); }
  };

  const isOwner = Boolean(currentUser && treeData?.isOwner);

  // Tree View Render
  if (view === 'loading') return <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white"><RefreshCw className="animate-spin mr-2" /> Loading...</div>;

  if (view === 'landing') return (
    <>
      <Snowfall />
      <LandingView
        onCreate={createTree}
        onOpenAuth={() => setShowAuth(true)}
        currentUser={currentUser}
        userTrees={userTrees}
        onLoadTree={(id) => {
          window.history.pushState({}, '', `${window.location.pathname}?treeId=${id}`);
          loadTree(id);
        }}
        season={season}
        onLogout={handleLogout}
      />
      {showAuth && <AuthModal onClose={() => setShowAuth(false)} onLoginSuccess={handleAuthSuccess} />}
    </>
  );

  return (
    <div className="font-sans text-slate-900 overflow-hidden relative min-h-screen bg-gradient-to-b from-slate-900 via-green-900 to-slate-900 flex flex-col items-center">
      <Snowfall />

      {/* Header */}
      <div className="w-full p-4 flex justify-between items-center z-50 backdrop-blur-sm bg-black/20 sticky top-0">
        <div className="text-white font-serif font-bold text-xl drop-shadow-md flex items-center gap-2">
          <TreePine className="text-green-400" /> {treeData.name} <span className="text-xs text-green-200">{treeData.season}</span>
        </div>
        <div className="flex gap-2">
          {isOwner && <span className="bg-yellow-500/20 text-yellow-200 px-3 py-1 rounded-full text-xs border border-yellow-500/30 flex items-center font-bold"><Unlock size={12} className="mr-1" /> Owner</span>}

          {/* Home Button */}
          <button onClick={() => { setView('landing'); setTreeData(null); setMessages([]); setReadMsg(null); fetchUserTrees(); window.history.pushState({}, '', window.location.pathname); }} className="bg-white/10 hover:bg-white/20 px-3 py-1 rounded-full text-white flex items-center gap-1 text-xs transition-all" title="Go to Homepage">
            <Home size={12} /> Home
          </button>

          {!currentUser && (
            <button onClick={() => setShowAuth(true)} className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded-full text-xs">Login</button>
          )}

          <button onClick={() => {
            // Explicitly construct URL with query param
            const url = `${window.location.origin}${window.location.pathname}?treeId=${treeData.id}`;
            const ta = document.createElement("textarea"); ta.value = url; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
            alert("Tree link copied to clipboard!\nSend it to friends to get messages! 🎄");
          }} className="bg-white/10 hover:bg-white/20 px-3 py-1 rounded-full text-white flex items-center gap-1 text-xs">
            <Share2 size={12} /> Share
          </button>

          {currentUser && <button onClick={handleLogout} className="bg-red-500/20 hover:bg-red-500/40 px-3 py-1 rounded-full text-red-200 flex items-center gap-1 text-xs"><LogOut size={12} /> Logout</button>}
        </div>
      </div>

      {/* Tree */}
      <div className="flex-grow flex items-center justify-center w-full max-w-3xl relative mt-4 mb-20">
        <div className="relative w-full max-w-[400px] flex flex-col items-center justify-center">
          {/* Star - On Top */}
          <div className="z-20 -mb-6 animate-pulse drop-shadow-[0_0_15px_rgba(250,204,21,0.6)]">
            <Star size={64} className="text-yellow-300 fill-yellow-300" />
          </div>

          <div className="relative flex flex-col items-center">
            <div className="w-0 h-0 border-l-[50px] border-r-[50px] border-b-[80px] border-l-transparent border-r-transparent border-b-green-700 drop-shadow-lg z-10 -mb-6"></div>
            <div className="w-0 h-0 border-l-[100px] border-r-[100px] border-b-[120px] border-l-transparent border-r-transparent border-b-green-800 drop-shadow-lg z-0 -mb-6"></div>
            <div className="w-0 h-0 border-l-[150px] border-r-[150px] border-b-[180px] border-l-transparent border-r-transparent border-b-green-900 drop-shadow-lg z-[-1]"></div>

            {/* Trunk */}
            <div className="w-16 h-24 bg-amber-900 rounded-b-lg mt-0 shadow-inner z-[-2]"></div>

            {/* Ornament Overlay */}
            <div className="absolute inset-0 flex flex-col items-center pt-8 pb-4 px-8 z-40 pointer-events-none">
              <div className="w-full h-full flex flex-wrap content-center justify-center gap-6 py-4 overflow-visible pointer-events-auto">
                {messages.map((msg, idx) => (
                  <Ornament key={msg.id} type="ball" color={msg.color} onClick={() => setReadMsg(msg)} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {treeData.archived ? <p className="fixed bottom-6 z-50 text-white bg-black/40 rounded-full px-5 py-3 text-sm">Archived {treeData.season} tree · read only</p> : <div className="fixed bottom-6 z-50">
        <button onClick={() => setShowWrite(true)} className="bg-gradient-to-r from-red-600 to-red-500 text-white font-bold py-4 px-8 rounded-full shadow-2xl flex items-center gap-3 transform hover:-translate-y-1 transition-all"><Gift className="animate-bounce" /> Decorate Tree</button>
      </div>}

      {showWrite && <WriteModal onClose={() => setShowWrite(false)} onSend={addMessage} senderName={senderName} setSenderName={setSenderName} newMessage={newMessage} setNewMessage={setNewMessage} selectedColor={selectedColor} setSelectedColor={setSelectedColor} />}
      {readMsg && <ReadModal onClose={() => setReadMsg(null)} msg={readMsg} isOwner={isOwner} archived={treeData.archived} unlockAt={treeData.unlockAt} onDelete={deleteMessage} />}
      {showAuth && <AuthModal onClose={() => setShowAuth(false)} onLoginSuccess={handleAuthSuccess} />}
    </div>
  );
}