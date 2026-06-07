import { useState, useEffect } from "react";

const STORAGE_KEY = "loanTrackerData_v2";
const PIN_KEY = "loanTrackerPIN";
const COLORS = ["#FF6B35","#4ECDC4","#FFE66D","#A8DADC","#FF8FA3","#B5E8E0","#C9B1FF","#FFA07A"];
const defaultData = { persons: [], loans: [] };

// ── localStorage helpers (replaces window.storage) ──────────────────────────
function lsGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function lsSet(key, value) {
  try { localStorage.setItem(key, value); } catch {}
}
function lsRemove(key) {
  try { localStorage.removeItem(key); } catch {}
}

// ── Formatters ───────────────────────────────────────────────────────────────
function formatDate(d) {
  return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
function fmt(n) { return "₹" + Number(n).toLocaleString("en-IN"); }

// ── PIN Screen ───────────────────────────────────────────────────────────────
function PinScreen({ savedPin, onUnlock }) {
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [step, setStep] = useState(savedPin ? "enter" : "set");
  const [error, setError] = useState("");
  const [shake, setShake] = useState(false);

  const doShake = () => { setShake(true); setTimeout(() => setShake(false), 500); };

  const handleDigit = (d) => {
    setError("");
    if (step === "enter") {
      const next = pin + d;
      setPin(next);
      if (next.length === 4) {
        if (next === savedPin) { onUnlock(); }
        else { setError("Wrong PIN"); doShake(); setPin(""); }
      }
    } else if (step === "set") {
      const next = pin + d;
      setPin(next);
      if (next.length === 4) setStep("confirm");
    } else if (step === "confirm") {
      const next = confirmPin + d;
      setConfirmPin(next);
      if (next.length === 4) {
        if (next === pin) { onUnlock(pin); }
        else {
          setError("PINs don't match. Try again.");
          doShake();
          setPin(""); setConfirmPin(""); setStep("set");
        }
      }
    }
  };

  const handleDel = () => {
    setError("");
    if (step === "confirm") setConfirmPin(p => p.slice(0, -1));
    else setPin(p => p.slice(0, -1));
  };

  const current = step === "confirm" ? confirmPin : pin;
  const titles = { set: "Set a 4-digit PIN", confirm: "Confirm your PIN", enter: "Enter PIN to continue" };
  const subs   = { set: "Protects your data", confirm: "Re-enter the same PIN", enter: "Your personal ledger" };

  return (
    <div style={{
      minHeight: "100vh", background: "#0D0D0D", display: "flex",
      flexDirection: "column", alignItems: "center", justifyContent: "center",
      fontFamily: "'DM Sans','Segoe UI',sans-serif", color: "#F0EDE6", padding: 24,
    }}>
      <div style={{ fontSize: 11, letterSpacing: 4, color: "#555", textTransform: "uppercase", marginBottom: 10 }}>Personal Ledger</div>
      <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: -1, marginBottom: 6 }}>Money Tracker</div>
      <div style={{ fontSize: 13, color: "#666", marginBottom: 48 }}>{subs[step]}</div>
      <div style={{ fontSize: 16, fontWeight: 600, color: "#AAA", marginBottom: 24 }}>{titles[step]}</div>

      <div style={{ display: "flex", gap: 16, marginBottom: 12, animation: shake ? "shake 0.4s ease" : "none" }}>
        {[0,1,2,3].map(i => (
          <div key={i} style={{
            width: 16, height: 16, borderRadius: "50%",
            background: i < current.length ? "#FF6B35" : "#2A2A2A",
            border: "2px solid " + (i < current.length ? "#FF6B35" : "#444"),
            transition: "background 0.15s",
          }} />
        ))}
      </div>

      <div style={{ height: 29, display: "flex", alignItems: "center" }}>
        {error && <div style={{ color: "#FF4444", fontSize: 13, fontWeight: 600 }}>{error}</div>}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 72px)", gap: 14, marginTop: 8 }}>
        {[1,2,3,4,5,6,7,8,9,"",0,"⌫"].map((k, i) => (
          <button key={i}
            onClick={() => k === "⌫" ? handleDel() : k !== "" ? handleDigit(String(k)) : null}
            disabled={k === ""}
            style={{
              width: 72, height: 72, borderRadius: "50%",
              background: k === "" ? "transparent" : k === "⌫" ? "#1A1A1A" : "#1E1E1E",
              border: k === "" ? "none" : "1px solid #2A2A2A",
              color: k === "⌫" ? "#888" : "#F0EDE6",
              fontSize: k === "⌫" ? 20 : 24, fontWeight: 600,
              cursor: k === "" ? "default" : "pointer",
            }}>{k}</button>
        ))}
      </div>

      <style>{`@keyframes shake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-8px)}40%,80%{transform:translateX(8px)}}`}</style>
    </div>
  );
}

// ── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [data, setData]               = useState(defaultData);
  const [savedPin, setSavedPin]       = useState(null);
  const [unlocked, setUnlocked]       = useState(false);
  const [pinLoaded, setPinLoaded]     = useState(false);
  const [view, setView]               = useState("home");
  const [selectedPersonId, setSelectedPersonId] = useState(null);
  const [selectedLoanId, setSelectedLoanId]     = useState(null);
  const [form, setForm]               = useState({});
  const [toast, setToast]             = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  // ── Load from localStorage on mount ──
  useEffect(() => {
    const pin = lsGet(PIN_KEY);
    if (pin) setSavedPin(pin);

    const raw = lsGet(STORAGE_KEY);
    if (raw) {
      try { setData(JSON.parse(raw)); } catch {}
    }
    setPinLoaded(true);
  }, []);

  // ── Save to localStorage ──
  const save = (nd) => {
    setData(nd);
    lsSet(STORAGE_KEY, JSON.stringify(nd));
  };

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 2500);
  };

  const handleUnlock = (newPin) => {
    if (newPin) {
      setSavedPin(newPin);
      lsSet(PIN_KEY, newPin);
    }
    setUnlocked(true);
  };

  const handleChangePIN = () => {
    lsRemove(PIN_KEY);
    setSavedPin(null);
    setUnlocked(false);
  };

  // ── Derived ──
  const selectedPerson = data.persons.find(p => p.id === selectedPersonId);
  const personLoans    = data.loans.filter(l => l.personId === selectedPersonId);
  const selectedLoan   = data.loans.find(l => l.id === selectedLoanId);
  const totalLent      = data.loans.reduce((s, l) => s + l.amount, 0);
  const totalRepaid    = data.loans.reduce((s, l) => s + (l.repayments||[]).reduce((a,r)=>a+r.amount,0), 0);
  const today          = new Date().toISOString().split("T")[0];

  function getPersonSummary(pid) {
    const ls = data.loans.filter(l => l.personId === pid);
    const lent   = ls.reduce((s,l) => s+l.amount, 0);
    const repaid = ls.reduce((s,l) => s+(l.repayments||[]).reduce((a,r)=>a+r.amount,0), 0);
    return { lent, repaid, pending: lent-repaid, count: ls.length };
  }

  function getLoanStatus(loan) {
    const r = (loan.repayments||[]).reduce((a,x)=>a+x.amount,0);
    if (r >= loan.amount) return "cleared";
    if (r > 0) return "partial";
    return "pending";
  }

  // ── Actions ──
  const submitAddLoan = () => {
    if (!form.amount || !form.date || !form.personId) return showToast("Fill all fields","error");
    const nl = { id: Date.now(), personId: Number(form.personId), amount: Number(form.amount), date: form.date, note: form.note||"", repayments: [] };
    save({ ...data, loans: [...data.loans, nl] });
    showToast("Loan added!"); setForm({}); setView(selectedPersonId ? "person" : "home");
  };

  const submitRepayment = () => {
    if (!form.amount || !form.date) return showToast("Fill all fields","error");
    const loan    = data.loans.find(l => l.id === selectedLoanId);
    const already = (loan.repayments||[]).reduce((a,r)=>a+r.amount,0);
    const adding  = Number(form.amount);
    if (already + adding > loan.amount) return showToast("Exceeds loan amount!","error");
    const nr = { id: Date.now(), amount: adding, date: form.date, note: form.note||"" };
    save({ ...data, loans: data.loans.map(l => l.id===selectedLoanId ? {...l, repayments:[...(l.repayments||[]),nr]} : l) });
    showToast("Payment recorded!"); setForm({}); setView("person");
  };

  const submitAddPerson = () => {
    if (!form.name?.trim()) return showToast("Enter a name","error");
    if (data.persons.find(p => p.name.toLowerCase()===form.name.trim().toLowerCase()))
      return showToast("Name already exists","error");
    const np = { id: Date.now(), name: form.name.trim(), color: COLORS[data.persons.length % COLORS.length] };
    save({ ...data, persons: [...data.persons, np] });
    showToast("Person added!"); setForm({}); setView("home");
  };

  const submitEditPerson = () => {
    if (!form.name?.trim()) return showToast("Enter a name","error");
    save({ ...data, persons: data.persons.map(p => p.id===selectedPersonId ? {...p, name:form.name.trim()} : p) });
    showToast("Name updated!"); setForm({}); setView("home");
  };

  const confirmDeletePerson = (p) => {
    if (data.loans.some(l => l.personId === p.id)) return showToast("Delete all their loans first!","error");
    setConfirmDelete({ type:"person", id:p.id, name:p.name });
  };

  const doDelete = () => {
    if (confirmDelete.type === "person")
      save({ ...data, persons: data.persons.filter(p => p.id !== confirmDelete.id) });
    else
      save({ ...data, loans: data.loans.filter(l => l.id !== confirmDelete.id) });
    showToast("Deleted"); setConfirmDelete(null);
  };

  const markCleared = (loan) => {
    const already = (loan.repayments||[]).reduce((a,r)=>a+r.amount,0);
    const rem     = loan.amount - already;
    if (rem <= 0) return showToast("Already cleared!","error");
    const nr = { id: Date.now(), amount: rem, date: today, note: "Marked as fully cleared" };
    save({ ...data, loans: data.loans.map(l => l.id===loan.id ? {...l, repayments:[...(l.repayments||[]),nr]} : l) });
    showToast("Marked as cleared!");
  };

  const SC = { cleared:"#4ECDC4", partial:"#FFE66D", pending:"#FF6B35" };
  const SL = { cleared:"✓ Cleared", partial:"◑ Partial", pending:"○ Pending" };

  // ── Guards ──
  if (!pinLoaded) return <div style={{ background:"#0D0D0D", minHeight:"100vh" }} />;
  if (!unlocked)  return <PinScreen savedPin={savedPin} onUnlock={handleUnlock} />;

  return (
    <div style={{ fontFamily:"'DM Sans','Segoe UI',sans-serif", background:"#0D0D0D", minHeight:"100vh", color:"#F0EDE6", maxWidth:430, margin:"0 auto", position:"relative", overflowX:"hidden" }}>

      {/* Toast */}
      {toast && (
        <div style={{
          position:"fixed", top:20, left:"50%", transform:"translateX(-50%)",
          background: toast.type==="error" ? "#FF4444" : "#4ECDC4",
          color:"#0D0D0D", padding:"10px 22px", borderRadius:30,
          fontWeight:700, fontSize:14, zIndex:999, whiteSpace:"nowrap",
          boxShadow:"0 4px 20px rgba(0,0,0,0.4)",
        }}>{toast.msg}</div>
      )}

      {/* Confirm Delete Modal */}
      {confirmDelete && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.85)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:998, padding:24 }}>
          <div style={{ background:"#1A1A1A", borderRadius:20, padding:28, width:"100%", maxWidth:340, border:"1px solid #333" }}>
            <div style={{ fontSize:18, fontWeight:800, marginBottom:10 }}>Confirm Delete</div>
            <div style={{ fontSize:14, color:"#888", marginBottom:24 }}>
              Remove <strong style={{color:"#F0EDE6"}}>{confirmDelete.name}</strong>? This cannot be undone.
            </div>
            <div style={{ display:"flex", gap:10 }}>
              <button onClick={() => setConfirmDelete(null)} style={{ flex:1, background:"#2A2A2A", border:"none", color:"#AAA", borderRadius:12, padding:14, fontSize:14, fontWeight:700, cursor:"pointer" }}>Cancel</button>
              <button onClick={doDelete} style={{ flex:1, background:"#FF4444", border:"none", color:"#fff", borderRadius:12, padding:14, fontSize:14, fontWeight:700, cursor:"pointer" }}>Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* ════ HOME ════ */}
      {view === "home" && (
        <div style={{ paddingBottom:100 }}>
          <div style={{ padding:"52px 24px 20px", background:"linear-gradient(180deg,#1A1A1A 0%,#0D0D0D 100%)" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
              <div>
                <div style={{ fontSize:11, letterSpacing:3, color:"#555", textTransform:"uppercase", marginBottom:6 }}>Personal Ledger</div>
                <div style={{ fontSize:26, fontWeight:800, letterSpacing:-1 }}>Money Tracker</div>
              </div>
              <button onClick={() => setUnlocked(false)} style={{ background:"#1A1A1A", border:"1px solid #333", color:"#888", borderRadius:20, padding:"6px 14px", fontSize:12, cursor:"pointer" }}>🔒 Lock</button>
            </div>
          </div>

          {/* Summary cards */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:10, padding:"16px 16px 20px" }}>
            {[
              { label:"Total Lent",  val:totalLent,           color:"#FF6B35" },
              { label:"Received",    val:totalRepaid,          color:"#4ECDC4" },
              { label:"Pending",     val:totalLent-totalRepaid, color:"#FFE66D" },
            ].map(c => (
              <div key={c.label} style={{ background:"#1A1A1A", borderRadius:16, padding:"14px 12px", border:`1px solid ${c.color}22` }}>
                <div style={{ fontSize:10, color:"#888", marginBottom:4, letterSpacing:1, textTransform:"uppercase" }}>{c.label}</div>
                <div style={{ fontSize:14, fontWeight:800, color:c.color }}>{fmt(c.val)}</div>
              </div>
            ))}
          </div>

          {/* People */}
          <div style={{ padding:"0 16px" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14 }}>
              <div style={{ fontSize:12, fontWeight:700, letterSpacing:1, color:"#555", textTransform:"uppercase" }}>People ({data.persons.length})</div>
              <button onClick={() => { setForm({}); setView("addPerson"); }} style={{ background:"#1A1A1A", border:"1px solid #333", color:"#F0EDE6", borderRadius:20, padding:"6px 14px", fontSize:12, fontWeight:600, cursor:"pointer" }}>+ Add Person</button>
            </div>

            {data.persons.length === 0 && (
              <div style={{ textAlign:"center", color:"#444", padding:"48px 0", fontSize:14, lineHeight:1.8 }}>
                No people yet.<br/>Tap <strong style={{color:"#888"}}>+ Add Person</strong> to get started.
              </div>
            )}

            {data.persons.map(p => {
              const s = getPersonSummary(p.id);
              return (
                <div key={p.id} style={{ background:"#1A1A1A", borderRadius:18, padding:"16px 18px", marginBottom:12, border:"1px solid #222" }}>
                  <div style={{ display:"flex", alignItems:"center", gap:14, cursor:"pointer", marginBottom:12 }}
                    onClick={() => { setSelectedPersonId(p.id); setView("person"); }}>
                    <div style={{ width:44, height:44, borderRadius:"50%", background:`${p.color}22`, border:`2px solid ${p.color}`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:17, fontWeight:800, color:p.color, flexShrink:0 }}>
                      {p.name[0].toUpperCase()}
                    </div>
                    <div style={{ flex:1 }}>
                      <div style={{ fontWeight:700, fontSize:15 }}>{p.name}</div>
                      <div style={{ fontSize:12, color:"#555", marginTop:2 }}>{s.count} loan{s.count!==1?"s":""}</div>
                    </div>
                    <div style={{ textAlign:"right" }}>
                      <div style={{ fontSize:11, color:"#555", marginBottom:2 }}>Pending</div>
                      <div style={{ fontWeight:800, fontSize:15, color:s.pending>0?"#FF6B35":"#4ECDC4" }}>{fmt(s.pending)}</div>
                    </div>
                  </div>
                  <div style={{ display:"flex", gap:8 }}>
                    <button onClick={() => { setSelectedPersonId(p.id); setForm({name:p.name}); setView("editPerson"); }} style={{ flex:1, background:"#ffffff08", border:"1px solid #2A2A2A", color:"#AAA", borderRadius:10, padding:"9px", fontSize:12, fontWeight:600, cursor:"pointer" }}>✏️ Rename</button>
                    <button onClick={() => { setSelectedPersonId(p.id); setForm({date:today, personId:p.id}); setView("addLoan"); }} style={{ flex:1, background:"#FF6B3511", border:"1px solid #FF6B3533", color:"#FF6B35", borderRadius:10, padding:"9px", fontSize:12, fontWeight:600, cursor:"pointer" }}>+ Add Loan</button>
                    <button onClick={() => confirmDeletePerson(p)} style={{ background:"#FF444411", border:"1px solid #FF444433", color:"#FF6666", borderRadius:10, padding:"9px 13px", fontSize:13, cursor:"pointer" }}>🗑</button>
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ padding:"20px 16px 0", textAlign:"center" }}>
            <button onClick={() => setView("settings")} style={{ background:"none", border:"none", color:"#444", fontSize:12, cursor:"pointer" }}>⚙️ Settings & Security</button>
          </div>
        </div>
      )}

      {/* ════ PERSON DETAIL ════ */}
      {view === "person" && selectedPerson && (
        <div style={{ paddingBottom:100 }}>
          <div style={{ padding:"52px 24px 20px", background:"#1A1A1A" }}>
            <button onClick={() => setView("home")} style={S.back}>← Back</button>
            <div style={{ display:"flex", alignItems:"center", gap:14 }}>
              <div style={{ width:50, height:50, borderRadius:"50%", background:`${selectedPerson.color}22`, border:`2px solid ${selectedPerson.color}`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:20, fontWeight:800, color:selectedPerson.color }}>
                {selectedPerson.name[0].toUpperCase()}
              </div>
              <div>
                <div style={{ fontSize:21, fontWeight:800 }}>{selectedPerson.name}</div>
                <div style={{ fontSize:12, color:"#555" }}>{personLoans.length} loan(s)</div>
              </div>
            </div>
          </div>

          {(() => { const s = getPersonSummary(selectedPersonId); return (
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:10, padding:"14px 16px" }}>
              {[{label:"Lent",val:s.lent,color:"#FF6B35"},{label:"Received",val:s.repaid,color:"#4ECDC4"},{label:"Pending",val:s.pending,color:"#FFE66D"}].map(c=>(
                <div key={c.label} style={{ background:"#111", borderRadius:14, padding:"12px 10px", border:`1px solid ${c.color}22` }}>
                  <div style={{ fontSize:10, color:"#555", marginBottom:3, textTransform:"uppercase", letterSpacing:1 }}>{c.label}</div>
                  <div style={{ fontSize:13, fontWeight:800, color:c.color }}>{fmt(c.val)}</div>
                </div>
              ))}
            </div>
          );})()}

          <div style={{ padding:"0 16px" }}>
            {personLoans.length===0 && <div style={{ textAlign:"center", color:"#444", padding:"32px 0", fontSize:14 }}>No loans yet.</div>}
            {personLoans.map(loan => {
              const status = getLoanStatus(loan);
              const repaid = (loan.repayments||[]).reduce((a,r)=>a+r.amount,0);
              const pct    = Math.min(100, Math.round((repaid/loan.amount)*100));
              return (
                <div key={loan.id} style={{ background:"#1A1A1A", borderRadius:18, padding:18, marginBottom:14, border:"1px solid #222" }}>
                  <div style={{ display:"flex", justifyContent:"space-between", marginBottom:10 }}>
                    <div>
                      <div style={{ fontWeight:800, fontSize:20 }}>{fmt(loan.amount)}</div>
                      <div style={{ fontSize:12, color:"#555", marginTop:2 }}>{formatDate(loan.date)}</div>
                      {loan.note && <div style={{ fontSize:12, color:"#777", marginTop:2 }}>📝 {loan.note}</div>}
                    </div>
                    <div style={{ background:`${SC[status]}22`, color:SC[status], borderRadius:20, padding:"4px 12px", fontSize:12, fontWeight:700, height:"fit-content" }}>{SL[status]}</div>
                  </div>
                  <div style={{ background:"#2A2A2A", borderRadius:8, height:6, marginBottom:8, overflow:"hidden" }}>
                    <div style={{ width:`${pct}%`, height:"100%", background:SC[status], borderRadius:8, transition:"width 0.4s" }} />
                  </div>
                  <div style={{ fontSize:11, color:"#666", marginBottom:12 }}>{fmt(repaid)} received · {fmt(loan.amount-repaid)} remaining</div>

                  {(loan.repayments||[]).length > 0 && (
                    <div style={{ background:"#111", borderRadius:10, padding:"10px 14px", marginBottom:12 }}>
                      <div style={{ fontSize:10, color:"#444", textTransform:"uppercase", letterSpacing:1, marginBottom:6 }}>Repayments</div>
                      {loan.repayments.map(r => (
                        <div key={r.id} style={{ display:"flex", justifyContent:"space-between", marginBottom:4, fontSize:13 }}>
                          <span style={{ color:"#777" }}>{formatDate(r.date)}{r.note ? ` — ${r.note}` : ""}</span>
                          <span style={{ color:"#4ECDC4", fontWeight:700 }}>+{fmt(r.amount)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{ display:"flex", gap:8 }}>
                    {status !== "cleared" && (<>
                      <button onClick={() => { setSelectedLoanId(loan.id); setForm({date:today}); setView("addRepayment"); }} style={{ flex:1, background:"#4ECDC422", border:"1px solid #4ECDC444", color:"#4ECDC4", borderRadius:12, padding:10, fontSize:13, fontWeight:700, cursor:"pointer" }}>Record Payment</button>
                      <button onClick={() => markCleared(loan)} style={{ flex:1, background:"#FFE66D22", border:"1px solid #FFE66D44", color:"#FFE66D", borderRadius:12, padding:10, fontSize:13, fontWeight:700, cursor:"pointer" }}>Mark Cleared</button>
                    </>)}
                    <button onClick={() => setConfirmDelete({type:"loan", id:loan.id, name:fmt(loan.amount)})} style={{ background:"#FF444422", border:"1px solid #FF444444", color:"#FF4444", borderRadius:12, padding:"10px 14px", fontSize:13, fontWeight:700, cursor:"pointer" }}>🗑</button>
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ position:"fixed", bottom:28, right:24 }}>
            <button onClick={() => { setForm({date:today, personId:selectedPersonId}); setView("addLoan"); }} style={{ background:"linear-gradient(135deg,#FF6B35,#FF4500)", border:"none", borderRadius:28, padding:"15px 22px", color:"#fff", fontSize:15, fontWeight:800, cursor:"pointer", boxShadow:"0 8px 24px rgba(255,107,53,0.5)" }}>+ Add Loan</button>
          </div>
        </div>
      )}

      {/* ════ ADD LOAN ════ */}
      {view === "addLoan" && (
        <div style={{ padding:"52px 20px 40px" }}>
          <button onClick={() => setView(selectedPersonId ? "person" : "home")} style={S.back}>← Back</button>
          <div style={S.title}>Add New Loan</div>
          <label style={S.lbl}>Person</label>
          <select value={form.personId||""} onChange={e=>setForm({...form,personId:e.target.value})} style={S.inp}>
            <option value="">Select person...</option>
            {data.persons.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <label style={S.lbl}>Amount (₹)</label>
          <input type="number" placeholder="e.g. 5000" value={form.amount||""} onChange={e=>setForm({...form,amount:e.target.value})} style={S.inp} />
          <label style={S.lbl}>Date</label>
          <input type="date" value={form.date||""} onChange={e=>setForm({...form,date:e.target.value})} style={S.inp} />
          <label style={S.lbl}>Note (optional)</label>
          <input type="text" placeholder="e.g. for rent, medical..." value={form.note||""} onChange={e=>setForm({...form,note:e.target.value})} style={S.inp} />
          <button onClick={submitAddLoan} style={S.btn}>Save Loan</button>
        </div>
      )}

      {/* ════ RECORD PAYMENT ════ */}
      {view === "addRepayment" && selectedLoan && (
        <div style={{ padding:"52px 20px 40px" }}>
          <button onClick={() => setView("person")} style={S.back}>← Back</button>
          <div style={S.title}>Record Payment</div>
          <div style={{ fontSize:13, color:"#666", marginBottom:28 }}>
            Loan: {fmt(selectedLoan.amount)} · Outstanding: {fmt(selectedLoan.amount-(selectedLoan.repayments||[]).reduce((a,r)=>a+r.amount,0))}
          </div>
          <label style={S.lbl}>Amount Received (₹)</label>
          <input type="number" placeholder="e.g. 2000" value={form.amount||""} onChange={e=>setForm({...form,amount:e.target.value})} style={S.inp} />
          <label style={S.lbl}>Date</label>
          <input type="date" value={form.date||""} onChange={e=>setForm({...form,date:e.target.value})} style={S.inp} />
          <label style={S.lbl}>Note (optional)</label>
          <input type="text" placeholder="e.g. cash, UPI, NEFT..." value={form.note||""} onChange={e=>setForm({...form,note:e.target.value})} style={S.inp} />
          <button onClick={submitRepayment} style={S.btn}>Save Payment</button>
        </div>
      )}

      {/* ════ ADD PERSON ════ */}
      {view === "addPerson" && (
        <div style={{ padding:"52px 20px 40px" }}>
          <button onClick={() => setView("home")} style={S.back}>← Back</button>
          <div style={S.title}>Add Person</div>
          <div style={{ fontSize:13, color:"#666", marginBottom:28 }}>Enter the name of someone you lend money to.</div>
          <label style={S.lbl}>Full Name</label>
          <input type="text" placeholder="e.g. Suresh Kumar" value={form.name||""} onChange={e=>setForm({...form,name:e.target.value})} style={S.inp} />
          <button onClick={submitAddPerson} style={S.btn}>Add Person</button>
        </div>
      )}

      {/* ════ EDIT PERSON ════ */}
      {view === "editPerson" && (
        <div style={{ padding:"52px 20px 40px" }}>
          <button onClick={() => setView("home")} style={S.back}>← Back</button>
          <div style={S.title}>Rename Person</div>
          <label style={S.lbl}>New Name</label>
          <input type="text" placeholder="Enter name" value={form.name||""} onChange={e=>setForm({...form,name:e.target.value})} style={S.inp} />
          <button onClick={submitEditPerson} style={S.btn}>Save Name</button>
        </div>
      )}

      {/* ════ SETTINGS ════ */}
      {view === "settings" && (
        <div style={{ padding:"52px 20px 40px" }}>
          <button onClick={() => setView("home")} style={S.back}>← Back</button>
          <div style={S.title}>Settings</div>

          <div style={{ background:"#1A1A1A", borderRadius:18, padding:20, marginBottom:16, border:"1px solid #222" }}>
            <div style={{ fontSize:14, fontWeight:700, marginBottom:6 }}>🔐 PIN Security</div>
            <div style={{ fontSize:13, color:"#666", marginBottom:16 }}>Your app is PIN-protected. Use buttons below to manage access.</div>
            <button onClick={handleChangePIN} style={{ width:"100%", background:"#FF6B3511", border:"1px solid #FF6B3533", color:"#FF6B35", borderRadius:12, padding:14, fontSize:14, fontWeight:700, cursor:"pointer", marginBottom:10 }}>
              🔄 Change PIN
            </button>
            <button onClick={() => setUnlocked(false)} style={{ width:"100%", background:"#ffffff08", border:"1px solid #333", color:"#AAA", borderRadius:12, padding:14, fontSize:14, fontWeight:700, cursor:"pointer" }}>
              🔒 Lock App Now
            </button>
          </div>

          <div style={{ background:"#1A1A1A", borderRadius:18, padding:20, border:"1px solid #222" }}>
            <div style={{ fontSize:14, fontWeight:700, marginBottom:8 }}>📊 Data Summary</div>
            <div style={{ fontSize:13, color:"#666", lineHeight:1.8 }}>
              {data.persons.length} people · {data.loans.length} loans<br/>
              Total lent: {fmt(totalLent)}<br/>
              Total received: {fmt(totalRepaid)}<br/>
              Pending: {fmt(totalLent-totalRepaid)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Shared style objects ──────────────────────────────────────────────────────
const S = {
  back:  { background:"none", border:"none", color:"#666", fontSize:13, cursor:"pointer", padding:0, marginBottom:24, display:"block" },
  title: { fontSize:24, fontWeight:800, marginBottom:24, letterSpacing:-0.5 },
  lbl:   { display:"block", fontSize:11, color:"#777", textTransform:"uppercase", letterSpacing:1, marginBottom:8, marginTop:18 },
  inp:   { width:"100%", background:"#1A1A1A", border:"1px solid #2A2A2A", color:"#F0EDE6", borderRadius:14, padding:"14px 16px", fontSize:16, outline:"none", boxSizing:"border-box", WebkitAppearance:"none" },
  btn:   { width:"100%", marginTop:32, background:"linear-gradient(135deg,#FF6B35,#FF4500)", border:"none", borderRadius:16, padding:18, color:"#fff", fontSize:17, fontWeight:800, cursor:"pointer", boxShadow:"0 8px 24px rgba(255,107,53,0.4)" },
};
