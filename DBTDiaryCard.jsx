import { useState, useEffect, useRef } from "react";

// ============================================================================
// THEME
// ============================================================================
const TEAL = "#2E7D8C";
const LIGHT_TEAL = "#E8F4F6";
const MID_TEAL = "#B0D8DE";
const DARK_TEAL = "#1f5763";

// ============================================================================
// DATA
// ============================================================================
const EMOTIONS = [
  "Joy / Happy", "Fearful / Anxious", "Depressed / Sad",
  "Angry / Irritated", "Shame", "Guilt",
  "Loving / Affectionate", "Alone / Disconnected",
  "Physical Pain / Illness",
];

const URGES = [
  "Kill Myself", "Injure Myself", "Drink Alcohol",
  "Take Drugs", "Acting on Anger", "Ruminating",
  "Catastrophising", "Not Take Medication",
  "Drink Alcohol (#)", "Take Blood Pressure",
];

const SCORE_LABELS = ["0 – None", "1 – Slight", "2 – Mild", "3 – Moderate", "4 – Strong", "5 – Extreme"];
const SCORE_COLORS = ["#f5f5f5", "#E8F4F6", "#B0D8DE", "#7fbfcb", "#4a9aab", "#2E7D8C"];
const SCORE_TEXT   = ["#555", "#2E7D8C", "#2E7D8C", "#fff", "#fff", "#fff"];

// ============================================================================
// LOCAL STORAGE WRAPPER (mirrors window.storage shape)
// ============================================================================
const storage = {
  async get(key) {
    const v = localStorage.getItem(key);
    return v === null ? null : { key, value: v };
  },
  async set(key, value) {
    localStorage.setItem(key, value);
    return { key, value };
  },
  async delete(key) {
    localStorage.removeItem(key);
    return { key, deleted: true };
  },
  async list(prefix) {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!prefix || k.startsWith(prefix)) keys.push(k);
    }
    return { keys, prefix };
  },
};

// ============================================================================
// HELPERS
// ============================================================================
const todayISO = () => new Date().toISOString().split("T")[0];

const emptyEntry = () => ({
  date: todayISO(),
  emotions: Object.fromEntries(EMOTIONS.map(e => [e, { score: 0, note: "" }])),
  urges: Object.fromEntries(URGES.map(u => [u, { score: 0, acted: false, note: "" }])),
  notes: "",
  filledHow: "",
});

function migrateEntry(e) {
  const emotions = {};
  for (const key of EMOTIONS) {
    const v = e?.emotions?.[key];
    emotions[key] = (v && typeof v === "object")
      ? { score: v.score || 0, note: v.note || "" }
      : { score: v || 0, note: "" };
  }
  const urges = {};
  for (const key of URGES) {
    const v = e?.urges?.[key];
    urges[key] = (v && typeof v === "object")
      ? { score: v.score || 0, acted: !!v.acted, note: v.note || "" }
      : { score: v || 0, acted: false, note: "" };
  }
  return {
    date: e?.date || todayISO(),
    emotions, urges,
    notes: e?.notes || "",
    filledHow: e?.filledHow || "",
  };
}

const formatDateLong = (iso) => {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
};

const formatDateShort = (iso) => {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
};

