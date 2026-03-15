# Phase 2: Frontend Performance — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Optimize COWORK.ARMY frontend: decompose monolithic page.tsx, add React.memo/useMemo, optimize 3D render loop, add error boundaries and loading states.

**Architecture:** Split page.tsx (466 lines) into focused components. Add memoization to all 3D child components to prevent re-renders from 2s polling. Replace useFrame Date.now() throttle with useInterval hook. Add ErrorBoundary around Canvas.

**Tech Stack:** React 19, Next.js 15, Three.js/R3F, TypeScript strict

**Spec:** `docs/superpowers/specs/2026-03-15-cowork-army-optimization-design.md` — Phase 2

---

## File Structure

### New Files
| File | Responsibility |
|------|---------------|
| `components/cowork-army/AgentSidebar.tsx` | Left panel — agent list grouped by department |
| `components/cowork-army/EventPanel.tsx` | Right panel — event feed + autonomous controls |
| `components/cowork-army/TaskModal.tsx` | Task creation modal |
| `components/cowork-army/AgentModal.tsx` | Agent creation modal |
| `components/cowork-army/SettingsModal.tsx` | LLM provider/API key settings modal |
| `components/cowork-army/ErrorBoundary.tsx` | Error boundary for Canvas crash recovery |
| `hooks/useInterval.ts` | Frame-independent interval hook (replaces Date.now throttle) |

### Modified Files
| File | Changes |
|------|---------|
| `app/page.tsx` | Decompose from 466 → ~100 lines (layout shell + data fetching) |
| `components/cowork-army/CoworkOffice3D.tsx` | React.memo children, useInterval for collab detection |
| `components/cowork-army/AgentAvatar.tsx` | Wrap with React.memo |
| `components/cowork-army/characters/CharacterBuilder.tsx` | useMemo for geometries |
| `components/cowork-army/movement/MovementSystem.tsx` | Memoize path calculations |
| `lib/cowork-api.ts` | Add typed response for commanderDelegate |

---

## Chunk 1: Hooks & Utilities

### Task 1: Create useInterval Hook

**Files:**
- Create: `cowork-army/frontend/hooks/useInterval.ts`
- Test: `cowork-army/frontend/__tests__/useInterval.test.ts`

- [ ] **Step 1: Write the test**

```typescript
// cowork-army/frontend/__tests__/useInterval.test.ts
import { describe, it, expect, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useInterval } from '../hooks/useInterval'

describe('useInterval', () => {
  it('calls callback at specified interval', async () => {
    vi.useFakeTimers()
    const callback = vi.fn()
    renderHook(() => useInterval(callback, 500))

    expect(callback).not.toHaveBeenCalled()
    vi.advanceTimersByTime(500)
    expect(callback).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(500)
    expect(callback).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
  })

  it('does not call when delay is null', () => {
    vi.useFakeTimers()
    const callback = vi.fn()
    renderHook(() => useInterval(callback, null))
    vi.advanceTimersByTime(5000)
    expect(callback).not.toHaveBeenCalled()
    vi.useRealTimers()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd cowork-army/frontend && npx vitest run __tests__/useInterval.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write implementation**

```typescript
// cowork-army/frontend/hooks/useInterval.ts
import { useEffect, useRef } from 'react'

export function useInterval(callback: () => void, delay: number | null): void {
  const savedCallback = useRef(callback)

  useEffect(() => {
    savedCallback.current = callback
  }, [callback])

  useEffect(() => {
    if (delay === null) return
    const id = setInterval(() => savedCallback.current(), delay)
    return () => clearInterval(id)
  }, [delay])
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd cowork-army/frontend && npx vitest run __tests__/useInterval.test.ts`
Expected: 2 passed

- [ ] **Step 5: Commit**

```bash
git add cowork-army/frontend/hooks/useInterval.ts cowork-army/frontend/__tests__/useInterval.test.ts
git commit -m "feat: add useInterval hook for frame-independent intervals"
```

---

### Task 2: Create ErrorBoundary Component

**Files:**
- Create: `cowork-army/frontend/components/cowork-army/ErrorBoundary.tsx`

- [ ] **Step 1: Write implementation**

```tsx
// cowork-army/frontend/components/cowork-army/ErrorBoundary.tsx
"use client"
import { Component, ReactNode } from "react"

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? (
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "center",
          height: "100%", background: "#060710", color: "#ef4444",
          flexDirection: "column", gap: "1rem", padding: "2rem",
        }}>
          <p style={{ fontSize: "1.2rem", fontWeight: "bold" }}>3D Scene Error</p>
          <p style={{ color: "#94a3b8", fontSize: "0.9rem" }}>
            {this.state.error?.message ?? "Unknown error"}
          </p>
          <button
            onClick={() => this.setState({ hasError: false, error: null })}
            style={{
              padding: "0.5rem 1rem", background: "#1e293b", border: "1px solid #334155",
              color: "#e2e8f0", borderRadius: "0.5rem", cursor: "pointer",
            }}
          >
            Retry
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add cowork-army/frontend/components/cowork-army/ErrorBoundary.tsx
git commit -m "feat: add ErrorBoundary component for Canvas crash recovery"
```

---

## Chunk 2: Extract Modals from page.tsx

### Task 3: Extract TaskModal

**Files:**
- Create: `cowork-army/frontend/components/cowork-army/TaskModal.tsx`

- [ ] **Step 1: Read page.tsx lines 271-313 (TaskModal component)**

- [ ] **Step 2: Create TaskModal component**

```tsx
// cowork-army/frontend/components/cowork-army/TaskModal.tsx
"use client"
import { useState, memo } from "react"
import type { CoworkAgent } from "../../lib/cowork-api"
import { createCoworkTask } from "../../lib/cowork-api"

