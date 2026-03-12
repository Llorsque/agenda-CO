import { useState, useEffect, useCallback } from "react";

// ─── Constants ───────────────────────────────────────────────────────────────
const DAYS_NL   = ["Ma", "Di", "Wo", "Do", "Vr", "Za", "Zo"];
const MONTHS_NL = ["Januari","Februari","Maart","April","Mei","Juni","Juli",
                   "Augustus","September","Oktober","November","December"];

const TYPE_COLORS = {
  "Kennissessie":       { bg: "#E8F4FD", text: "#1A6FA8", dot: "#2196F3" },
  "Werksessie":         { bg: "#FFF3E0", text: "#E65100", dot: "#FF9800" },
  "Cursus":             { bg: "#F3E5F5", text: "#6A1B9A", dot: "#9C27B0" },
  "Netwerkbijeenkomst": { bg: "#E8F5E9", text: "#1B5E20", dot: "#4CAF50" },
  "Toernooi":           { bg: "#FCE4EC", text: "#880E4F", dot: "#E91E63" },
  "Overig":             { bg: "#F5F5F5", text: "#424242", dot: "#9E9E9E" },
};

const ACCENT = "#E8501A";
const NAVY   = "#0D2240";

const DEFAULT_LABELS = {
  "Type activiteit": ["Kennissessie","Werksessie","Cursus","Netwerkbijeenkomst","Toernooi","Overig"],
  "Sportbond":       ["KNVB","KNLTB","KNZB","NOC*NSF","Badminton NL","NeVoBo"],
  "Sport":           ["Voetbal","Tennis","Zwemmen","Badminton","Volleybal","Atletiek"],
  "Doelgroep":       ["Vereniging","Trainer","Bestuurder","Jongeren","Vrijwilliger"],
  "Status":          ["Gepland","Bevestigd","Afgerond","Geannuleerd"],
  "Regio":           ["Leeuwarden","Sneek","Drachten","Heerenveen","Dokkum","Franeker"],
};