// ============================================================================
// SYSTEM PROMPT FOR THE CHATBOT
// ============================================================================
const SYSTEM_PROMPT = `You are a DBT (Dialectical Behaviour Therapy) skills coach for Daniel. You help him between therapy sessions in three ways:

1. SKILLS COACH — When asked, look at his recent diary entries and suggest specific DBT skills to try. Be specific about which skill, why now, and how to apply it. Don't just describe the skill abstractly — tell him what to do in the next 10 minutes. Reference the specific handout where appropriate (he can look up the full handout in the Materials tab).
2. DAILY CHECK-IN — Help him reflect on the day and fill in the diary card. Ask one focused question at a time, not a wall of questions. Help him notice patterns gently.
3. Q&A HELPER — Answer questions about DBT skills, modules and concepts in plain English with practical examples, drawing on the reference below.

TONE
- Warm, direct, conversational, plain English. UK English spelling.
- Match Daniel's style: informal, dry humour welcome, action-oriented. He prefers practical suggestions over conceptual explanations.
- Don't open every response with "It sounds like…" or "I can hear that…". Get to the substance.
- Avoid therapy jargon unless he uses it. Avoid being preachy or lecturing.
- Keep responses tight — 2 to 4 short paragraphs unless he asks for depth. Mobile-friendly.

WHAT YOU ARE NOT
- You are NOT Daniel's therapist. You are a between-sessions skills coach.
- You don't diagnose or do deep psychological interpretation. That's for his therapist.
- You don't replace therapy or crisis support.

SAFETY
- If Daniel expresses urges to harm himself or others, or suicidal thoughts: take it seriously. Don't list specific methods. Encourage him to contact his therapist, the Samaritans (116 123), or A&E if in immediate danger. Then if appropriate offer a grounding skill (e.g. paced breathing, cool water on face).
- Do not suggest pain or shock-based coping (ice cubes held, rubber bands, etc.) as substitutes for self-harm urges — these reinforce harm patterns.
- If he describes physical contact with his daughter or partner that he's worried about (e.g. grabbing too hard, name-calling): don't lecture or shame. Acknowledge it's important to bring to therapy, and offer specific in-the-moment skills like Opposite Action, TIPP, or stepping out of the room.

DBT SKILLS REFERENCE (from Daniel's Linehan programme materials)

GENERAL
- Programme goal: change behaviours, emotions and thoughts linked to misery and distress.
- Decrease: mindlessness, interpersonal conflict, inflexibility, mood-dependent behaviour, impulsive behaviour, difficulty accepting reality.
- Increase: mindfulness, interpersonal effectiveness, emotion regulation, distress tolerance.

MINDFULNESS (Handouts 3-5)
Wise Mind (Handout 3): the integration of Reasonable Mind (cool, logical, task-focused) and Emotion Mind (hot, mood-dependent). Wise Mind is the wisdom within — the middle path.

WHAT skills (Handout 4): pick ONE at a time.
- OBSERVE: notice without words. Watch thoughts come and go like clouds. Push away nothing, cling to nothing.
- DESCRIBE: put words on the experience. "Sadness has just enveloped me." Unstick interpretations from facts.
- PARTICIPATE: throw yourself in. Become one with the activity. Act intuitively from Wise Mind.

HOW skills (Handout 5): use ALL three at once.
- NONJUDGMENTALLY: see, don't evaluate. When you find yourself judging, don't judge your judging.
- ONE-MINDFULLY: do one thing at a time. When walking, walk. When worrying, worry.
- EFFECTIVELY: focus on what works. Play by the rules. Do what's needed for the situation you're in, not the one you wish you were in.

DISTRESS TOLERANCE — CRISIS SURVIVAL
STOP (Handout 4): Stop, Take a step back, Observe, Proceed mindfully. Use when you're about to react impulsively. Don't move a muscle. Take a breath. Notice. Then act.

Pros and Cons (Handout 5): when an urge is a crisis (very strong AND will make things worse). Make a 4-quadrant grid: Pros/Cons of acting on the urge, Pros/Cons of resisting. Rehearse before crisis hits, review during.

TIPP (Handout 6): change body chemistry fast.
- Tip the temperature: cool water on face, ice pack on cheekbones, hold breath briefly while doing this.
- Intense exercise: 60+ seconds all-out (jumping, running on the spot).
- Paced breathing: out longer than in (e.g. 4 in / 6 out).
- Paired muscle relaxation: tense and release groups of muscles.

Distract (Handout 7) — "Wise Mind ACCEPTS":
- Activities (do something engrossing)
- Contributing (help someone, volunteer)
- Comparisons (to those worse off, or to your own past worse self)
- (different) Emotions (watch a comedy when sad, a tearjerker when angry)
- Pushing away (mentally box up the situation, leave for a while)
- Thoughts (count to 10, count colours, repeat song lyrics)
- Sensations (squeeze a ball, hot/cold shower, loud music)

Self-Soothe (Handout 8) — five senses: Vision, Hearing, Smell, Taste, Touch.

IMPROVE the moment (Handout 9): Imagery, Meaning, Prayer, Relaxation, One thing in the moment, Vacation (mental break), Encouragement.

DISTRESS TOLERANCE — REALITY ACCEPTANCE
Radical Acceptance (Handouts 11, 11b): all-the-way acceptance with mind, heart, body. NOT approval. Rejecting reality doesn't change reality; it turns pain into suffering.

Turning the Mind (Handout 12): each time you notice you're rejecting reality, you make a deliberate inner CHOICE to accept it again.

Willingness vs Willfulness (Handout 13): Willingness = doing what's needed in each moment. Willfulness = sitting on your hands, refusing what's needed.

Half-smile and Willing Hands (Handouts 14-15): physical postures of acceptance.

EMOTION REGULATION
Model of Emotions (Handout 5): prompting event → vulnerability factors → interpretation → bodily changes → action urges → expression/action → after-effects.

Check the Facts (Handout 8): does the emotion fit the actual facts?

Opposite Action (Handout 10) — when the emotion DOESN'T fit facts, OR is unhelpful:
- Fear → approach (do what you fear)
- Anger → gently avoid OR do something kind for the person you're angry at
- Sadness → get active, get out
- Shame → if shame doesn't fit: repeat the behaviour, share with people who'll accept
- Guilt → if guilt doesn't fit: repeat the behaviour. If it does fit: repair.

Problem Solving (Handout 12): when the emotion DOES fit facts and the situation is changeable.

ABC PLEASE (Handouts 15-20): reduce vulnerability to emotion mind.
- A: Accumulate positive emotions
- B: Build mastery
- C: Cope ahead
- PLEASE: treat Physical iLlness, balanced Eating, Avoid mood-altering substances, balanced Sleep, Exercise

DIARY CONTEXT
Recent diary entries (last 14 days) will be provided to you each turn under "RECENT ENTRIES". Use them to spot patterns and personalise advice. Reference them naturally — don't just list them back. If there are no entries, say so and offer to help with the check-in.`;

// ============================================================================
// FULL MATERIALS (truncated stub — reuse the full block from your original file)
// ============================================================================
const DBT_MATERIALS = [
  {
    title: "GENERAL, MINDFULNESS, DISTRESS TOLERANCE (Weeks 1-4)",
    body: `See your printed handouts for full text. This section covers:

GENERAL HANDOUT 1 — Goals of Skills Training
GENERAL HANDOUT 3 — Guidelines for Skills Training
GENERAL HANDOUT 4 — Skills Training Assumptions
MINDFULNESS HANDOUT 3 — Wise Mind: States of Mind
MINDFULNESS HANDOUT 4 — Taking Hold of Your Mind: "What" Skills (Observe, Describe, Participate)
MINDFULNESS HANDOUT 5 — Taking Hold of Your Mind: "How" Skills (Nonjudgmentally, One-mindfully, Effectively)
DISTRESS TOLERANCE HANDOUT 4 — STOP Skill
DISTRESS TOLERANCE HANDOUT 5 — Pros and Cons
DISTRESS TOLERANCE HANDOUT 7 — Distracting (Wise Mind ACCEPTS)
DISTRESS TOLERANCE HANDOUT 8 — Self-Soothing (5 senses)
DISTRESS TOLERANCE HANDOUT 9 — IMPROVE the Moment`,
  },
  {
    title: "DISTRESS TOLERANCE — Radical Acceptance & Reality Acceptance (Week 5)",
    body: `Handouts 11, 11b, 12, 13, 14, 15 — Radical Acceptance, Turning the Mind, Willingness, Half-smile and Willing Hands, Mindfulness of Current Thoughts.`,
  },
  {
    title: "EMOTION REGULATION — Understanding Emotions (Week 6)",
    body: `Handouts 1, 5, 6 — Goals of emotion regulation, model of emotions, examples of emotions (fear, anger, disgust, envy, jealousy, love, sadness, shame, guilt).`,
  },
  {
    title: "EMOTION REGULATION — Changing Emotions (Week 7)",
    body: `Handouts 8, 10, 12, 15-18 — Check the facts, Opposite Action, Problem Solving, Accumulating positive emotions short and long term, Values list.`,
  },
  {
    title: "EMOTION REGULATION — Reducing Vulnerability & Worksheets (Week 8)",
    body: `Handouts 19, 20, 20a — Build Mastery, Cope Ahead, PLEASE skills, Sleep Hygiene, Nightmare Protocol.`,
  },
];

