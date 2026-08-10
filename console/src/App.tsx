import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { dueReview, todayISO, uid } from './lib/dates'
import {
  downloadBackup,
  getSavedAt,
  importBackupFile,
  loadState,
  resetState,
  restoreSnapshot,
  saveState,
} from './lib/storage'
import type {
  AppState,
  Cause,
  ErrorItem,
  PracticeLog,
  Progress,
  RoundPhase,
  ScoreRow,
  TabId,
} from './types'
import { ClassicsPanel } from './panels/ClassicsPanel'
import { NotesSidebar } from './panels/NotesSidebar'
import './App.css'

const TABS: { id: TabId; label: string }[] = [
  { id: 'today', label: '今日' },
  { id: 'progress', label: '进度' },
  { id: 'modules', label: '模块' },
  { id: 'classics', label: '默写' },
  { id: 'errors', label: '错题' },
  { id: 'scores', label: '成绩' },
  { id: 'launch', label: '启动日' },
  { id: 'resources', label: '资源' },
]

const PHASE_LABEL: Record<RoundPhase, string> = {
  r1: '一轮筑基（至2027-01）',
  winter: '寒假衔接',
  r2: '二轮专题',
  r3: '三轮模考',
  r4: '四轮冲刺',
}

const CAUSE_LABEL: Record<Cause, string> = {
  K: '概念缺口',
  R: '审题偏差',
  M: '方法不会',
  C: '计算/粗心',
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState())
  const [tab, setTab] = useState<TabId>('today')
  const [savedHint, setSavedHint] = useState(() => getSavedAt())
  const importRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    saveState(state)
    setSavedHint(getSavedAt())
  }, [state])

  const studyBlocks = state.schedule.filter((b) => b.kind === 'study')
  const doneStudy = studyBlocks.filter((b) => state.day.completedBlockIds.includes(b.id)).length
  const dueErrors = useMemo(() => {
    const t = todayISO()
    return state.errors.filter((e) => {
      if (e.archived) return false
      const due = dueReview(e.date, t)
      return (due.d1 && !e.reviews.d1) || (due.d3 && !e.reviews.d3) || (due.d7 && !e.reviews.d7)
    })
  }, [state.errors])

  function patch(p: Partial<AppState> | ((s: AppState) => AppState)) {
    setState((s) => (typeof p === 'function' ? p(s) : { ...s, ...p }))
  }

  return (
    <div className="shell">
      <div className="app">
      <header className="top">
        <div>
          <p className="eyebrow">山西 · 3+1+2 · 物化生</p>
          <h1>备考控制台</h1>
          <p className="sub">
            {state.profile.scoreNow} → {state.profile.scoreGoal} · 最弱 {state.profile.weakest} · {state.day.date}
          </p>
        </div>
        <div className="top-stats">
          <Stat label="今日学习块" value={`${doneStudy}/${studyBlocks.length}`} />
          <Stat label="到期回访" value={String(dueErrors.length)} warn={dueErrors.length > 0} />
          <Stat
            label="模块过关"
            value={`${state.modules.filter((m) => m.status === 'done').length}/${state.modules.length}`}
          />
          <Stat
            label="月里程碑"
            value={`${state.milestones.filter((m) => m.done).length}/${state.milestones.length}`}
          />
        </div>
      </header>

      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'tab on' : 'tab'} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>

      <main className="main">
        {tab === 'today' && <TodayPanel state={state} setState={setState} dueErrors={dueErrors} />}
        {tab === 'progress' && <ProgressPanel state={state} patch={patch} />}
        {tab === 'modules' && <ModulesPanel state={state} patch={patch} />}
        {tab === 'classics' && <ClassicsPanel state={state} patch={patch} />}
        {tab === 'errors' && <ErrorsPanel state={state} setState={setState} dueErrors={dueErrors} />}
        {tab === 'scores' && <ScoresPanel state={state} setState={setState} />}
        {tab === 'launch' && <LaunchPanel state={state} setState={setState} />}
        {tab === 'resources' && <ResourcesPanel state={state} setState={setState} />}
      </main>

      <footer className="foot">
        <div className="foot-actions">
          <button
            type="button"
            className="ghost"
            onClick={() => {
              downloadBackup(state)
              alert('已下载备份 JSON。请放到仓库 user-data/ 目录长期保存。')
            }}
          >
            导出备份
          </button>
          <button type="button" className="ghost" onClick={() => importRef.current?.click()}>
            导入备份
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              if (!confirm(`用「${file.name}」覆盖当前进度？建议先再点一次导出备份。`)) return
              try {
                const next = await importBackupFile(file)
                setState(next)
                alert('导入成功。')
              } catch (err) {
                alert(`导入失败：${err instanceof Error ? err.message : String(err)}`)
              }
            }}
          />
          <button
            type="button"
            className="ghost"
            onClick={() => {
              if (!confirm('从浏览器快照恢复（优先「重置前」副本）？会覆盖当前页面数据。')) return
              const next = restoreSnapshot()
              if (!next) {
                alert('没有可用快照。')
                return
              }
              setState(next)
              alert('已从快照恢复。')
            }}
          >
            从快照恢复
          </button>
          <button
            type="button"
            className="ghost danger"
            onClick={() => {
              if (!confirm('重置为初始种子？当前进度会先写入浏览器快照，但仍建议先「导出备份」。')) return
              if (!confirm('再次确认：真的要清空进度吗？')) return
              setState(resetState())
            }}
          >
            重置数据
          </button>
        </div>
        <span className="foot-note">
          进度在浏览器 localStorage；改代码不会自动删。换浏览器/清缓存会丢——请定期导出到{' '}
          <code>user-data/</code>
          {savedHint ? ` · 最近保存 ${savedHint.slice(0, 19).replace('T', ' ')}` : ''}
        </span>
      </footer>
      </div>

      <NotesSidebar
        value={state.scratchpad ?? ''}
        savedNotes={state.savedNotes ?? []}
        onChange={(scratchpad) => patch({ scratchpad })}
        onSaveNotes={(savedNotes) => patch({ savedNotes })}
      />
    </div>
  )
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className={warn ? 'stat warn' : 'stat'}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function TodayPanel({
  state,
  setState,
  dueErrors,
}: {
  state: AppState
  setState: Dispatch<SetStateAction<AppState>>
  dueErrors: ErrorItem[]
}) {
  const [timerId, setTimerId] = useState<string | null>(null)
  const [left, setLeft] = useState(0)

  useEffect(() => {
    if (!timerId || left <= 0) return
    const t = setInterval(() => setLeft((x) => x - 1), 1000)
    return () => clearInterval(t)
  }, [timerId, left])

  function toggle(id: string) {
    setState((s) => {
      const has = s.day.completedBlockIds.includes(id)
      return {
        ...s,
        day: {
          ...s.day,
          completedBlockIds: has
            ? s.day.completedBlockIds.filter((x) => x !== id)
            : [...s.day.completedBlockIds, id],
        },
      }
    })
  }

  function startTimer(id: string, minutes: number) {
    setTimerId(id)
    setLeft(minutes * 60)
  }

  return (
    <div className="grid-2">
      <section className="panel">
        <h2>今日课表</h2>
        <p className="hint">点左侧勾完成；点「计时」开始本块倒计时。</p>
        <ul className="block-list">
          {state.schedule.map((b) => {
            const done = state.day.completedBlockIds.includes(b.id)
            const active = timerId === b.id
            return (
              <li key={b.id} className={`block ${b.kind} ${done ? 'done' : ''} ${active ? 'active' : ''}`}>
                <button className="check" onClick={() => toggle(b.id)} aria-label="完成">
                  {done ? '✓' : ''}
                </button>
                <div className="block-body">
                  <div className="block-top">
                    <strong>
                      {b.start}–{b.end} · {b.title}
                    </strong>
                    <span className="mins">{b.minutes}′</span>
                  </div>
                  {b.tip && <p>{b.tip}</p>}
                  {b.subject && state.activeModules[b.subject] && (
                    <p className="mod">主线模块：{state.activeModules[b.subject]}</p>
                  )}
                </div>
                {b.kind === 'study' && (
                  <button className="mini" onClick={() => startTimer(b.id, b.minutes)}>
                    {active ? fmt(left) : '计时'}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      <div className="stack">
        <section className="panel">
          <h2>今日到期回访</h2>
          {dueErrors.length === 0 ? (
            <p className="hint">暂无到期错题。做错题后会按 1/3/7 出现在这里。</p>
          ) : (
            <ul className="simple">
              {dueErrors.map((e) => (
                <li key={e.id}>
                  <strong>{e.subject}</strong> · {e.summary} · {CAUSE_LABEL[e.cause]}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>复盘</h2>
          <label className="field">
            完成度 1–5
            <input
              type="number"
              min={1}
              max={5}
              value={state.day.rating || ''}
              onChange={(e) =>
                setState((s) => ({
                  ...s,
                  day: { ...s.day, rating: Number(e.target.value) || 0 },
                }))
              }
            />
          </label>
          <label className="field">
            三问记录
            <textarea
              rows={6}
              placeholder={'1. 卡在哪一块\n2. 模块/错题情况\n3. 明日回访与唯一最重要的事'}
              value={state.day.reflection}
              onChange={(e) =>
                setState((s) => ({
                  ...s,
                  day: { ...s.day, reflection: e.target.value },
                }))
              }
            />
          </label>
        </section>
      </div>
    </div>
  )
}

function ProgressPanel({
  state,
  patch,
}: {
  state: AppState
  patch: (p: Partial<AppState> | ((s: AppState) => AppState)) => void
}) {
  const [weekNote, setWeekNote] = useState('')
  const [weekHighlight, setWeekHighlight] = useState('')

  const bySubject = useMemo(() => {
    const subjects = [...new Set(state.modules.map((m) => m.subject))]
    return subjects.map((sub) => {
      const list = state.modules.filter((m) => m.subject === sub)
      const a = list.filter((m) => m.group === 'A')
      const done = list.filter((m) => m.status === 'done').length
      const aDone = a.filter((m) => m.status === 'done').length
      return { sub, total: list.length, done, aTotal: a.length, aDone }
    })
  }, [state.modules])

  const summaryText = useMemo(() => {
    const lines = [
      `### 周记 · ${state.day.date}`,
      `- 阶段：${PHASE_LABEL[state.roundPhase]}`,
      `- 本周焦点：${state.focusNote || '（未填）'}`,
      `- 月里程碑：${state.milestones.filter((m) => m.done).length}/${state.milestones.length}`,
      `- 模块过关：${state.modules.filter((m) => m.status === 'done').length}/${state.modules.length}`,
      ...bySubject.map((s) => `  - ${s.sub}：${s.done}/${s.total}（A组 ${s.aDone}/${s.aTotal}）`),
      ...state.textbooks.map((t) => `  - 教材${t.subject}：${t.current}（${t.status}）`),
      `- 亮点：${weekHighlight || '（未填）'}`,
      `- 备注：${weekNote || '（未填）'}`,
    ]
    return lines.join('\n')
  }, [state, bySubject, weekHighlight, weekNote])

  function toggleMilestone(id: string) {
    patch((s) => ({
      ...s,
      milestones: s.milestones.map((m) => (m.id === id ? { ...m, done: !m.done } : m)),
    }))
  }

  function patchTextbook(id: string, field: 'current' | 'status', value: string) {
    patch((s) => ({
      ...s,
      textbooks: s.textbooks.map((t) => (t.id === id ? { ...t, [field]: value } : t)),
    }))
  }

  function saveWeekLog() {
    const item = {
      id: uid(),
      weekOf: state.day.date,
      note: weekNote,
      highlight: weekHighlight || state.focusNote,
    }
    patch((s) => ({ ...s, weeklyLogs: [item, ...s.weeklyLogs] }))
    setWeekNote('')
    setWeekHighlight('')
  }

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summaryText)
      alert('已复制本周摘要，可粘贴到「复习进度.md」周日志')
    } catch {
      alert('复制失败，请手动选中下方预览文本')
    }
  }

  return (
    <div className="stack">
      <section className="panel">
        <h2>阶段与焦点</h2>
        <p className="hint">对应仓库文件：复习进度.md · 第一轮复习计划.md</p>
        <label className="field">
          当前阶段
          <select
            value={state.roundPhase}
            onChange={(e) => patch({ roundPhase: e.target.value as RoundPhase })}
          >
            {(Object.keys(PHASE_LABEL) as RoundPhase[]).map((k) => (
              <option key={k} value={k}>
                {PHASE_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="field wide">
          本周唯一焦点
          <input
            value={state.focusNote}
            onChange={(e) => patch({ focusNote: e.target.value })}
            placeholder="只写一件最重要的事"
          />
        </label>
      </section>

      <section className="panel">
        <h2>分科模块进度</h2>
        <div className="subject-progress">
          {bySubject.map((s) => {
            const pct = s.total ? Math.round((s.done / s.total) * 100) : 0
            return (
              <div key={s.sub} className="sp-row">
                <div className="sp-label">
                  <strong>{s.sub}</strong>
                  <span>
                    {s.done}/{s.total} · A {s.aDone}/{s.aTotal}
                  </span>
                </div>
                <div className="progress-bar">
                  <div style={{ width: `${pct}%` }} />
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <section className="panel">
        <h2>一轮月里程碑</h2>
        <ul className="check-list">
          {state.milestones.map((m) => (
            <li key={m.id}>
              <label>
                <input type="checkbox" checked={m.done} onChange={() => toggleMilestone(m.id)} />
                <span>
                  <strong>{m.title}</strong>
                  <em>截止 {m.due}</em>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2>教材推进</h2>
        <div className="tb-grid">
          {state.textbooks.map((t) => (
            <div key={t.id} className="tb-card">
              <strong>
                {t.subject} · {t.book}
              </strong>
              <input
                value={t.current}
                onChange={(e) => patchTextbook(t.id, 'current', e.target.value)}
                placeholder="当前读到：册·章"
              />
              <div className="seg">
                {(['todo', 'doing', 'done'] as Progress[]).map((st) => (
                  <button
                    key={st}
                    className={t.status === st ? 'on' : ''}
                    onClick={() => patchTextbook(t.id, 'status', st)}
                  >
                    {st === 'todo' ? '未开始' : st === 'doing' ? '进行中' : '本册过完'}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>本周摘要 → 复习进度.md</h2>
        <label className="field wide">
          亮点
          <input value={weekHighlight} onChange={(e) => setWeekHighlight(e.target.value)} />
        </label>
        <label className="field wide">
          备注 / 漏洞
          <textarea value={weekNote} onChange={(e) => setWeekNote(e.target.value)} rows={3} />
        </label>
        <div className="btn-row">
          <button className="primary" type="button" onClick={saveWeekLog}>
            存入进度日志
          </button>
          <button className="ghost" type="button" onClick={copySummary}>
            复制周记 Markdown
          </button>
        </div>
        <pre className="summary-preview">{summaryText}</pre>
        <ul className="simple tight">
          {state.weeklyLogs.slice(0, 6).map((w) => (
            <li key={w.id}>
              {w.weekOf} · {w.highlight || w.note || '（空）'}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function ModulesPanel({
  state,
  patch,
}: {
  state: AppState
  patch: (p: Partial<AppState> | ((s: AppState) => AppState)) => void
}) {
  const subjects = [...new Set(state.modules.map((m) => m.subject))]

  function setStatus(id: string, status: Progress) {
    patch((s) => ({
      ...s,
      modules: s.modules.map((m) => (m.id === id ? { ...m, status } : m)),
    }))
  }

  function setActive(subject: string, id: string) {
    patch((s) => ({
      ...s,
      activeModules: { ...s.activeModules, [subject]: id },
      modules: s.modules.map((m) =>
        m.id === id && m.status === 'todo' ? { ...m, status: 'doing' } : m,
      ),
    }))
  }

  return (
    <div className="stack">
      <section className="panel">
        <h2>今日主线模块</h2>
        <div className="active-grid">
          {Object.entries(state.activeModules).map(([sub, id]) => (
            <label key={sub} className="field">
              {sub}
              <select value={id} onChange={(e) => setActive(sub, e.target.value)}>
                {state.modules
                  .filter((m) => m.subject === sub)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.id} {m.title}
                    </option>
                  ))}
              </select>
            </label>
          ))}
        </div>
      </section>

      {subjects.map((sub) => (
        <section key={sub} className="panel">
          <h2>{sub}</h2>
          <div className="mod-table">
            {state.modules
              .filter((m) => m.subject === sub)
              .map((m) => (
                <div key={m.id} className={`mod-row ${m.status}`}>
                  <div>
                    <strong>
                      {m.id} · {m.title}
                    </strong>
                    <p>{m.standard}</p>
                  </div>
                  <div className="seg">
                    {(['todo', 'doing', 'done'] as Progress[]).map((st) => (
                      <button
                        key={st}
                        className={m.status === st ? 'on' : ''}
                        onClick={() => setStatus(m.id, st)}
                      >
                        {st === 'todo' ? '未做' : st === 'doing' ? '进行' : '过关'}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
          </div>
        </section>
      ))}
    </div>
  )
}

function ErrorsPanel({
  state,
  setState,
  dueErrors,
}: {
  state: AppState
  setState: Dispatch<SetStateAction<AppState>>
  dueErrors: ErrorItem[]
}) {
  const [form, setForm] = useState({
    subject: '数学',
    source: '',
    summary: '',
    cause: 'M' as Cause,
    note: '',
  })

  function addError() {
    if (!form.summary.trim()) return
    const item: ErrorItem = {
      id: uid('err'),
      date: todayISO(),
      subject: form.subject,
      source: form.source,
      summary: form.summary.trim(),
      cause: form.cause,
      note: form.note,
      reviews: { d1: false, d3: false, d7: false },
      archived: false,
    }
    setState((s) => ({ ...s, errors: [item, ...s.errors] }))
    setForm({ subject: form.subject, source: '', summary: '', cause: 'M', note: '' })
  }

  function markReview(id: string, key: 'd1' | 'd3' | 'd7') {
    setState((s) => ({
      ...s,
      errors: s.errors.map((e) => {
        if (e.id !== id) return e
        const reviews = { ...e.reviews, [key]: true }
        const archived = reviews.d1 && reviews.d3 && reviews.d7
        return { ...e, reviews, archived }
      }),
    }))
  }

  const open = state.errors.filter((e) => !e.archived)

  return (
    <div className="grid-2">
      <section className="panel">
        <h2>录入错题</h2>
        <div className="form-grid">
          <label className="field">
            科目
            <select value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
              {['语文', '英语', '数学', '物理', '化学', '生物'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label className="field">
            错因
            <select
              value={form.cause}
              onChange={(e) => setForm({ ...form, cause: e.target.value as Cause })}
            >
              {(Object.keys(CAUSE_LABEL) as Cause[]).map((c) => (
                <option key={c} value={c}>
                  {c} {CAUSE_LABEL[c]}
                </option>
              ))}
            </select>
          </label>
          <label className="field wide">
            来源
            <input value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} placeholder="卷名/页码/直通车" />
          </label>
          <label className="field wide">
            简述
            <input value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} placeholder="题号或考点" />
          </label>
          <label className="field wide">
            正解要点
            <textarea rows={3} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </label>
        </div>
        <button className="primary" onClick={addError}>
          加入错题本
        </button>
      </section>

      <section className="panel">
        <h2>回访队列（今日到期 {dueErrors.length}）</h2>
        <ul className="error-list">
          {open.map((e) => {
            const due = dueReview(e.date, todayISO())
            return (
              <li key={e.id}>
                <div>
                  <strong>
                    {e.subject} · {e.summary}
                  </strong>
                  <p>
                    {e.date} · {CAUSE_LABEL[e.cause]} · {e.source}
                  </p>
                  {e.note && <p className="hint">{e.note}</p>}
                </div>
                <div className="seg">
                  <button className={e.reviews.d1 ? 'on' : due.d1 ? 'due' : ''} onClick={() => markReview(e.id, 'd1')}>
                    D+1
                  </button>
                  <button className={e.reviews.d3 ? 'on' : due.d3 ? 'due' : ''} onClick={() => markReview(e.id, 'd3')}>
                    D+3
                  </button>
                  <button className={e.reviews.d7 ? 'on' : due.d7 ? 'due' : ''} onClick={() => markReview(e.id, 'd7')}>
                    D+7
                  </button>
                </div>
              </li>
            )
          })}
          {open.length === 0 && <p className="hint">还没有开放错题。</p>}
        </ul>
      </section>
    </div>
  )
}

function ScoresPanel({
  state,
  setState,
}: {
  state: AppState
  setState: Dispatch<SetStateAction<AppState>>
}) {
  const [row, setRow] = useState({
    date: todayISO(),
    total: '',
    chinese: '',
    math: '',
    english: '',
    physics: '',
    chemistry: '',
    biology: '',
    note: '',
  })

  function num(v: string) {
    if (v.trim() === '') return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }

  function add() {
    const total = Number(row.total)
    if (!Number.isFinite(total)) return
    const item: ScoreRow = {
      id: uid('score'),
      date: row.date,
      total,
      chinese: num(row.chinese),
      math: num(row.math),
      english: num(row.english),
      physics: num(row.physics),
      chemistry: num(row.chemistry),
      biology: num(row.biology),
      note: row.note,
    }
    setState((s) => ({ ...s, scores: [item, ...s.scores] }))
  }

  return (
    <div className="grid-2">
      <section className="panel">
        <h2>录入模考/自诊</h2>
        <div className="form-grid">
          {(
            [
              ['date', '日期'],
              ['total', '总分'],
              ['chinese', '语文'],
              ['math', '数学'],
              ['english', '英语'],
              ['physics', '物理'],
              ['chemistry', '化学'],
              ['biology', '生物'],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="field">
              {label}
              <input
                value={row[k]}
                onChange={(e) => setRow({ ...row, [k]: e.target.value })}
                type={k === 'date' ? 'date' : 'number'}
              />
            </label>
          ))}
          <label className="field wide">
            备注
            <input value={row.note} onChange={(e) => setRow({ ...row, note: e.target.value })} />
          </label>
        </div>
        <button className="primary" onClick={add}>
          保存成绩
        </button>
        <p className="hint">目标 {state.profile.scoreGoal}；化生可另在备注写位次。</p>
      </section>

      <section className="panel">
        <h2>成绩轨迹</h2>
        <table className="table">
          <thead>
            <tr>
              <th>日期</th>
              <th>总</th>
              <th>语</th>
              <th>数</th>
              <th>英</th>
              <th>物</th>
              <th>化</th>
              <th>生</th>
            </tr>
          </thead>
          <tbody>
            {state.scores.map((s) => (
              <tr key={s.id}>
                <td>{s.date}</td>
                <td>{s.total}</td>
                <td>{s.chinese ?? '—'}</td>
                <td>{s.math ?? '—'}</td>
                <td>{s.english ?? '—'}</td>
                <td>{s.physics ?? '—'}</td>
                <td>{s.chemistry ?? '—'}</td>
                <td>{s.biology ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  )
}

function LaunchPanel({
  state,
  setState,
}: {
  state: AppState
  setState: Dispatch<SetStateAction<AppState>>
}) {
  const sections = [...new Set(state.launch.map((x) => x.section))]
  const done = state.launch.filter((x) => x.done).length

  return (
    <section className="panel">
      <h2>
        启动日检查清单 · {done}/{state.launch.length}
      </h2>
      <div className="progress-bar">
        <div style={{ width: `${(done / state.launch.length) * 100}%` }} />
      </div>
      {sections.map((sec) => (
        <div key={sec} className="launch-sec">
          <h3>{sec}</h3>
          <ul className="check-list">
            {state.launch
              .filter((x) => x.section === sec)
              .map((item) => (
                <li key={item.id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() =>
                        setState((s) => ({
                          ...s,
                          launch: s.launch.map((x) =>
                            x.id === item.id ? { ...x, done: !x.done } : x,
                          ),
                        }))
                      }
                    />
                    {item.text}
                  </label>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

function ResourcesPanel({
  state,
  setState,
}: {
  state: AppState
  setState: Dispatch<SetStateAction<AppState>>
}) {
  const [form, setForm] = useState({
    block: '',
    subject: '英语',
    moduleId: '',
    resource: '直通车',
    total: '10',
    wrong: '0',
    cause: '',
  })

  function add() {
    const item: PracticeLog = {
      id: uid('prac'),
      date: todayISO(),
      block: form.block,
      subject: form.subject,
      moduleId: form.moduleId,
      resource: form.resource,
      total: Number(form.total) || 0,
      wrong: Number(form.wrong) || 0,
      cause: form.cause,
      stored: true,
    }
    setState((s) => ({ ...s, practices: [item, ...s.practices] }))
  }

  return (
    <div className="grid-2">
      <section className="panel">
        <h2>资源分工</h2>
        <ul className="simple">
          <li>
            <strong>新东方知识点</strong>：地图。只看今日模块对应章节，看完立刻做题。
          </li>
          <li>
            <strong>高考原题</strong>：标准尺。限时与写作题干优先真题/Ⅱ卷结构。
          </li>
          <li>
            <strong>高考直通车</strong>：外部题库。打开前写清模块+题量；单块≤50 分钟。
          </li>
          <li>
            <strong>Anki</strong>：词义间隔。牌组 <code>E:\Anki\gaokao3500_AI_CS.apkg</code>。
          </li>
          <li>
            <strong>Qwerty Learner</strong>：拼写肌肉。晨记 Anki 后 10–15′。
          </li>
          <li>
            <strong>古诗文 72 篇</strong>：控制台「默写」页阅览/遮挡默写；底本见仓库语文资料。
          </li>
        </ul>
        <p className="hint">本控制台不内置题库。工具总表见仓库「备考资料/学习工具与站点总表.md」。</p>
        <div className="link-row">
          <a className="link-btn" href="https://qwerty.kaiyi.cool/" target="_blank" rel="noreferrer">
            打开 Qwerty Learner
          </a>
          <a className="link-btn" href="https://app.gaokaozhitongche.com/" target="_blank" rel="noreferrer">
            打开高考直通车官网
          </a>
        </div>
      </section>

      <section className="panel">
        <h2>刷题记录</h2>
        <div className="form-grid">
          <label className="field">
            时间块
            <input value={form.block} onChange={(e) => setForm({ ...form, block: e.target.value })} placeholder="17:00" />
          </label>
          <label className="field">
            科目
            <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
          </label>
          <label className="field">
            模块ID
            <input value={form.moduleId} onChange={(e) => setForm({ ...form, moduleId: e.target.value })} placeholder="英B5" />
          </label>
          <label className="field">
            资源
            <select value={form.resource} onChange={(e) => setForm({ ...form, resource: e.target.value })}>
              <option>直通车</option>
              <option>原题</option>
              <option>新东方+直通车</option>
              <option>新东方+原题</option>
              <option>Anki</option>
              <option>Qwerty</option>
              <option>Anki+Qwerty</option>
            </select>
          </label>
          <label className="field">
            题量
            <input value={form.total} onChange={(e) => setForm({ ...form, total: e.target.value })} />
          </label>
          <label className="field">
            错题数
            <input value={form.wrong} onChange={(e) => setForm({ ...form, wrong: e.target.value })} />
          </label>
          <label className="field wide">
            主要错因
            <input value={form.cause} onChange={(e) => setForm({ ...form, cause: e.target.value })} placeholder="K/R/M/C" />
          </label>
        </div>
        <button className="primary" onClick={add}>
          记一笔
        </button>
        <ul className="simple tight">
          {state.practices.slice(0, 12).map((p) => (
            <li key={p.id}>
              {p.date} {p.block} · {p.subject}/{p.moduleId} · {p.resource} · {p.total - p.wrong}/{p.total}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function fmt(sec: number) {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