interface TaskModalProps {
  agents: CoworkAgent[]
  onClose: () => void
  onCreated: () => void
}

function TaskModalInner({ agents, onClose, onCreated }: TaskModalProps) {
  const [title, setTitle] = useState("")
  const [desc, setDesc] = useState("")
  const [agent, setAgent] = useState("")
  const [priority, setPriority] = useState("medium")

  const handleSubmit = async () => {
    if (!title.trim()) return
    await createCoworkTask(title, desc, agent || undefined, priority)
    onCreated()
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#0f1219] border border-[#1e293b] rounded-xl p-6 w-full max-w-md" onClick={e => e.stopPropagation()}>
        <h2 className="text-lg font-bold mb-4 text-amber-400">New Task</h2>
        <input className="w-full bg-[#1e293b] rounded px-3 py-2 mb-3 text-sm" placeholder="Task title…" value={title} onChange={e => setTitle(e.target.value)} />
        <textarea className="w-full bg-[#1e293b] rounded px-3 py-2 mb-3 text-sm h-20 resize-none" placeholder="Description…" value={desc} onChange={e => setDesc(e.target.value)} />
        <select className="w-full bg-[#1e293b] rounded px-3 py-2 mb-3 text-sm" value={agent} onChange={e => setAgent(e.target.value)}>
          <option value="">Auto-assign</option>
          {agents.map(a => <option key={a.id} value={a.id}>{a.icon} {a.name}</option>)}
        </select>
        <select className="w-full bg-[#1e293b] rounded px-3 py-2 mb-4 text-sm" value={priority} onChange={e => setPriority(e.target.value)}>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </select>
        <div className="flex gap-2">
          <button className="flex-1 bg-amber-500 text-black rounded py-2 text-sm font-bold hover:bg-amber-400" onClick={handleSubmit}>Create</button>
          <button className="flex-1 bg-[#1e293b] rounded py-2 text-sm hover:bg-[#334155]" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  )
}

const TaskModal = memo(TaskModalInner)
export default TaskModal
```

- [ ] **Step 3: Commit**

```bash
git add cowork-army/frontend/components/cowork-army/TaskModal.tsx
git commit -m "feat: extract TaskModal from page.tsx into separate component"
```

---

### Task 4: Extract SettingsModal

**Files:**
- Create: `cowork-army/frontend/components/cowork-army/SettingsModal.tsx`

- [ ] **Step 1: Read page.tsx lines 315-412 (SettingsModal)**

- [ ] **Step 2: Create SettingsModal component**

```tsx
// cowork-army/frontend/components/cowork-army/SettingsModal.tsx
"use client"
import { useState, useEffect, memo } from "react"
import { getApiKeyStatus, saveApiKey, setLlmProvider } from "../../lib/cowork-api"
import type { ApiKeyStatus } from "../../lib/cowork-api"

interface SettingsModalProps {
  onClose: () => void
}