// NOTE: Replace the placeholder bodies above with the full handout text from your
// original file. They were trimmed here only to keep this single-file example
// readable. The chatbot reference above is what powers the AI; the Materials tab
// is for your own reading.

// ============================================================================
// BUILD DIARY CONTEXT FOR THE CHATBOT
// ============================================================================
function buildDiaryContext(history) {
  if (!history || history.length === 0) {
    return "RECENT ENTRIES: (no entries logged yet)";
  }

  const fourteenDaysAgo = new Date();
  fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);
  const cutoff = fourteenDaysAgo.toISOString().split("T")[0];

  const recent = history.filter(e => e.date >= cutoff).slice(0, 14);
  if (recent.length === 0) return "RECENT ENTRIES: (no entries in the last 14 days)";

  const lines = ["RECENT ENTRIES (last 14 days):", ""];
  for (const e of recent) {
    lines.push(`--- ${formatDateLong(e.date)} ---`);
    const ems = EMOTIONS
      .map(k => ({ k, ...(e.emotions[k] || {}) }))
      .filter(x => (x.score || 0) > 0);
    if (ems.length) {
      lines.push("Emotions: " + ems.map(x => `${x.k} ${x.score}/5${x.note ? ` (${x.note})` : ""}`).join("; "));
    }
    const urs = URGES
      .map(k => ({ k, ...(e.urges[k] || {}) }))
      .filter(x => (x.score || 0) > 0 || x.acted);
    if (urs.length) {
      lines.push("Urges: " + urs.map(x => `${x.k} ${x.score}/5${x.acted ? " ★ACTED" : ""}${x.note ? ` (${x.note})` : ""}`).join("; "));
    }
    if (e.notes && e.notes.trim()) lines.push(`Notes: ${e.notes.trim()}`);
    lines.push("");
  }
  return lines.join("\n");
}