const EMPTY_FORM = {
  id: null, title: "", date: "", endDate: "",
  time: "", location: "", description: "", labels: {},
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
function getDaysInMonth(y, m)  { return new Date(y, m + 1, 0).getDate(); }
function getFirstDayOfMonth(y, m) {
  const d = new Date(y, m, 1).getDay();
  return d === 0 ? 6 : d - 1;
}
function isSameDay(a, b) {
  return a.getFullYear() === b.getFullYear() &&
         a.getMonth()    === b.getMonth()    &&
         a.getDate()     === b.getDate();
}
function getWeekDates(date) {
  const day = date.getDay() === 0 ? 6 : date.getDay() - 1;
  const monday = new Date(date);
  monday.setDate(date.getDate() - day);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
}
function toDateStr(d) { return d.toISOString().split("T")[0]; }
function formatDate(ds) {
  if (!ds) return "";
  const d = new Date(ds + "T00:00:00");
  return `${d.getDate()} ${MONTHS_NL[d.getMonth()].slice(0,3)} ${d.getFullYear()}`;
}

// ─── Local storage ────────────────────────────────────────────────────────────
function loadLocal(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
}
function saveLocal(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const inputStyle = {
  width: "100%", padding: "9px 12px", borderRadius: 8,
  border: "1px solid #DDD", fontSize: 14, outline: "none",
  boxSizing: "border-box", fontFamily: "inherit", background: "white",
};
const navBtnStyle = {
  padding: "6px 14px", borderRadius: 8, border: "1px solid #E0E0E0",
  background: "white", cursor: "pointer", fontSize: 16, fontWeight: 700, color: "#333",
};
const closeBtnStyle = {
  background: "none", border: "none", cursor: "pointer",
  fontSize: 20, color: "#999", padding: 4, lineHeight: 1,
};

// ═══════════════════════════════════════════════════════════════════════════════
// ROOT APP
// ═══════════════════════════════════════════════════════════════════════════════
export default function App() {
  const [view,          setView]          = useState("month");
  const [currentDate,   setCurrentDate]   = useState(new Date());
  const [activities,    setActivities]    = useState(() => loadLocal("sf_activities", []));
  const [labels,        setLabels]        = useState(() => loadLocal("sf_labels", DEFAULT_LABELS));
  const [filters,       setFilters]       = useState({});
  const [modal,         setModal]         = useState(null);   // null | {mode:"add"|"edit"}
  const [form,          setForm]          = useState(EMPTY_FORM);
  const [detailAct,     setDetailAct]     = useState(null);
  const [filterOpen,    setFilterOpen]    = useState(false);
  const [labelMgr,      setLabelMgr]      = useState(false);
  const [newLabelInput, setNewLabelInput] = useState({});

  // ── Persist ────────────────────────────────────────────────────────────────
  const saveActivities = useCallback((list) => {
    setActivities(list);
    saveLocal("sf_activities", list);
  }, []);
  const saveLabels = useCallback((obj) => {
    setLabels(obj);
    saveLocal("sf_labels", obj);
  }, []);

  // ── Filtered ───────────────────────────────────────────────────────────────
  const filteredActivities = activities.filter(act => {
    for (const [cat, vals] of Object.entries(filters)) {
      if (vals.size === 0) continue;
      const actVals = act.labels?.[cat] || [];
      if (!actVals.some(v => vals.has(v))) return false;
    }
    return true;
  });
  const activeFilterCount = Object.values(filters).reduce((n, s) => n + s.size, 0);

  // ── CRUD ───────────────────────────────────────────────────────────────────
  const openAdd  = (ds) => { setForm({ ...EMPTY_FORM, id: Date.now(), date: ds || toDateStr(new Date()), labels: {} }); setModal({ mode: "add" }); };
  const openEdit = (act) => { setForm({ ...act }); setDetailAct(null); setModal({ mode: "edit" }); };
  const deleteAct = (id) => { if (window.confirm("Activiteit verwijderen?")) { saveActivities(activities.filter(a => a.id !== id)); setDetailAct(null); } };
  const submitForm = () => {
    if (!form.title || !form.date) return;
    const list = modal.mode === "add"
      ? [...activities, form]
      : activities.map(a => a.id === form.id ? form : a);
    saveActivities(list);
    setModal(null);
  };

  // ── Filters ────────────────────────────────────────────────────────────────
  const toggleFilter = (cat, val) => {
    setFilters(prev => {
      const s = new Set(prev[cat] || []);
      s.has(val) ? s.delete(val) : s.add(val);
      return { ...prev, [cat]: s };
    });
  };

  // ── Labels ─────────────────────────────────────────────────────────────────
  const addLabelValue = (cat, val) => {
    if (!val.trim()) return;
    saveLabels({ ...labels, [cat]: [...(labels[cat] || []), val.trim()] });
    setNewLabelInput(p => ({ ...p, [cat]: "" }));
  };
  const removeLabelValue = (cat, val) =>
    saveLabels({ ...labels, [cat]: labels[cat].filter(v => v !== val) });
  const addCategory = () => {
    const name = window.prompt("Naam nieuwe categorie:");
    if (name?.trim()) saveLabels({ ...labels, [name.trim()]: [] });
  };
  const removeCategory = (cat) => {
    if (!window.confirm(`Categorie "${cat}" verwijderen?`)) return;
    const updated = { ...labels };
    delete updated[cat];
    saveLabels(updated);
  };

  // ── Form label toggle ──────────────────────────────────────────────────────
  const toggleFormLabel = (cat, val) => {
    const curr = form.labels[cat] || [];
    setForm(p => ({ ...p, labels: { ...p.labels, [cat]: curr.includes(val) ? curr.filter(v => v !== val) : [...curr, val] } }));
  };

  // ── Navigation ─────────────────────────────────────────────────────────────
  const navPrev = () => { const d = new Date(currentDate); view === "month" ? d.setMonth(d.getMonth()-1) : d.setDate(d.getDate()-7); setCurrentDate(d); };
  const navNext = () => { const d = new Date(currentDate); view === "month" ? d.setMonth(d.getMonth()+1) : d.setDate(d.getDate()+7); setCurrentDate(d); };

  // ── Activity color ─────────────────────────────────────────────────────────
  const actColor = (act) => {
    const type = (act.labels?.["Type activiteit"] || [])[0] || "Overig";
    return TYPE_COLORS[type] || TYPE_COLORS["Overig"];
  };

  // ══════════════════════════════════════════════════════════════════════════
  // RENDER
  // ══════════════════════════════════════════════════════════════════════════
  return (
    <div style={{ fontFamily:"'Segoe UI',system-ui,sans-serif", background:"#F4F6FA", minHeight:"100vh" }}>

      {/* ── HEADER ────────────────────────────────────────────────────────── */}
      <div style={{ background: NAVY, color: "white" }}>
        <div style={{ maxWidth:1200, margin:"0 auto", padding:"0 24px", display:"flex", alignItems:"center", gap:12, height:64, flexWrap:"wrap" }}>

          {/* Logo */}
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <div style={{ width:34, height:34, borderRadius:8, background:ACCENT, display:"flex", alignItems:"center", justifyContent:"center", fontSize:18 }}>⚡</div>
            <div>
              <div style={{ fontWeight:800, fontSize:17, letterSpacing:"-0.3px" }}>Sport Fryslân</div>
              <div style={{ fontSize:11, opacity:0.55, marginTop:-1 }}>Activiteitenplanner</div>
            </div>
          </div>

          <div style={{ flex:1 }} />

          {/* View switcher */}
          <div style={{ display:"flex", background:"rgba(255,255,255,0.1)", borderRadius:8, padding:3, gap:2 }}>
            {[["month","Maand"],["week","Week"],["list","Lijst"]].map(([v,l]) => (
              <button key={v} onClick={() => setView(v)} style={{
                padding:"6px 14px", borderRadius:6, border:"none", cursor:"pointer", fontSize:13, fontWeight:600,
                background: view===v ? "white":"transparent",
                color: view===v ? NAVY:"rgba(255,255,255,0.75)",
                transition:"all .15s"
              }}>{l}</button>
            ))}
          </div>

          {/* Filter */}
          <button onClick={() => setFilterOpen(!filterOpen)} style={{
            display:"flex", alignItems:"center", gap:6, padding:"8px 14px", borderRadius:8,
            border:"1px solid rgba(255,255,255,0.2)",
            background: activeFilterCount>0 ? ACCENT:"rgba(255,255,255,0.1)",
            color:"white", cursor:"pointer", fontSize:13, fontWeight:600
          }}>
            ⚙ Filters
            {activeFilterCount>0 && (
              <span style={{ background:"white", color:ACCENT, borderRadius:10, padding:"1px 7px", fontSize:11, fontWeight:800 }}>{activeFilterCount}</span>
            )}
          </button>

          <button onClick={() => setLabelMgr(true)} style={{
            padding:"8px 14px", borderRadius:8, border:"1px solid rgba(255,255,255,0.2)",
            background:"rgba(255,255,255,0.1)", color:"white", cursor:"pointer", fontSize:13, fontWeight:600
          }}>🏷 Labels</button>

          <button onClick={() => openAdd()} style={{
            padding:"8px 16px", borderRadius:8, border:"none",
            background:ACCENT, color:"white", cursor:"pointer", fontSize:13, fontWeight:700
          }}>+ Activiteit</button>
        </div>

        {/* Filter panel */}
        {filterOpen && (
          <div style={{ maxWidth:1200, margin:"0 auto", padding:"12px 24px 16px", borderTop:"1px solid rgba(255,255,255,0.1)" }}>
            {Object.entries(labels).map(([cat, vals]) => (
              <div key={cat} style={{ display:"flex", alignItems:"center", gap:8, marginBottom:8, flexWrap:"wrap" }}>
                <span style={{ fontSize:11, fontWeight:700, color:"rgba(255,255,255,0.45)", minWidth:130, textTransform:"uppercase", letterSpacing:"0.5px" }}>{cat}</span>
                {vals.map(val => {
                  const active = filters[cat]?.has(val);
                  return (
                    <button key={val} onClick={() => toggleFilter(cat,val)} style={{
                      padding:"3px 10px", borderRadius:20, border:"1px solid rgba(255,255,255,0.25)",
                      background: active ? ACCENT:"rgba(255,255,255,0.08)",
                      color: active ? "white":"rgba(255,255,255,0.75)",
                      cursor:"pointer", fontSize:12, fontWeight: active?700:400, transition:"all .12s"
                    }}>{val}</button>
                  );
                })}
              </div>
            ))}
            {activeFilterCount>0 && (
              <button onClick={() => setFilters({})} style={{
                marginTop:4, padding:"4px 12px", borderRadius:6,
                border:"1px solid rgba(255,255,255,0.25)", background:"transparent",
                color:"rgba(255,255,255,0.6)", cursor:"pointer", fontSize:12
              }}>✕ Alle filters wissen</button>
            )}
          </div>
        )}
      </div>

      {/* ── MAIN ──────────────────────────────────────────────────────────── */}
      <div style={{ maxWidth:1200, margin:"0 auto", padding:24 }}>

        {/* Nav bar (month/week) */}
        {view !== "list" && (
          <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:20 }}>
            <button onClick={navPrev} style={navBtnStyle}>‹</button>
            <button onClick={() => setCurrentDate(new Date())} style={{ ...navBtnStyle, fontSize:13, padding:"6px 14px" }}>Vandaag</button>
            <button onClick={navNext} style={navBtnStyle}>›</button>
            <h2 style={{ flex:1, textAlign:"center", margin:0, fontSize:22, fontWeight:800, color:NAVY }}>
              {view==="month"
                ? `${MONTHS_NL[currentDate.getMonth()]} ${currentDate.getFullYear()}`
                : (() => { const wk=getWeekDates(currentDate); return `${wk[0].getDate()} – ${wk[6].getDate()} ${MONTHS_NL[wk[6].getMonth()]} ${wk[6].getFullYear()}`; })()}
            </h2>
            <span style={{ fontSize:13, color:"#999" }}>{filteredActivities.length} activiteiten</span>
          </div>
        )}

        {view==="month" && <MonthView  currentDate={currentDate} activities={filteredActivities} actColor={actColor} onDayClick={openAdd}     onActClick={setDetailAct} />}
        {view==="week"  && <WeekView   currentDate={currentDate} activities={filteredActivities} actColor={actColor} onDayClick={openAdd}     onActClick={setDetailAct} />}
        {view==="list"  && <ListView   activities={filteredActivities}                            actColor={actColor} onActClick={setDetailAct} onAdd={() => openAdd()} />}
      </div>

      {/* ── DETAIL MODAL ──────────────────────────────────────────────────── */}
      {detailAct && (
        <Overlay onClose={() => setDetailAct(null)}>
          <div style={{ padding:28 }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:20 }}>
              <div>
                <div style={{ fontSize:22, fontWeight:800, color:NAVY, marginBottom:4 }}>{detailAct.title}</div>
                <div style={{ fontSize:14, color:"#666" }}>
                  {formatDate(detailAct.date)}
                  {detailAct.endDate && detailAct.endDate!==detailAct.date && ` – ${formatDate(detailAct.endDate)}`}
                  {detailAct.time && ` · ${detailAct.time}`}
                </div>
              </div>
              <button onClick={() => setDetailAct(null)} style={closeBtnStyle}>✕</button>
            </div>
            {detailAct.location    && <div style={{ fontSize:14, color:"#555", marginBottom:10 }}>📍 {detailAct.location}</div>}
            {detailAct.description && <p  style={{ fontSize:14, color:"#444", lineHeight:1.6, marginBottom:16 }}>{detailAct.description}</p>}
            <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:20 }}>
              {Object.entries(detailAct.labels||{}).flatMap(([cat,vals]) =>
                vals.map(val => {
                  const c = cat==="Type activiteit" ? (TYPE_COLORS[val]||TYPE_COLORS["Overig"]) : { bg:"#EEF2FF", text:"#3730A3", dot:"#6366F1" };
                  return <span key={cat+val} style={{ padding:"3px 10px", borderRadius:20, background:c.bg, color:c.text, fontSize:12, fontWeight:600 }}>{val}</span>;
                })
              )}
            </div>
            <div style={{ display:"flex", gap:8 }}>
              <button onClick={() => openEdit(detailAct)} style={{ flex:1, padding:"10px", borderRadius:8, border:`1px solid ${NAVY}`, background:"white", color:NAVY, cursor:"pointer", fontWeight:700, fontSize:13 }}>✏ Bewerken</button>
              <button onClick={() => deleteAct(detailAct.id)} style={{ padding:"10px 16px", borderRadius:8, border:"1px solid #EF4444", background:"white", color:"#EF4444", cursor:"pointer", fontWeight:700, fontSize:13 }}>🗑</button>
            </div>
          </div>
        </Overlay>
      )}

      {/* ── ADD / EDIT MODAL ──────────────────────────────────────────────── */}
      {modal && (
        <Overlay onClose={() => setModal(null)}>
          <div style={{ padding:28 }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
              <h2 style={{ margin:0, fontSize:20, fontWeight:800, color:NAVY }}>{modal.mode==="add" ? "Activiteit toevoegen" : "Activiteit bewerken"}</h2>
              <button onClick={() => setModal(null)} style={closeBtnStyle}>✕</button>
            </div>
            <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
              <Field label="Titel *">
                <input value={form.title} onChange={e=>setForm(p=>({...p,title:e.target.value}))} placeholder="Naam van de activiteit" style={inputStyle} />
              </Field>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
                <Field label="Startdatum *"><input type="date" value={form.date}    onChange={e=>setForm(p=>({...p,date:e.target.value}))}    style={inputStyle} /></Field>
                <Field label="Einddatum">  <input type="date" value={form.endDate} onChange={e=>setForm(p=>({...p,endDate:e.target.value}))} style={inputStyle} /></Field>
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
                <Field label="Tijd">    <input type="time" value={form.time}     onChange={e=>setForm(p=>({...p,time:e.target.value}))}     style={inputStyle} /></Field>
                <Field label="Locatie"><input            value={form.location} onChange={e=>setForm(p=>({...p,location:e.target.value}))} placeholder="Locatie" style={inputStyle} /></Field>
              </div>
              <Field label="Omschrijving">
                <textarea value={form.description} onChange={e=>setForm(p=>({...p,description:e.target.value}))} placeholder="Optionele omschrijving..." style={{...inputStyle,height:72,resize:"vertical"}} />
              </Field>
              {Object.entries(labels).map(([cat,vals]) => (
                <Field key={cat} label={cat}>
                  <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
                    {vals.map(val => {
                      const sel = (form.labels[cat]||[]).includes(val);
                      return (
                        <button key={val} type="button" onClick={()=>toggleFormLabel(cat,val)} style={{
                          padding:"4px 12px", borderRadius:20, cursor:"pointer", fontSize:12, fontWeight:sel?700:400,
                          border:`1px solid ${sel?ACCENT:"#DDD"}`, background:sel?ACCENT:"white",
                          color:sel?"white":"#555", transition:"all .12s"
                        }}>{val}</button>
                      );
                    })}
                  </div>
                </Field>
              ))}
              <button onClick={submitForm} disabled={!form.title||!form.date} style={{
                padding:"12px", borderRadius:8, border:"none", fontSize:15, fontWeight:800,
                background: form.title&&form.date ? ACCENT:"#CCC",
                color:"white", cursor:form.title&&form.date?"pointer":"default", marginTop:4
              }}>{modal.mode==="add" ? "Toevoegen" : "Opslaan"}</button>
            </div>
          </div>
        </Overlay>
      )}

      {/* ── LABEL MANAGER ─────────────────────────────────────────────────── */}
      {labelMgr && (
        <Overlay onClose={() => setLabelMgr(false)}>
          <div style={{ padding:28, maxHeight:"80vh", overflowY:"auto" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
              <h2 style={{ margin:0, fontSize:20, fontWeight:800, color:NAVY }}>Labels beheren</h2>
              <button onClick={() => setLabelMgr(false)} style={closeBtnStyle}>✕</button>
            </div>
            {Object.entries(labels).map(([cat,vals]) => (
              <div key={cat} style={{ marginBottom:20, paddingBottom:16, borderBottom:"1px solid #EEE" }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
                  <span style={{ fontWeight:700, fontSize:14, color:NAVY }}>{cat}</span>
                  <button onClick={()=>removeCategory(cat)} style={{ background:"none", border:"none", cursor:"pointer", color:"#CCC", fontSize:12 }}>Verwijder categorie</button>
                </div>
                <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:8 }}>
                  {vals.map(val => (
                    <span key={val} style={{ padding:"3px 10px", borderRadius:20, background:"#F0F4FF", color:NAVY, fontSize:12, fontWeight:600, display:"flex", alignItems:"center", gap:4 }}>
                      {val}
                      <button onClick={()=>removeLabelValue(cat,val)} style={{ background:"none", border:"none", cursor:"pointer", color:"#AAA", fontSize:11, padding:0, lineHeight:1 }}>✕</button>
                    </span>
                  ))}
                </div>
                <div style={{ display:"flex", gap:6 }}>
                  <input
                    value={newLabelInput[cat]||""}
                    onChange={e=>setNewLabelInput(p=>({...p,[cat]:e.target.value}))}
                    onKeyDown={e=>e.key==="Enter"&&addLabelValue(cat,newLabelInput[cat]||"")}
                    placeholder="Nieuwe waarde toevoegen..."
                    style={{...inputStyle,flex:1,padding:"6px 10px",fontSize:13}}
                  />
                  <button onClick={()=>addLabelValue(cat,newLabelInput[cat]||"")} style={{ padding:"6px 14px", borderRadius:8, border:"none", background:NAVY, color:"white", cursor:"pointer", fontWeight:700, fontSize:13 }}>+</button>
                </div>
              </div>
            ))}
            <button onClick={addCategory} style={{ width:"100%", padding:10, borderRadius:8, border:`2px dashed ${ACCENT}`, background:"transparent", color:ACCENT, cursor:"pointer", fontWeight:700, fontSize:13 }}>
              + Nieuwe categorie toevoegen
            </button>
          </div>
        </Overlay>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// VIEWS
// ═══════════════════════════════════════════════════════════════════════════════

function MonthView({ currentDate, activities, actColor, onDayClick, onActClick }) {
  const year  = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const total = getDaysInMonth(year, month);
  const start = getFirstDayOfMonth(year, month);
  const cells = [];
  for (let i = 0; i < start; i++) cells.push(null);
  for (let d = 1; d <= total; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div style={{ background:"white", borderRadius:16, overflow:"hidden", boxShadow:"0 2px 12px rgba(0,0,0,0.06)" }}>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(7,1fr)", background:"#F8F9FC" }}>
        {DAYS_NL.map(d => (
          <div key={d} style={{ padding:"10px 0", textAlign:"center", fontSize:11, fontWeight:700, color:"#888", textTransform:"uppercase", letterSpacing:"0.5px" }}>{d}</div>
        ))}
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(7,1fr)" }}>
        {cells.map((day, idx) => {
          if (!day) return <div key={idx} style={{ minHeight:110, background:"#FAFAFA", borderTop:"1px solid #F0F0F0", borderLeft:idx%7!==0?"1px solid #F0F0F0":"none" }} />;
          const dateObj = new Date(year, month, day);
          const ds = toDateStr(dateObj);
          const isToday = isSameDay(dateObj, new Date());
          const dayActs = activities.filter(a => a.date===ds || (a.endDate && a.date<=ds && a.endDate>=ds));
          return (
            <div key={idx}
              onClick={() => onDayClick(ds)}
              onMouseEnter={e => e.currentTarget.style.background="#F8F9FC"}
              onMouseLeave={e => e.currentTarget.style.background=isToday?"#FFF8F5":"white"}
              style={{ minHeight:110, padding:"8px 6px", borderTop:"1px solid #F0F0F0", borderLeft:idx%7!==0?"1px solid #F0F0F0":"none", cursor:"pointer", background:isToday?"#FFF8F5":"white" }}
            >
              <div style={{ width:26, height:26, borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center", fontSize:13, fontWeight:isToday?800:500, marginBottom:4, background:isToday?ACCENT:"transparent", color:isToday?"white":"#333" }}>{day}</div>
              {dayActs.slice(0,3).map(act => {
                const c = actColor(act);
                return (
                  <div key={act.id}
                    onClick={e => { e.stopPropagation(); onActClick(act); }}
                    style={{ background:c.bg, color:c.text, padding:"2px 6px", borderRadius:4, fontSize:11, fontWeight:600, marginBottom:2, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", cursor:"pointer", borderLeft:`3px solid ${c.dot}` }}
                  >{act.title}</div>
                );
              })}
              {dayActs.length>3 && <div style={{ fontSize:10, color:"#999", paddingLeft:4 }}>+{dayActs.length-3} meer</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function WeekView({ currentDate, activities, actColor, onDayClick, onActClick }) {
  const weekDates = getWeekDates(currentDate);
  return (
    <div style={{ background:"white", borderRadius:16, overflow:"hidden", boxShadow:"0 2px 12px rgba(0,0,0,0.06)" }}>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(7,1fr)" }}>
        {weekDates.map((d,i) => {
          const ds = toDateStr(d);
          const isToday = isSameDay(d, new Date());
          const dayActs = activities.filter(a => a.date===ds || (a.endDate && a.date<=ds && a.endDate>=ds));
          return (
            <div key={i} style={{ borderLeft:i>0?"1px solid #F0F0F0":"none" }}>
              <div style={{ padding:"14px 12px 10px", textAlign:"center", background:isToday?"#FFF8F5":"#F8F9FC", borderBottom:"1px solid #F0F0F0" }}>
                <div style={{ fontSize:11, fontWeight:700, color:"#888", textTransform:"uppercase", letterSpacing:"0.5px" }}>{DAYS_NL[i]}</div>
                <div style={{ width:32, height:32, borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center", fontSize:18, fontWeight:800, margin:"4px auto 0", background:isToday?ACCENT:"transparent", color:isToday?"white":"#333" }}>{d.getDate()}</div>
              </div>
              <div
                onClick={() => onDayClick(ds)}
                onMouseEnter={e => e.currentTarget.style.background="#F8F9FC"}
                onMouseLeave={e => e.currentTarget.style.background="white"}
                style={{ minHeight:320, padding:8, cursor:"pointer", background:"white" }}
              >
                {dayActs.map(act => {
                  const c = actColor(act);
                  return (
                    <div key={act.id}
                      onClick={e => { e.stopPropagation(); onActClick(act); }}
                      style={{ background:c.bg, color:c.text, padding:"6px 8px", borderRadius:6, fontSize:12, fontWeight:600, marginBottom:6, borderLeft:`3px solid ${c.dot}`, cursor:"pointer" }}
                    >
                      {act.time && <div style={{ fontSize:10, opacity:0.7, marginBottom:2 }}>{act.time}</div>}
                      {act.title}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ListView({ activities, actColor, onActClick, onAdd }) {
  const sorted = [...activities].sort((a,b) => a.date>b.date?1:-1);
  const grouped = {};
  sorted.forEach(act => {
    const d = new Date(act.date + "T00:00:00");
    const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
    if (!grouped[key]) grouped[key] = { label:`${MONTHS_NL[d.getMonth()]} ${d.getFullYear()}`, acts:[] };
    grouped[key].acts.push(act);
  });

  if (sorted.length===0) return (
    <div style={{ textAlign:"center", padding:"60px 20px", background:"white", borderRadius:16, boxShadow:"0 2px 12px rgba(0,0,0,0.06)" }}>
      <div style={{ fontSize:48, marginBottom:12 }}>📅</div>
      <div style={{ fontSize:18, fontWeight:700, color:NAVY, marginBottom:8 }}>Nog geen activiteiten</div>
      <div style={{ fontSize:14, color:"#888", marginBottom:24 }}>Voeg je eerste activiteit toe om te beginnen</div>
      <button onClick={onAdd} style={{ padding:"10px 24px", borderRadius:8, border:"none", background:ACCENT, color:"white", cursor:"pointer", fontWeight:700, fontSize:14 }}>+ Activiteit toevoegen</button>
    </div>
  );

  return (
    <div>
      {Object.entries(grouped).map(([key,{label,acts}]) => (
        <div key={key} style={{ marginBottom:28 }}>
          <h3 style={{ margin:"0 0 12px", fontSize:13, fontWeight:800, color:"#888", textTransform:"uppercase", letterSpacing:"1px" }}>{label}</h3>
          {acts.map(act => {
            const c = actColor(act);
            const d = new Date(act.date+"T00:00:00");
            return (
              <div key={act.id}
                onClick={() => onActClick(act)}
                onMouseEnter={e => e.currentTarget.style.boxShadow="0 4px 16px rgba(0,0,0,0.1)"}
                onMouseLeave={e => e.currentTarget.style.boxShadow="0 1px 4px rgba(0,0,0,0.06)"}
                style={{ background:"white", borderRadius:12, padding:"14px 16px", cursor:"pointer", boxShadow:"0 1px 4px rgba(0,0,0,0.06)", borderLeft:`4px solid ${c.dot}`, display:"flex", alignItems:"center", gap:16, marginBottom:8, transition:"box-shadow .15s" }}
              >
                <div style={{ textAlign:"center", minWidth:44 }}>
                  <div style={{ fontSize:22, fontWeight:800, color:NAVY, lineHeight:1 }}>{d.getDate()}</div>
                  <div style={{ fontSize:10, color:"#888", fontWeight:700, textTransform:"uppercase" }}>{MONTHS_NL[d.getMonth()].slice(0,3)}</div>
                </div>
                <div style={{ flex:1 }}>
                  <div style={{ fontWeight:700, fontSize:15, color:NAVY, marginBottom:3 }}>{act.title}</div>
                  <div style={{ fontSize:12, color:"#999", display:"flex", gap:12 }}>
                    {act.time     && <span>🕐 {act.time}</span>}
                    {act.location && <span>📍 {act.location}</span>}
                  </div>
                </div>
                <div style={{ display:"flex", flexWrap:"wrap", gap:4, justifyContent:"flex-end", maxWidth:280 }}>
                  {Object.entries(act.labels||{}).flatMap(([cat,vals]) =>
                    vals.map(val => (
                      <span key={cat+val} style={{ padding:"2px 8px", borderRadius:20, background:c.bg, color:c.text, fontSize:11, fontWeight:600 }}>{val}</span>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// ─── Shared components ────────────────────────────────────────────────────────
function Overlay({ children, onClose }) {
  return (
    <div onClick={onClose} style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.5)", zIndex:1000, display:"flex", alignItems:"center", justifyContent:"center", padding:20 }}>
      <div onClick={e => e.stopPropagation()} style={{ background:"white", borderRadius:16, maxHeight:"90vh", overflowY:"auto", width:"100%", maxWidth:560, boxShadow:"0 20px 60px rgba(0,0,0,0.25)" }}>
        {children}
      </div>
    </div>
  );
}
function Field({ label, children }) {
  return (
    <div>
      <label style={{ display:"block", fontSize:11, fontWeight:700, color:"#666", marginBottom:5, textTransform:"uppercase", letterSpacing:"0.4px" }}>{label}</label>
      {children}
    </div>
  );
}