function SettingsModalInner({ onClose }: SettingsModalProps) {
  const [keyStatus, setKeyStatus] = useState<ApiKeyStatus | null>(null)
  const [activeProvider, setActiveProvider] = useState("anthropic")
  const [anthropicKey, setAnthropicKey] = useState("")
  const [geminiKey, setGeminiKey] = useState("")
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState("")

  useEffect(() => {
    getApiKeyStatus()
      .then(s => {
        setKeyStatus(s)
        setActiveProvider(s.active_provider || "anthropic")
      })
      .catch(() => {})
  }, [])

  const handleProviderChange = async (p: string) => {
    setActiveProvider(p)
    try {
      await setLlmProvider(p)
      setMsg(`Provider → ${p}`)
    } catch { setMsg("Provider change failed") }
  }

  const handleSaveKey = async (provider: string) => {
    const key = provider === "anthropic" ? anthropicKey : geminiKey
    if (!key.trim()) return
    setSaving(true)
    try {
      await saveApiKey(key, provider)
      setMsg(`${provider} key saved!`)
      const s = await getApiKeyStatus()
      setKeyStatus(s)
    } catch { setMsg("Save failed") }
    setSaving(false)
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#0f1219] border border-[#1e293b] rounded-xl p-6 w-full max-w-lg" onClick={e => e.stopPropagation()}>
        <h2 className="text-lg font-bold mb-4 text-amber-400">⚙️ Settings</h2>

        <div className="mb-4">
          <label className="text-xs text-slate-400 mb-1 block">LLM Provider</label>
          <div className="flex gap-2">
            {["anthropic", "gemini"].map(p => (
              <button key={p} onClick={() => handleProviderChange(p)}
                className={`flex-1 rounded py-2 text-sm font-bold ${activeProvider === p ? "bg-amber-500 text-black" : "bg-[#1e293b] text-slate-300"}`}>
                {p === "anthropic" ? "🟣 Claude" : "🔵 Gemini"}
              </button>
            ))}
          </div>
        </div>

        {["anthropic", "gemini"].map(p => (
          <div key={p} className="mb-3">
            <label className="text-xs text-slate-400 mb-1 block">
              {p === "anthropic" ? "Anthropic" : "Gemini"} API Key
              {keyStatus && (p === "anthropic" ? keyStatus.anthropic?.set : keyStatus.gemini?.set) && (
                <span className="ml-2 text-green-400">✓ Set</span>
              )}
            </label>
            <div className="flex gap-2">
              <input type="password" className="flex-1 bg-[#1e293b] rounded px-3 py-2 text-sm"
                placeholder={`${p} API key…`}
                value={p === "anthropic" ? anthropicKey : geminiKey}
                onChange={e => p === "anthropic" ? setAnthropicKey(e.target.value) : setGeminiKey(e.target.value)} />
              <button className="bg-cyan-600 rounded px-4 py-2 text-sm font-bold hover:bg-cyan-500"
                onClick={() => handleSaveKey(p)} disabled={saving}>Save</button>
            </div>
          </div>
        ))}

        {msg && <p className="text-xs text-green-400 mt-2">{msg}</p>}

        <button className="w-full mt-4 bg-[#1e293b] rounded py-2 text-sm hover:bg-[#334155]" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}

const SettingsModal = memo(SettingsModalInner)
export default SettingsModal
```

- [ ] **Step 3: Commit**

```bash
git add cowork-army/frontend/components/cowork-army/SettingsModal.tsx
git commit -m "feat: extract SettingsModal from page.tsx into separate component"
```

---

### Task 5: Extract AgentModal

**Files:**
- Create: `cowork-army/frontend/components/cowork-army/AgentModal.tsx`

- [ ] **Step 1: Read page.tsx lines 414-466 (AgentModal)**

- [ ] **Step 2: Create AgentModal component**

```tsx
// cowork-army/frontend/components/cowork-army/AgentModal.tsx
"use client"
import { useState, memo } from "react"
import { createAgent } from "../../lib/cowork-api"

interface AgentModalProps {
  onClose: () => void
  onCreated: () => void
}

function AgentModalInner({ onClose, onCreated }: AgentModalProps) {
  const [agentId, setAgentId] = useState("")
  const [name, setName] = useState("")
  const [icon, setIcon] = useState("🤖")
  const [domain, setDomain] = useState("SOFTWARE")
  const [desc, setDesc] = useState("")
  const [skills, setSkills] = useState("")
  const [systemPrompt, setSystemPrompt] = useState("")

  const handleSubmit = async () => {
    if (!agentId.trim() || !name.trim()) return
    const cleanId = agentId.toLowerCase().replace(/[^a-z0-9-]/g, "-")
    await createAgent({
      id: cleanId, name, icon, domain,
      description: desc,
      skills: skills.split(",").map(s => s.trim()).filter(Boolean),
      system_prompt: systemPrompt,
    })
    onCreated()
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#0f1219] border border-[#1e293b] rounded-xl p-6 w-full max-w-md max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <h2 className="text-lg font-bold mb-4 text-amber-400">+ New Agent</h2>
        <input className="w-full bg-[#1e293b] rounded px-3 py-2 mb-2 text-sm" placeholder="agent-id (lowercase)" value={agentId} onChange={e => setAgentId(e.target.value)} />
        <input className="w-full bg-[#1e293b] rounded px-3 py-2 mb-2 text-sm" placeholder="Display name" value={name} onChange={e => setName(e.target.value)} />
        <div className="flex gap-2 mb-2">
          <input className="w-16 bg-[#1e293b] rounded px-3 py-2 text-sm text-center" placeholder="🤖" value={icon} onChange={e => setIcon(e.target.value)} />
          <select className="flex-1 bg-[#1e293b] rounded px-3 py-2 text-sm" value={domain} onChange={e => setDomain(e.target.value)}>
            {["TRADE", "MEDICAL", "HOTEL", "SOFTWARE"].map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        <input className="w-full bg-[#1e293b] rounded px-3 py-2 mb-2 text-sm" placeholder="Skills (comma separated)" value={skills} onChange={e => setSkills(e.target.value)} />
        <textarea className="w-full bg-[#1e293b] rounded px-3 py-2 mb-2 text-sm h-16 resize-none" placeholder="Description" value={desc} onChange={e => setDesc(e.target.value)} />
        <textarea className="w-full bg-[#1e293b] rounded px-3 py-2 mb-3 text-sm h-20 resize-none" placeholder="System prompt (optional)" value={systemPrompt} onChange={e => setSystemPrompt(e.target.value)} />
        <div className="flex gap-2">
          <button className="flex-1 bg-amber-500 text-black rounded py-2 text-sm font-bold hover:bg-amber-400" onClick={handleSubmit}>Create</button>
          <button className="flex-1 bg-[#1e293b] rounded py-2 text-sm hover:bg-[#334155]" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  )
}

const AgentModal = memo(AgentModalInner)
export default AgentModal
```

- [ ] **Step 3: Commit**

```bash
git add cowork-army/frontend/components/cowork-army/AgentModal.tsx
git commit -m "feat: extract AgentModal from page.tsx into separate component"
```

---

## Chunk 3: Extract Panels & Rewrite page.tsx

### Task 6: Extract AgentSidebar

**Files:**
- Create: `cowork-army/frontend/components/cowork-army/AgentSidebar.tsx`

- [ ] **Step 1: Read page.tsx left sidebar section (agent list by department)**

- [ ] **Step 2: Create AgentSidebar**

```tsx
// cowork-army/frontend/components/cowork-army/AgentSidebar.tsx
"use client"
import { memo, useMemo } from "react"
import type { CoworkAgent, AgentStatus } from "../../lib/cowork-api"
import { spawnAgent, killAgent, deleteAgent } from "../../lib/cowork-api"
import { AGENT_DEPARTMENT, DEPT_COLORS } from "./scene-constants"

interface AgentSidebarProps {
  agents: CoworkAgent[]
  statuses: Record<string, AgentStatus>
  selected: string | null
  onSelect: (id: string | null) => void
  onRefresh: () => void
}

const DEPARTMENTS = ["TRADE", "MEDICAL", "HOTEL", "SOFTWARE"] as const

function AgentSidebarInner({ agents, statuses, selected, onSelect, onRefresh }: AgentSidebarProps) {
  const baseAgents = useMemo(() => agents.filter(a => a.is_base), [agents])
  const dynamicAgents = useMemo(() => agents.filter(a => !a.is_base), [agents])

  const agentsByDept = useMemo(() => {
    const map: Record<string, CoworkAgent[]> = {}
    for (const dept of DEPARTMENTS) map[dept] = []
    for (const a of baseAgents) {
      const dept = AGENT_DEPARTMENT[a.id] || "SOFTWARE"
      if (map[dept]) map[dept].push(a)
    }
    return map
  }, [baseAgents])

  const handleSpawn = async (id: string) => {
    await spawnAgent(id, "Manual spawn from dashboard")
    onRefresh()
  }

  const handleKill = async (id: string) => {
    await killAgent(id)
    onRefresh()
  }

  const handleDelete = async (id: string) => {
    await deleteAgent(id)
    onRefresh()
  }

  const statusDot = (id: string) => {
    const s = statuses[id]
    if (!s) return "bg-slate-600"
    if (s.status === "working" || s.status === "coding") return "bg-green-400 animate-pulse"
    if (s.status === "thinking") return "bg-purple-400 animate-pulse"
    if (s.status === "error") return "bg-red-400"
    return "bg-slate-500"
  }

  return (
    <div className="w-64 bg-[#0a0e17] border-r border-[#1e293b] overflow-y-auto flex-shrink-0">
      <div className="p-3">
        <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Agents</h2>

        {DEPARTMENTS.map(dept => (
          <div key={dept} className="mb-3">
            <h3 className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: DEPT_COLORS[dept.toLowerCase() as keyof typeof DEPT_COLORS] }}>
              {dept}
            </h3>
            {(agentsByDept[dept] || []).map(a => (
              <div key={a.id}
                className={`flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer text-xs hover:bg-[#1e293b] ${selected === a.id ? "bg-[#1e293b]" : ""}`}
                onClick={() => onSelect(selected === a.id ? null : a.id)}>
                <span className={`w-2 h-2 rounded-full ${statusDot(a.id)}`} />
                <span>{a.icon}</span>
                <span className="flex-1 truncate">{a.name}</span>
                {statuses[a.id]?.status === "working" ? (
                  <button className="text-red-400 hover:text-red-300 text-[10px]" onClick={e => { e.stopPropagation(); handleKill(a.id) }}>■</button>
                ) : (
                  <button className="text-green-400 hover:text-green-300 text-[10px]" onClick={e => { e.stopPropagation(); handleSpawn(a.id) }}>▶</button>
                )}
              </div>
            ))}
          </div>
        ))}

        {dynamicAgents.length > 0 && (
          <div className="mt-4">
            <h3 className="text-[10px] font-bold uppercase tracking-widest mb-1 text-cyan-400">Dynamic Agents</h3>
            {dynamicAgents.map(a => (
              <div key={a.id}
                className={`flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer text-xs hover:bg-[#1e293b] ${selected === a.id ? "bg-[#1e293b]" : ""}`}
                onClick={() => onSelect(selected === a.id ? null : a.id)}>
                <span className={`w-2 h-2 rounded-full ${statusDot(a.id)}`} />
                <span>{a.icon}</span>
                <span className="flex-1 truncate">{a.name}</span>
                <button className="text-red-400 hover:text-red-300 text-[10px]" onClick={e => { e.stopPropagation(); handleDelete(a.id) }}>✕</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

const AgentSidebar = memo(AgentSidebarInner)
export default AgentSidebar
```

- [ ] **Step 3: Commit**

```bash
git add cowork-army/frontend/components/cowork-army/AgentSidebar.tsx
git commit -m "feat: extract AgentSidebar from page.tsx"
```

---

### Task 7: Extract EventPanel

**Files:**
- Create: `cowork-army/frontend/components/cowork-army/EventPanel.tsx`

- [ ] **Step 1: Create EventPanel**

```tsx
// cowork-army/frontend/components/cowork-army/EventPanel.tsx
"use client"
import { memo, useMemo } from "react"
import type { AutonomousEvent, AutonomousStatus, ServerInfo } from "../../lib/cowork-api"
import { startAutonomousLoop, stopAutonomousLoop } from "../../lib/cowork-api"

interface EventPanelProps {
  events: AutonomousEvent[]
  autoStatus: AutonomousStatus | null
  info: ServerInfo | null
  onRefresh: () => void
}

function EventPanelInner({ events, autoStatus, info, onRefresh }: EventPanelProps) {
  const recentEvents = useMemo(() => events.slice(0, 50), [events])

  const handleToggleAuto = async () => {
    if (autoStatus?.running) {
      await stopAutonomousLoop()
    } else {
      await startAutonomousLoop()
    }
    onRefresh()
  }

  return (
    <div className="w-72 bg-[#0a0e17] border-l border-[#1e293b] overflow-y-auto flex-shrink-0 flex flex-col">
      <div className="p-3 border-b border-[#1e293b]">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Events</h2>
          <button
            className={`px-3 py-1 rounded text-xs font-bold ${autoStatus?.running ? "bg-red-500/20 text-red-400 hover:bg-red-500/30" : "bg-green-500/20 text-green-400 hover:bg-green-500/30"}`}
            onClick={handleToggleAuto}>
            {autoStatus?.running ? "⏹ Stop" : "▶ Auto"}
          </button>
        </div>
        {autoStatus && (
          <div className="text-[10px] text-slate-500">
            Ticks: {autoStatus.tick_count} | Events: {autoStatus.total_events}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {recentEvents.map((ev, i) => (
          <div key={`${ev.timestamp}-${i}`} className="mb-2 text-xs">
            <span className="text-slate-500">{new Date(ev.timestamp).toLocaleTimeString()}</span>
            {ev.agent_id && <span className="ml-1 text-cyan-400">[{ev.agent_id}]</span>}
            <p className="text-slate-300 mt-0.5">{ev.message}</p>
          </div>
        ))}
      </div>

      {info && (
        <div className="p-3 border-t border-[#1e293b] text-[10px] text-slate-500">
          {info.name} v{info.version} | {info.agents} agents
        </div>
      )}
    </div>
  )
}

const EventPanel = memo(EventPanelInner)
export default EventPanel
```

- [ ] **Step 2: Commit**

```bash
git add cowork-army/frontend/components/cowork-army/EventPanel.tsx
git commit -m "feat: extract EventPanel from page.tsx"
```

---

### Task 8: Rewrite page.tsx as Thin Shell

**Files:**
- Modify: `cowork-army/frontend/app/page.tsx`

- [ ] **Step 1: Read current page.tsx fully**

- [ ] **Step 2: Rewrite page.tsx to import extracted components**

The new page.tsx should:
1. Keep all state variables and `fetchAll()` data fetching
2. Import and render extracted components
3. Remove all inline component definitions (TaskModal, SettingsModal, AgentModal, Stat)
4. Keep the layout structure (header + 3-panel)
5. Wrap CoworkOffice3D in ErrorBoundary
6. Target ~120 lines

Key imports to add:
```tsx
import AgentSidebar from "../components/cowork-army/AgentSidebar"
import EventPanel from "../components/cowork-army/EventPanel"
import TaskModal from "../components/cowork-army/TaskModal"
import AgentModal from "../components/cowork-army/AgentModal"
import SettingsModal from "../components/cowork-army/SettingsModal"
import ErrorBoundary from "../components/cowork-army/ErrorBoundary"
```

Replace the left sidebar JSX with:
```tsx
<AgentSidebar agents={agents} statuses={statuses} selected={selected} onSelect={setSelected} onRefresh={fetchAll} />
```

Replace the right panel JSX with:
```tsx
<EventPanel events={events} autoStatus={autoStatus} info={info} onRefresh={fetchAll} />
```

Replace modals with:
```tsx
{showTaskModal && <TaskModal agents={agents} onClose={() => setShowTaskModal(false)} onCreated={fetchAll} />}
{showAgentModal && <AgentModal onClose={() => setShowAgentModal(false)} onCreated={fetchAll} />}
{showSettingsModal && <SettingsModal onClose={() => setShowSettingsModal(false)} />}
```

Wrap the 3D canvas:
```tsx
<ErrorBoundary>
  <CoworkOffice3D agents={agents} statuses={statuses} events={events} />
</ErrorBoundary>
```

- [ ] **Step 3: Verify the app compiles**

Run: `cd cowork-army/frontend && npx next build 2>&1 | tail -20`
Check for compilation errors. Fix any import issues.

- [ ] **Step 4: Commit**

```bash
git add cowork-army/frontend/app/page.tsx
git commit -m "refactor: decompose page.tsx into focused components (466 → ~120 lines)"
```

---

## Chunk 4: Error Handling, Loading States & Polling

### Task 9: Add useCallback to page.tsx Handler Props

**Files:**
- Modify: `cowork-army/frontend/app/page.tsx`

- [ ] **Step 1: Wrap all callback props with useCallback**

In the rewritten page.tsx, wrap all handler functions passed to child components:

```tsx
import { useState, useEffect, useCallback } from "react"

// Already wrapped:
const fetchAll = useCallback(async () => { ... }, [])

// Wrap modal toggles:
const handleSelectAgent = useCallback((id: string | null) => setSelected(id), [])
const handleCloseTask = useCallback(() => setShowTaskModal(false), [])
const handleCloseAgent = useCallback(() => setShowAgentModal(false), [])
const handleCloseSettings = useCallback(() => setShowSettingsModal(false), [])

// Use in JSX:
<AgentSidebar agents={agents} statuses={statuses} selected={selected} onSelect={handleSelectAgent} onRefresh={fetchAll} />
<EventPanel events={events} autoStatus={autoStatus} info={info} onRefresh={fetchAll} />
{showTaskModal && <TaskModal agents={agents} onClose={handleCloseTask} onCreated={fetchAll} />}
{showAgentModal && <AgentModal onClose={handleCloseAgent} onCreated={fetchAll} />}
{showSettingsModal && <SettingsModal onClose={handleCloseSettings} />}
```

- [ ] **Step 2: Commit**

```bash
git add cowork-army/frontend/app/page.tsx
git commit -m "perf: wrap all handler props with useCallback to prevent re-renders"
```

---

### Task 10: Add Polling Error Handling with Backoff

**Files:**
- Modify: `cowork-army/frontend/app/page.tsx`

- [ ] **Step 1: Add failure tracking and exponential backoff to polling**

```tsx
// Add state for tracking failures:
const [pollInterval, setPollInterval] = useState(2000)
const failCountRef = useRef(0)

const fetchAll = useCallback(async () => {
  try {
    const [a, s, ev, as] = await Promise.all([
      getCoworkAgents(), getAgentStatuses(),
      getAutonomousEvents(), getAutonomousStatus(),
    ])
    setAgents(a); setStatuses(s); setEvents(ev); setAutoStatus(as)
    setError("")
    // Reset backoff on success
    if (failCountRef.current > 0) {
      failCountRef.current = 0
      setPollInterval(2000)
    }
  } catch (e) {
    failCountRef.current += 1
    if (failCountRef.current >= 3) {
      setError("Connection lost — retrying with backoff...")
      setPollInterval(Math.min(2000 * Math.pow(2, failCountRef.current - 3), 30000))
    }
  }
}, [])

// Use dynamic interval:
useEffect(() => {
  fetchAll()
  const id = setInterval(fetchAll, pollInterval)
  return () => clearInterval(id)
}, [fetchAll, pollInterval])
```

- [ ] **Step 2: Commit**

```bash
git add cowork-army/frontend/app/page.tsx
git commit -m "feat: add exponential backoff for polling errors"
```

---

### Task 11: Add Loading Skeletons

**Files:**
- Modify: `cowork-army/frontend/components/cowork-army/AgentSidebar.tsx`
- Modify: `cowork-army/frontend/components/cowork-army/EventPanel.tsx`

- [ ] **Step 1: Add loading state to AgentSidebar**

Add a `loading` prop and show skeleton when true:

```tsx
interface AgentSidebarProps {
  agents: CoworkAgent[]
  statuses: Record<string, AgentStatus>
  selected: string | null
  onSelect: (id: string | null) => void
  onRefresh: () => void
  loading?: boolean
}

// At start of render:
if (loading) {
  return (
    <div className="w-64 bg-[#0a0e17] border-r border-[#1e293b] p-3">
      <div className="h-3 bg-[#1e293b] rounded w-20 mb-4 animate-pulse" />
      {[...Array(8)].map((_, i) => (
        <div key={i} className="flex items-center gap-2 px-2 py-1.5 mb-1">
          <div className="w-2 h-2 rounded-full bg-[#1e293b] animate-pulse" />
          <div className="h-3 bg-[#1e293b] rounded flex-1 animate-pulse" />
        </div>
      ))}
    </div>
  )
}
```

- [ ] **Step 2: Add loading state to EventPanel**

Same pattern — show skeleton placeholders when `loading` prop is true:

```tsx
interface EventPanelProps {
  events: AutonomousEvent[]
  autoStatus: AutonomousStatus | null
  info: ServerInfo | null
  onRefresh: () => void
  loading?: boolean
}

if (loading) {
  return (
    <div className="w-72 bg-[#0a0e17] border-l border-[#1e293b] p-3">
      <div className="h-3 bg-[#1e293b] rounded w-16 mb-4 animate-pulse" />
      {[...Array(6)].map((_, i) => (
        <div key={i} className="mb-3">
          <div className="h-2 bg-[#1e293b] rounded w-24 mb-1 animate-pulse" />
          <div className="h-3 bg-[#1e293b] rounded w-full animate-pulse" />
        </div>
      ))}
    </div>
  )
}
```

- [ ] **Step 3: Pass loading prop from page.tsx**

```tsx
const [loading, setLoading] = useState(true)

// In fetchAll, after first successful load:
setLoading(false)

// In JSX:
<AgentSidebar ... loading={loading} />
<EventPanel ... loading={loading} />
```

- [ ] **Step 4: Commit**

```bash
git add cowork-army/frontend/components/cowork-army/AgentSidebar.tsx cowork-army/frontend/components/cowork-army/EventPanel.tsx cowork-army/frontend/app/page.tsx
git commit -m "feat: add loading skeletons for agent sidebar and event panel"
```

---

### Task 12: Add Suspense Fallback for CoworkOffice3D

**Files:**
- Modify: `cowork-army/frontend/app/page.tsx`

- [ ] **Step 1: Verify dynamic import has Suspense fallback**

In page.tsx, the CoworkOffice3D dynamic import should have a loading fallback:

```tsx
import dynamic from "next/dynamic"
import { Suspense } from "react"

const CoworkOffice3D = dynamic(
  () => import("../components/cowork-army/CoworkOffice3D"),
  {
    ssr: false,
    loading: () => (
      <div className="flex-1 flex items-center justify-center bg-[#060710]">
        <div className="text-slate-500 text-sm animate-pulse">Loading 3D Scene...</div>
      </div>
    ),
  }
)
```

- [ ] **Step 2: Commit**

```bash
git add cowork-army/frontend/app/page.tsx
git commit -m "feat: add Suspense loading fallback for CoworkOffice3D"
```

---

## Chunk 5: 3D Performance Optimization

### Task 13: Add React.memo to 3D Child Components

**Files:**
- Modify: `cowork-army/frontend/components/cowork-army/AgentAvatar.tsx`
- Modify: `cowork-army/frontend/components/cowork-army/CoworkOffice3D.tsx`

- [ ] **Step 1: Wrap AgentAvatar with React.memo**

In `AgentAvatar.tsx`, change the export:
```tsx
// BEFORE:
export default function AgentAvatar({ ... }) { ... }

// AFTER:
function AgentAvatar({ ... }: AgentAvatarProps) { ... }
export default memo(AgentAvatar)
```

Add `import { memo } from "react"` to imports.

- [ ] **Step 2: Wrap internal components in CoworkOffice3D with memo**

In `CoworkOffice3D.tsx`:

Wrap `StatusLED`, `AgentNode`, `ZoneBorder`, `CenterHologram`, `DynamicAgentZone` with `React.memo`:

```tsx
const StatusLED = memo(function StatusLED({ ... }) { ... })
const AgentNode = memo(function AgentNode({ ... }) { ... })
const ZoneBorder = memo(function ZoneBorder({ ... }) { ... })
const CenterHologram = memo(function CenterHologram() { ... })
const DynamicAgentZone = memo(function DynamicAgentZone({ ... }) { ... })
```

- [ ] **Step 3: Commit**

```bash
git add cowork-army/frontend/components/cowork-army/AgentAvatar.tsx cowork-army/frontend/components/cowork-army/CoworkOffice3D.tsx
git commit -m "perf: add React.memo to all 3D child components"
```

---

### Task 14: Replace useFrame Throttle with useInterval

**Files:**
- Modify: `cowork-army/frontend/components/cowork-army/CoworkOffice3D.tsx`

- [ ] **Step 1: Read current collaboration detection in InnerScene**

Find the `useFrame` block that uses `Date.now()` for 500ms throttle.

- [ ] **Step 2: Replace with useInterval**

```tsx
// BEFORE (inside InnerScene):
const lastCollabCheck = useRef(0)
useFrame(() => {
  const now = Date.now()
  if (now - lastCollabCheck.current < 500) return
  lastCollabCheck.current = now
  // ... collaboration detection ...
})

// AFTER:
import { useInterval } from "../../hooks/useInterval"
// Remove the useFrame block for collab detection
// Add useInterval:
useInterval(() => {
  const now = Date.now()
  const detected = detectCollaborations(events, collaborations, agentTiers, now)
  setCollaborations(detected)
}, 500)
```

- [ ] **Step 3: Commit**

```bash
git add cowork-army/frontend/components/cowork-army/CoworkOffice3D.tsx
git commit -m "perf: replace useFrame Date.now() throttle with useInterval for collab detection"
```

---

### Task 15: Memoize latestMessages and CharacterBuilder Geometries

**Files:**
- Modify: `cowork-army/frontend/components/cowork-army/CoworkOffice3D.tsx`
- Modify: `cowork-army/frontend/components/cowork-army/characters/CharacterBuilder.tsx`

- [ ] **Step 1: Memoize latestMessages in InnerScene**

Find where `latestMessages` is computed from events and wrap in `useMemo`:
```tsx
const latestMessages = useMemo(() => {
  const map: Record<string, string> = {}
  for (const ev of events) {
    if (ev.agent_id && !map[ev.agent_id]) {
      map[ev.agent_id] = ev.message
    }
  }
  return map
}, [events])
```

- [ ] **Step 2: Memoize geometry creation in CharacterBuilder**

In `CharacterBuilder.tsx`, wrap head/body render functions in `useMemo`:
```tsx
const headGeometry = useMemo(() => {
  // Return the geometry based on characterDef.headShape
  // ... existing renderHead logic ...
}, [characterDef.headShape])

const bodyGeometry = useMemo(() => {
  // Return the geometry based on characterDef.bodyShape
  // ... existing renderBody logic ...
}, [characterDef.bodyShape])
```

- [ ] **Step 3: Commit**

```bash
git add cowork-army/frontend/components/cowork-army/CoworkOffice3D.tsx cowork-army/frontend/components/cowork-army/characters/CharacterBuilder.tsx
git commit -m "perf: memoize latestMessages and CharacterBuilder geometries"
```

---

### Task 16: Add React.memo to Department Components + Path Memoization

**Files:**
- Modify: `cowork-army/frontend/components/cowork-army/departments/TradeDepartment.tsx`
- Modify: `cowork-army/frontend/components/cowork-army/departments/MedicalDepartment.tsx`
- Modify: `cowork-army/frontend/components/cowork-army/departments/HotelDepartment.tsx`
- Modify: `cowork-army/frontend/components/cowork-army/departments/SoftwareDepartment.tsx`
- Modify: `cowork-army/frontend/components/cowork-army/departments/CargoHub.tsx`
- Modify: `cowork-army/frontend/components/cowork-army/movement/MovementSystem.tsx`

- [ ] **Step 1: Wrap all 5 department components with React.memo**

For each department file, add `import { memo } from "react"` and wrap the export:

```tsx
// Example for TradeDepartment.tsx:
// BEFORE:
export default function TradeDepartment() { ... }
// AFTER:
function TradeDepartment() { ... }
export default memo(TradeDepartment)
```

Do the same for MedicalDepartment, HotelDepartment, SoftwareDepartment, CargoHub.

- [ ] **Step 2: Memoize path calculations in MovementSystem.tsx**

In `MovementSystem.tsx`, read the current code. Wrap path calculation results in `useRef` cache to avoid recalculating when agent is idle:

```tsx
// Add a path cache ref:
const pathCacheRef = useRef<Record<string, { forward: THREE.Vector3[], return: THREE.Vector3[] }>>({})

// In the collaboration detection section, only compute path if not cached:
const cacheKey = `${walker}-${stayer}`
if (!pathCacheRef.current[cacheKey]) {
  pathCacheRef.current[cacheKey] = {
    forward: calculatePath(walkerPos, stayerPos),
    return: calculatePath(stayerPos, walkerPos),
  }
}
state.pathForward = pathCacheRef.current[cacheKey].forward
```

Clear cache entry when collaboration expires:
```tsx
// In expiration check:
delete pathCacheRef.current[`${expired.agentB}-${expired.agentA}`]
```

- [ ] **Step 3: Commit**

```bash
git add cowork-army/frontend/components/cowork-army/departments/ cowork-army/frontend/components/cowork-army/movement/MovementSystem.tsx
git commit -m "perf: add React.memo to department components and memoize path calculations"
```

---

### Task 17: Add Status Constants

**Files:**
- Modify: `cowork-army/frontend/components/cowork-army/scene-constants.ts`

- [ ] **Step 1: Add status constants to replace magic strings**

```typescript
// Add to scene-constants.ts:
export const AGENT_STATUS = {
  IDLE: "idle",
  WORKING: "working",
  THINKING: "thinking",
  CODING: "coding",
  SEARCHING: "searching",
  PLANNING: "planning",
  DELIVERING: "delivering",
  ERROR: "error",
  DONE: "done",
} as const

export type AgentStatusType = typeof AGENT_STATUS[keyof typeof AGENT_STATUS]
```

- [ ] **Step 2: Update AgentAvatar.tsx to use AGENT_STATUS constants**

In `AgentAvatar.tsx`, replace magic strings in the useFrame handler:

```tsx
import { AGENT_STATUS } from "./scene-constants"

// BEFORE:
if (effectiveStatus === "working" || effectiveStatus === "searching") { ... }
// AFTER:
if (effectiveStatus === AGENT_STATUS.WORKING || effectiveStatus === AGENT_STATUS.SEARCHING) { ... }
```

Apply the same pattern to all status checks in the file.

- [ ] **Step 3: Commit**

```bash
git add cowork-army/frontend/components/cowork-army/scene-constants.ts cowork-army/frontend/components/cowork-army/AgentAvatar.tsx
git commit -m "refactor: add AGENT_STATUS constants and use in AgentAvatar"
```

---

### Task 18: Final Build Verification

- [ ] **Step 1: Run the build**

Run: `cd cowork-army/frontend && npx next build 2>&1 | tail -30`
Expected: Build succeeds with no errors

- [ ] **Step 2: Run all frontend tests**

Run: `cd cowork-army/frontend && npx vitest run 2>&1 | tail -20`
Expected: All tests pass

- [ ] **Step 3: Verify page.tsx line count**

Run: `wc -l cowork-army/frontend/app/page.tsx`
Expected: ~100-150 lines (down from 466)

- [ ] **Step 4: Commit if any fixes needed**

```bash
git add cowork-army/frontend/
git commit -m "chore: phase 2 frontend performance complete"
```