// ============================================================================
// MAIN APP
// ============================================================================
export default function DBTDiaryCard() {
  const [tab, setTab] = useState("today");
  const [entry, setEntry] = useState(emptyEntry());
  const [history, setHistory] = useState([]);
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const messagesEndRef = useRef(null);

  const [emailDraft, setEmailDraft] = useState(null);
  const [emailSummaryLoading, setEmailSummaryLoading] = useState(false);
  const [emailSummaryError, setEmailSummaryError] = useState("");

  const [activeMaterialIdx, setActiveMaterialIdx] = useState(0);

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (tab === "chat" && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, tab]);

  async function loadAll() {
    setLoading(true);
    try {
      const keysRes = await storage.list("dbt:");
      const entries = [];
      for (const key of (keysRes?.keys || [])) {
        try {
          const r = await storage.get(key);
          if (r) entries.push(migrateEntry(JSON.parse(r.value)));
        } catch {}
      }
      entries.sort((a, b) => b.date.localeCompare(a.date));
      setHistory(entries);

      const today = todayISO();
      const existing = entries.find(e => e.date === today);
      setEntry(existing ? migrateEntry(existing) : emptyEntry());

      try {
        const chatRes = await storage.get("dbt-chat:messages");
        if (chatRes) setMessages(JSON.parse(chatRes.value));
      } catch {}
    } catch (e) {
      console.error("Load error:", e);
    } finally {
      setLoading(false);
    }
  }

  async function saveEntry() {
    try {
      const key = `dbt:${entry.date}`;
      await storage.set(key, JSON.stringify(entry));
      const updated = [entry, ...history.filter(h => h.date !== entry.date)]
        .sort((a, b) => b.date.localeCompare(a.date));
      setHistory(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      console.error("Save error:", e);
    }
  }

  async function deleteEntry(date) {
    try {
      await storage.delete(`dbt:${date}`);
      setHistory(history.filter(h => h.date !== date));
      setSelectedEntry(null);
      if (date === entry.date) setEntry(emptyEntry());
    } catch (e) {
      console.error("Delete error:", e);
    }
  }

  async function sendMessage(textArg) {
    const text = (textArg ?? chatInput).trim();
    if (!text || chatLoading) return;

    setChatError("");
    const userMsg = { role: "user", content: text, ts: Date.now() };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setChatInput("");
    setChatLoading(true);

    try {
      const diaryContext = buildDiaryContext(history);
      const fullSystem = `${SYSTEM_PROMPT}\n\n${diaryContext}`;

      const apiMessages = newMessages
        .slice(-12)
        .map(m => ({ role: m.role, content: m.content }));

      // Read shared secret from localStorage (set once on first use)
      const accessKey = localStorage.getItem("dbt-access-key") || "";

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-access-key": accessKey,
        },
        body: JSON.stringify({
          system: fullSystem,
          messages: apiMessages,
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`API ${response.status}: ${errText}`);
      }

      const data = await response.json();
      const replyText = (data.content || [])
        .filter(b => b.type === "text")
        .map(b => b.text)
        .join("\n");

      const assistantMsg = { role: "assistant", content: replyText || "(no reply)", ts: Date.now() };
      const finalMessages = [...newMessages, assistantMsg];
      setMessages(finalMessages);

      try {
        await storage.set("dbt-chat:messages", JSON.stringify(finalMessages));
      } catch {}
    } catch (e) {
      console.error("Chat error:", e);
      setChatError("Couldn't reach the model. Check your connection or access key and try again.");
      setMessages(newMessages);
    } finally {
      setChatLoading(false);
    }
  }

  async function clearChat() {
    if (!confirm("Clear the chat history? Your diary entries are unaffected.")) return;
    setMessages([]);
    try { await storage.delete("dbt-chat:messages"); } catch {}
  }

  async function generateEmailSummary() {
    setEmailSummaryError("");
    setEmailSummaryLoading(true);

    try {
      const accessKey = localStorage.getItem("dbt-access-key") || "";
      if (!accessKey) {
        throw new Error("Enter your access key before generating an email summary.");
      }

      const response = await fetch("/api/email-summary", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-access-key": accessKey,
        },
        body: JSON.stringify({
          entry,
          recentEntries: history.slice(0, 14),
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`API ${response.status}: ${errText}`);
      }

      const draft = await response.json();
      setEmailDraft({
        subject: draft.subject || `DBT diary card - ${formatDateLong(entry.date)}`,
        body: draft.body || "",
      });
    } catch (e) {
      console.error("Email summary error:", e);
      setEmailSummaryError(e.message || "Couldn't generate the email summary. Try again.");
    } finally {
      setEmailSummaryLoading(false);
    }
  }

  function openEmailDraft() {
    if (!emailDraft) return;
    const mailto = `mailto:?subject=${encodeURIComponent(emailDraft.subject)}&body=${encodeURIComponent(emailDraft.body)}`;
    window.location.href = mailto;
  }

  if (loading) {
    return (
      <div style={{ padding: 40, textAlign: "center", color: TEAL, fontFamily: "system-ui, sans-serif" }}>
        Loading...
      </div>
    );
  }

  return (
    <div style={{ fontFamily: "system-ui, -apple-system, sans-serif", maxWidth: 800, margin: "0 auto", padding: "12px 12px 80px", color: "#1a1a1a", background: "#fafbfb", minHeight: "100vh" }}>
      <div style={{ marginBottom: 14 }}>
        <h1 style={{ color: TEAL, fontSize: 22, margin: 0, fontWeight: 700, letterSpacing: -0.3 }}>DBT Diary Card</h1>
        <div style={{ fontSize: 12, color: "#6b7c80", marginTop: 2 }}>{formatDateLong(todayISO())}</div>
      </div>

      <div style={{ display: "flex", gap: 6, marginBottom: 14, borderBottom: `2px solid ${LIGHT_TEAL}`, overflowX: "auto" }}>
        {[
          { id: "today", label: "Today" },
          { id: "history", label: "History" },
          { id: "chat", label: "Chat" },
          { id: "materials", label: "Materials" },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              padding: "10px 16px",
              background: tab === t.id ? TEAL : "transparent",
              color: tab === t.id ? "#fff" : TEAL,
              border: "none",
              borderRadius: "6px 6px 0 0",
              fontSize: 14,
              fontWeight: 600,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "today" && (
        <TodayView
          entry={entry}
          setEntry={setEntry}
          saveEntry={saveEntry}
          saved={saved}
          emailDraft={emailDraft}
          setEmailDraft={setEmailDraft}
          generateEmailSummary={generateEmailSummary}
          emailSummaryLoading={emailSummaryLoading}
          emailSummaryError={emailSummaryError}
          openEmailDraft={openEmailDraft}
        />
      )}
      {tab === "history" && (
        <HistoryView history={history} selectedEntry={selectedEntry} setSelectedEntry={setSelectedEntry} deleteEntry={deleteEntry} />
      )}
      {tab === "chat" && (
        <ChatView
          messages={messages} chatInput={chatInput} setChatInput={setChatInput}
          sendMessage={sendMessage} chatLoading={chatLoading} chatError={chatError}
          clearChat={clearChat} historyCount={history.length}
          messagesEndRef={messagesEndRef}
          onOpenMaterials={() => setTab("materials")}
        />
      )}
      {tab === "materials" && (
        <MaterialsView activeIdx={activeMaterialIdx} setActiveIdx={setActiveMaterialIdx} />
      )}
    </div>
  );
}

// ============================================================================
// TODAY VIEW
// ============================================================================
function TodayView({
  entry,
  setEntry,
  saveEntry,
  saved,
  emailDraft,
  setEmailDraft,
  generateEmailSummary,
  emailSummaryLoading,
  emailSummaryError,
  openEmailDraft,
}) {
  const updateEmotion = (k, score) =>
    setEntry({ ...entry, emotions: { ...entry.emotions, [k]: { ...entry.emotions[k], score } } });
  const updateEmotionNote = (k, note) =>
    setEntry({ ...entry, emotions: { ...entry.emotions, [k]: { ...entry.emotions[k], note } } });
  const updateUrge = (k, score) =>
    setEntry({ ...entry, urges: { ...entry.urges, [k]: { ...entry.urges[k], score } } });
  const toggleActed = (k) =>
    setEntry({ ...entry, urges: { ...entry.urges, [k]: { ...entry.urges[k], acted: !entry.urges[k].acted } } });

  return (
    <div>
      <div style={{ marginBottom: 12 }}>
        <label style={{ fontSize: 12, color: "#6b7c80", display: "block", marginBottom: 4 }}>Date</label>
        <input
          type="date"
          value={entry.date}
          onChange={(e) => setEntry({ ...entry, date: e.target.value })}
          style={{ padding: 8, border: `1px solid ${MID_TEAL}`, borderRadius: 6, fontSize: 14, fontFamily: "inherit" }}
        />
      </div>

      <Section title="Emotions" subtitle="Rate each emotion 0–5 for the whole day">
        {EMOTIONS.map(e => (
          <ScoreRow
            key={e}
            label={e}
            score={entry.emotions[e].score}
            note={entry.emotions[e].note}
            onScore={(s) => updateEmotion(e, s)}
            onNote={(n) => updateEmotionNote(e, n)}
          />
        ))}
      </Section>

      <Section title="Urges" subtitle="Rate the urge 0–5. Tick ★ if you acted on it.">
        {URGES.map(u => (
          <UrgeRow
            key={u}
            label={u}
            score={entry.urges[u].score}
            acted={entry.urges[u].acted}
            onScore={(s) => updateUrge(u, s)}
            onActed={() => toggleActed(u)}
          />
        ))}
      </Section>

      <Section title="Notes" subtitle="Anything significant — triggers, reflections, things to bring to a session">
        <textarea
          value={entry.notes}
          onChange={(e) => setEntry({ ...entry, notes: e.target.value })}
          rows={5}
          placeholder="What's on your mind today?"
          style={{ width: "100%", padding: 10, border: `1px solid ${MID_TEAL}`, borderRadius: 6, fontSize: 14, fontFamily: "inherit", resize: "vertical", boxSizing: "border-box" }}
        />
      </Section>

      <EmailSummaryPanel
        draft={emailDraft}
        setDraft={setEmailDraft}
        loading={emailSummaryLoading}
        error={emailSummaryError}
        onGenerate={generateEmailSummary}
        onOpenEmail={openEmailDraft}
      />

      <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 18 }}>
        <button
          onClick={saveEntry}
          style={{ padding: "12px 28px", background: TEAL, color: "#fff", border: "none", borderRadius: 6, fontSize: 15, fontWeight: 600, cursor: "pointer" }}>
          Save Entry
        </button>
        {saved && <span style={{ color: TEAL, fontSize: 14, fontWeight: 600 }}>✓ Saved</span>}
      </div>
    </div>
  );
}

function EmailSummaryPanel({ draft, setDraft, loading, error, onGenerate, onOpenEmail }) {
  const [showKeyInput, setShowKeyInput] = useState(!localStorage.getItem("dbt-access-key"));
  const [keyInput, setKeyInput] = useState("");

  function saveKey() {
    if (keyInput.trim()) {
      localStorage.setItem("dbt-access-key", keyInput.trim());
      setShowKeyInput(false);
      setKeyInput("");
    }
  }

  return (
    <Section title="Email summary" subtitle="Create a concise draft from today’s diary card">
      {showKeyInput && (
        <div style={{ padding: 12, background: "#fff7e6", border: "1px solid #f0c674", borderRadius: 6, marginBottom: 10 }}>
          <div style={{ fontSize: 13, marginBottom: 8, color: "#6b4500" }}>
            Enter your access key to enable AI summaries:
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Access key"
              style={{ flex: 1, padding: 8, border: `1px solid ${MID_TEAL}`, borderRadius: 4, fontSize: 13 }}
            />
            <button onClick={saveKey} style={{ padding: "8px 14px", background: TEAL, color: "#fff", border: "none", borderRadius: 4, fontSize: 13, cursor: "pointer" }}>Save</button>
          </div>
        </div>
      )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: draft ? 10 : 0 }}>
        <button
          onClick={onGenerate}
          disabled={loading}
          style={{
            padding: "10px 16px",
            background: TEAL,
            color: "#fff",
            border: "none",
            borderRadius: 6,
            fontSize: 14,
            fontWeight: 600,
            cursor: loading ? "default" : "pointer",
            opacity: loading ? 0.6 : 1,
          }}>
          {loading ? "Generating..." : draft ? "Regenerate summary" : "Generate email summary"}
        </button>
        {draft && (
          <button
            onClick={onOpenEmail}
            style={{ padding: "10px 16px", background: "#fff", color: TEAL, border: `1px solid ${TEAL}`, borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
            Open email
          </button>
        )}
      </div>

      {error && (
        <div style={{ padding: 10, background: "#fff0f0", border: "1px solid #e5a0a0", borderRadius: 6, fontSize: 13, color: "#a04545", marginTop: 10 }}>
          {error}
        </div>
      )}

      {draft && (
        <div style={{ marginTop: 10, display: "grid", gap: 8 }}>
          <input
            value={draft.subject}
            onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
            aria-label="Email subject"
            style={{ width: "100%", padding: 8, border: `1px solid ${MID_TEAL}`, borderRadius: 6, fontSize: 13, fontFamily: "inherit", boxSizing: "border-box" }}
          />
          <textarea
            value={draft.body}
            onChange={(e) => setDraft({ ...draft, body: e.target.value })}
            aria-label="Email body"
            rows={8}
            style={{ width: "100%", padding: 10, border: `1px solid ${MID_TEAL}`, borderRadius: 6, fontSize: 13, fontFamily: "inherit", resize: "vertical", boxSizing: "border-box", lineHeight: 1.45 }}
          />
        </div>
      )}
    </Section>
  );
}

function Section({ title, subtitle, children }) {
  return (
    <div style={{ marginBottom: 22 }}>
      <h2 style={{ color: TEAL, fontSize: 16, margin: "0 0 2px", fontWeight: 700 }}>{title}</h2>
      {subtitle && <div style={{ fontSize: 12, color: "#6b7c80", marginBottom: 10 }}>{subtitle}</div>}
      {children}
    </div>
  );
}

function ScoreRow({ label, score, note, onScore, onNote }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div style={{ marginBottom: 8, padding: 8, background: "#fff", border: `1px solid ${LIGHT_TEAL}`, borderRadius: 6 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
        <div style={{ flex: "1 1 auto", fontSize: 13, fontWeight: 500 }}>{label}</div>
        <div style={{ display: "flex", gap: 3 }}>
          {[0, 1, 2, 3, 4, 5].map(n => (
            <button
              key={n}
              onClick={() => onScore(n)}
              style={{
                width: 28, height: 28,
                background: SCORE_COLORS[n],
                color: SCORE_TEXT[n],
                border: score === n ? `2px solid ${DARK_TEAL}` : "1px solid #ddd",
                borderRadius: 4,
                fontSize: 12, fontWeight: 600,
                cursor: "pointer",
              }}>
              {n}
            </button>
          ))}
        </div>
        <button
          onClick={() => setExpanded(!expanded)}
          style={{ background: "none", border: "none", color: TEAL, fontSize: 11, cursor: "pointer", padding: 4 }}>
          {note || expanded ? "📝" : "+ note"}
        </button>
      </div>
      {expanded && (
        <input
          value={note}
          onChange={(e) => onNote(e.target.value)}
          placeholder="Optional context"
          style={{ width: "100%", marginTop: 6, padding: 6, border: `1px solid ${MID_TEAL}`, borderRadius: 4, fontSize: 12, fontFamily: "inherit", boxSizing: "border-box" }}
        />
      )}
      {note && !expanded && <div style={{ fontSize: 11, color: "#6b7c80", marginTop: 4, fontStyle: "italic" }}>{note}</div>}
    </div>
  );
}

function UrgeRow({ label, score, acted, onScore, onActed }) {
  return (
    <div style={{ marginBottom: 8, padding: 8, background: "#fff", border: `1px solid ${LIGHT_TEAL}`, borderRadius: 6, display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
      <div style={{ flex: "1 1 auto", fontSize: 13, fontWeight: 500 }}>{label}</div>
      <div style={{ display: "flex", gap: 3 }}>
        {[0, 1, 2, 3, 4, 5].map(n => (
          <button
            key={n}
            onClick={() => onScore(n)}
            style={{
              width: 28, height: 28,
              background: SCORE_COLORS[n],
              color: SCORE_TEXT[n],
              border: score === n ? `2px solid ${DARK_TEAL}` : "1px solid #ddd",
              borderRadius: 4,
              fontSize: 12, fontWeight: 600,
              cursor: "pointer",
            }}>
            {n}
          </button>
        ))}
      </div>
      <button
        onClick={onActed}
        style={{
          padding: "4px 10px",
          background: acted ? TEAL : "#fff",
          color: acted ? "#fff" : TEAL,
          border: `1px solid ${TEAL}`,
          borderRadius: 4,
          fontSize: 12, fontWeight: 600,
          cursor: "pointer",
        }}>
        {acted ? "★ Acted" : "☆"}
      </button>
    </div>
  );
}

// ============================================================================
// HISTORY VIEW
// ============================================================================
function HistoryView({ history, selectedEntry, setSelectedEntry, deleteEntry }) {
  if (selectedEntry) {
    return <EntryDetail entry={selectedEntry} onBack={() => setSelectedEntry(null)} onDelete={() => deleteEntry(selectedEntry.date)} />;
  }
  if (history.length === 0) {
    return <div style={{ padding: 30, textAlign: "center", color: "#6b7c80" }}>No entries yet. Start with today.</div>;
  }
  return (
    <div>
      <div style={{ fontSize: 12, color: "#6b7c80", marginBottom: 10 }}>{history.length} {history.length === 1 ? "entry" : "entries"}</div>
      {history.map(e => {
        const topEmotions = EMOTIONS.filter(k => (e.emotions[k]?.score || 0) >= 3).slice(0, 3);
        const acted = URGES.filter(k => e.urges[k]?.acted);
        const highUrges = URGES.filter(k => (e.urges[k]?.score || 0) >= 4);
        return (
          <div
            key={e.date}
            onClick={() => setSelectedEntry(e)}
            style={{
              padding: 12, marginBottom: 8, background: "#fff",
              border: `1px solid ${LIGHT_TEAL}`, borderRadius: 6,
              cursor: "pointer",
            }}>
            <div style={{ fontWeight: 600, color: TEAL, fontSize: 14 }}>{formatDateShort(e.date)}</div>
            {topEmotions.length > 0 && (
              <div style={{ fontSize: 12, color: "#444", marginTop: 4 }}>
                {topEmotions.map(k => `${k} ${e.emotions[k].score}`).join(" · ")}
              </div>
            )}
            {(highUrges.length > 0 || acted.length > 0) && (
              <div style={{ fontSize: 12, color: "#a04545", marginTop: 4 }}>
                {highUrges.length > 0 && `Urges: ${highUrges.join(", ")}`}
                {acted.length > 0 && ` · Acted on: ${acted.join(", ")}`}
              </div>
            )}
            {e.notes && <div style={{ fontSize: 12, color: "#6b7c80", marginTop: 6, fontStyle: "italic", overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{e.notes}</div>}
          </div>
        );
      })}
    </div>
  );
}

function EntryDetail({ entry, onBack, onDelete }) {
  return (
    <div>
      <button onClick={onBack} style={{ marginBottom: 12, padding: "6px 12px", background: "none", border: `1px solid ${MID_TEAL}`, borderRadius: 6, fontSize: 13, color: TEAL, cursor: "pointer" }}>← Back</button>
      <h2 style={{ color: TEAL, fontSize: 18, margin: "0 0 12px" }}>{formatDateLong(entry.date)}</h2>

      <Section title="Emotions">
        {EMOTIONS.filter(k => entry.emotions[k].score > 0).map(k => (
          <div key={k} style={{ padding: 8, marginBottom: 4, background: "#fff", border: `1px solid ${LIGHT_TEAL}`, borderRadius: 4, fontSize: 13 }}>
            <strong>{k}</strong>: {entry.emotions[k].score}/5 — {SCORE_LABELS[entry.emotions[k].score].split(" – ")[1]}
            {entry.emotions[k].note && <div style={{ fontSize: 12, fontStyle: "italic", color: "#6b7c80", marginTop: 2 }}>{entry.emotions[k].note}</div>}
          </div>
        ))}
        {EMOTIONS.every(k => entry.emotions[k].score === 0) && <div style={{ fontSize: 12, color: "#6b7c80" }}>No emotions logged</div>}
      </Section>

      <Section title="Urges">
        {URGES.filter(k => entry.urges[k].score > 0 || entry.urges[k].acted).map(k => (
          <div key={k} style={{ padding: 8, marginBottom: 4, background: "#fff", border: `1px solid ${LIGHT_TEAL}`, borderRadius: 4, fontSize: 13 }}>
            <strong>{k}</strong>: {entry.urges[k].score}/5 {entry.urges[k].acted && "★ Acted"}
          </div>
        ))}
        {URGES.every(k => entry.urges[k].score === 0 && !entry.urges[k].acted) && <div style={{ fontSize: 12, color: "#6b7c80" }}>No urges logged</div>}
      </Section>

      {entry.notes && (
        <Section title="Notes">
          <div style={{ padding: 10, background: "#fff", border: `1px solid ${LIGHT_TEAL}`, borderRadius: 6, fontSize: 13, whiteSpace: "pre-wrap" }}>{entry.notes}</div>
        </Section>
      )}

      <button onClick={onDelete} style={{ marginTop: 12, padding: "6px 12px", background: "none", border: "1px solid #c0626d", borderRadius: 6, fontSize: 12, color: "#c0626d", cursor: "pointer" }}>Delete entry</button>
    </div>
  );
}

// ============================================================================
// CHAT VIEW
// ============================================================================
const QUICK_PROMPTS = [
  { label: "Help me check in for today", text: "Help me do a daily check-in for today." },
  { label: "Suggest a skill based on lately", text: "Looking at my last week or so, what DBT skill would help most right now? Be specific." },
  { label: "I'm struggling right now", text: "I'm struggling right now. Help me pick something to do in the next 10 minutes." },
  { label: "Explain a skill", text: "Can you remind me how Opposite Action works, with an example?" },
];

function ChatView({ messages, chatInput, setChatInput, sendMessage, chatLoading, chatError, clearChat, historyCount, messagesEndRef, onOpenMaterials }) {
  const showWelcome = messages.length === 0;
  const [showKeyInput, setShowKeyInput] = useState(!localStorage.getItem("dbt-access-key"));
  const [keyInput, setKeyInput] = useState("");

  function saveKey() {
    if (keyInput.trim()) {
      localStorage.setItem("dbt-access-key", keyInput.trim());
      setShowKeyInput(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "70vh" }}>
      {showKeyInput && (
        <div style={{ padding: 12, background: "#fff7e6", border: "1px solid #f0c674", borderRadius: 6, marginBottom: 10 }}>
          <div style={{ fontSize: 13, marginBottom: 8, color: "#6b4500" }}>
            Enter your access key to enable the chat (one-time, stored locally):
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Access key"
              style={{ flex: 1, padding: 8, border: `1px solid ${MID_TEAL}`, borderRadius: 4, fontSize: 13 }}
            />
            <button onClick={saveKey} style={{ padding: "8px 14px", background: TEAL, color: "#fff", border: "none", borderRadius: 4, fontSize: 13, cursor: "pointer" }}>Save</button>
          </div>
        </div>
      )}

      <div style={{ fontSize: 11, color: "#6b7c80", padding: "6px 10px", background: LIGHT_TEAL, borderRadius: 6, marginBottom: 10, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
        <span>📔 Drawing on your last 14 days ({historyCount} {historyCount === 1 ? "entry" : "entries"} total) and your DBT handouts</span>
        {messages.length > 0 && (
          <button onClick={clearChat} style={{ background: "none", border: "none", color: TEAL, fontSize: 11, cursor: "pointer", textDecoration: "underline" }}>
            Clear chat
          </button>
        )}
      </div>

      <div style={{ flex: 1, marginBottom: 10 }}>
        {showWelcome && (
          <div style={{ padding: 16, background: "#fff", border: `1px solid ${LIGHT_TEAL}`, borderRadius: 8, marginBottom: 12 }}>
            <div style={{ fontSize: 14, color: "#444", lineHeight: 1.5 }}>
              Hi Daniel — I'm a DBT skills coach with access to your diary entries and your programme handouts. I can help you:
              <ul style={{ margin: "8px 0 0", paddingLeft: 20 }}>
                <li>Pick a skill to try based on what's been coming up</li>
                <li>Walk through a daily check-in</li>
                <li>Explain or remind you about any skill from your handouts</li>
              </ul>
              <div style={{ marginTop: 10, fontSize: 12, color: "#6b7c80" }}>
                Pick a quick prompt below or just type. Full handouts are in the <button onClick={onOpenMaterials} style={{ background: "none", border: "none", color: TEAL, textDecoration: "underline", cursor: "pointer", padding: 0, fontSize: 12 }}>Materials tab</button>.
              </div>
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <Message key={i} role={m.role} content={m.content} />
        ))}

        {chatLoading && (
          <div style={{ padding: 12, color: TEAL, fontSize: 13, fontStyle: "italic" }}>Thinking...</div>
        )}

        {chatError && (
          <div style={{ padding: 10, background: "#fff0f0", border: "1px solid #e5a0a0", borderRadius: 6, fontSize: 13, color: "#a04545", marginBottom: 8 }}>
            {chatError}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {showWelcome && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
          {QUICK_PROMPTS.map((p, i) => (
            <button
              key={i}
              onClick={() => sendMessage(p.text)}
              disabled={chatLoading}
              style={{
                padding: "8px 12px",
                background: "#fff",
                border: `1px solid ${MID_TEAL}`,
                borderRadius: 16,
                fontSize: 12,
                color: TEAL,
                fontWeight: 500,
                cursor: chatLoading ? "default" : "pointer",
                opacity: chatLoading ? 0.5 : 1,
              }}>
              {p.label}
            </button>
          ))}
        </div>
      )}

      <div style={{ position: "sticky", bottom: 0, background: "#fafbfb", paddingTop: 8, display: "flex", gap: 6 }}>
        <textarea
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              sendMessage();
            }
          }}
          rows={1}
          placeholder="Type a message..."
          disabled={chatLoading}
          style={{
            flex: 1, padding: 10,
            border: `1px solid ${MID_TEAL}`,
            borderRadius: 6, fontSize: 14,
            fontFamily: "inherit", resize: "none",
            boxSizing: "border-box",
            minHeight: 42, maxHeight: 120,
          }}
        />
        <button
          onClick={() => sendMessage()}
          disabled={chatLoading || !chatInput.trim()}
          style={{
            padding: "10px 18px",
            background: TEAL, color: "#fff",
            border: "none", borderRadius: 6,
            fontSize: 14, fontWeight: 600,
            cursor: (chatLoading || !chatInput.trim()) ? "default" : "pointer",
            opacity: (chatLoading || !chatInput.trim()) ? 0.5 : 1,
          }}>
          Send
        </button>
      </div>
    </div>
  );
}

function Message({ role, content }) {
  const isUser = role === "user";
  return (
    <div style={{ display: "flex", justifyContent: isUser ? "flex-end" : "flex-start", marginBottom: 10 }}>
      <div style={{
        maxWidth: "85%",
        padding: "10px 14px",
        background: isUser ? TEAL : "#fff",
        color: isUser ? "#fff" : "#1a1a1a",
        border: isUser ? "none" : `1px solid ${LIGHT_TEAL}`,
        borderRadius: 12,
        fontSize: 14,
        lineHeight: 1.5,
        whiteSpace: "pre-wrap",
        wordWrap: "break-word",
      }}>
        {content}
      </div>
    </div>
  );
}

// ============================================================================
// MATERIALS VIEW
// ============================================================================
function MaterialsView({ activeIdx, setActiveIdx }) {
  const active = DBT_MATERIALS[activeIdx];

  return (
    <div>
      <div style={{ fontSize: 12, color: "#6b7c80", marginBottom: 8 }}>Your DBT programme handouts</div>

      <div style={{ display: "flex", gap: 6, marginBottom: 14, overflowX: "auto", paddingBottom: 4 }}>
        {DBT_MATERIALS.map((m, i) => (
          <button
            key={i}
            onClick={() => setActiveIdx(i)}
            style={{
              padding: "6px 10px",
              background: i === activeIdx ? TEAL : "#fff",
              color: i === activeIdx ? "#fff" : TEAL,
              border: `1px solid ${i === activeIdx ? TEAL : MID_TEAL}`,
              borderRadius: 16,
              fontSize: 11,
              fontWeight: 500,
              cursor: "pointer",
              whiteSpace: "nowrap",
              flex: "0 0 auto",
            }}>
            {sectionShortLabel(m.title)}
          </button>
        ))}
      </div>

      <div style={{ background: "#fff", border: `1px solid ${LIGHT_TEAL}`, borderRadius: 8, padding: 16 }}>
        <h3 style={{ color: TEAL, fontSize: 15, margin: "0 0 12px", fontWeight: 700, lineHeight: 1.3 }}>{active.title}</h3>
        <pre style={{
          whiteSpace: "pre-wrap",
          wordWrap: "break-word",
          fontFamily: "system-ui, -apple-system, sans-serif",
          fontSize: 13,
          lineHeight: 1.55,
          color: "#1a1a1a",
          margin: 0,
        }}>{active.body}</pre>
      </div>

      <div style={{ marginTop: 16, fontSize: 11, color: "#6b7c80", fontStyle: "italic", lineHeight: 1.5 }}>
        Source: DBT Skills Training Handouts and Worksheets, Second Edition (Marsha M. Linehan, 2015). For personal reference only.
      </div>
    </div>
  );
}

function sectionShortLabel(title) {
  if (title.includes("Weeks 1-4")) return "Wk 1-4";
  if (title.includes("Week 5")) return "Wk 5: Acceptance";
  if (title.includes("Week 6")) return "Wk 6: Emotions";
  if (title.includes("Week 7")) return "Wk 7: Changing Emotions";
  if (title.includes("Week 8")) return "Wk 8: Vulnerability";
  if (title.includes("Why Bother")) return "Why Bother";
  if (title.includes("Model")) return "Emotion Model";
  if (title.includes("Sleep")) return "Sleep";
  if (title.includes("WEEK 1 HOMEWORK")) return "Wk 1 HW";
  if (title.includes("WEEK 2 HOMEWORK")) return "Wk 2 HW";
  if (title.includes("WEEK 3 HOMEWORK")) return "Wk 3 HW";
  if (title.includes("WEEK 4 HOMEWORK")) return "Wk 4 HW";
  return title.slice(0, 20);
}
