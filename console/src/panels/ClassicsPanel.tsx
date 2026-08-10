import { useMemo, useState } from 'react'
import { GUSHI_GROUPS, GUSHIWEN72, type GushiPiece } from '../data/gushiwen72'
import { GUSHI_YIWEN } from '../data/gushiwen72-yiwen'
import type { AppState, Progress } from '../types'

type Filter = '全部' | (typeof GUSHI_GROUPS)[number]

export function ClassicsPanel({
  state,
  patch,
}: {
  state: AppState
  patch: (p: Partial<AppState> | ((s: AppState) => AppState)) => void
}) {
  const [filter, setFilter] = useState<Filter>('全部')
  const [q, setQ] = useState('')
  const [selectedId, setSelectedId] = useState(GUSHIWEN72[0]?.id ?? '')
  const [hidden, setHidden] = useState(false)
  const [showYiwen, setShowYiwen] = useState(true)

  const marks = state.reciteMarks ?? {}

  const list = useMemo(() => {
    const qq = q.trim()
    return GUSHIWEN72.filter((p) => {
      if (filter !== '全部' && p.group !== filter) return false
      if (!qq) return true
      const yi = GUSHI_YIWEN[p.id] ?? ''
      return (
        p.title.includes(qq) ||
        p.text.includes(qq) ||
        yi.includes(qq) ||
        String(p.no).includes(qq)
      )
    })
  }, [filter, q])

  const selected: GushiPiece | undefined =
    list.find((p) => p.id === selectedId) || list[0] || GUSHIWEN72.find((p) => p.id === selectedId)

  const doneCount = GUSHIWEN72.filter((p) => marks[p.id] === 'done').length
  const yiwen = selected ? GUSHI_YIWEN[selected.id]?.trim() ?? '' : ''

  function setMark(id: string, status: Progress) {
    patch((s) => ({
      ...s,
      reciteMarks: { ...(s.reciteMarks ?? {}), [id]: status },
    }))
  }

  function pick(id: string) {
    setSelectedId(id)
    setHidden(false)
  }

  const mark = selected ? marks[selected.id] ?? 'todo' : 'todo'

  return (
    <div className="classics-layout">
      <aside className="panel classics-side">
        <h2>课标 72 篇 · 默写</h2>
        <p className="hint">
          过关 {doneCount}/{GUSHIWEN72.length} · 原文 + 白话译文；先默后对
        </p>
        <input
          className="classics-search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="搜索篇名 / 原文 / 译文"
        />
        <div className="seg classics-filters">
          {(['全部', ...GUSHI_GROUPS] as Filter[]).map((g) => (
            <button key={g} className={filter === g ? 'on' : ''} onClick={() => setFilter(g)}>
              {g}
            </button>
          ))}
        </div>
        <ul className="classics-list">
          {list.map((p) => {
            const st = marks[p.id] ?? 'todo'
            return (
              <li key={p.id}>
                <button
                  type="button"
                  className={`classics-item ${selected?.id === p.id ? 'on' : ''} ${st}`}
                  onClick={() => pick(p.id)}
                >
                  <span className="ci-no">{p.no}</span>
                  <span className="ci-body">
                    <strong>{p.title}</strong>
                    <em>
                      {p.group}
                      {st === 'done' ? ' · 已过关' : st === 'doing' ? ' · 背诵中' : ''}
                    </em>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </aside>

      <section className="panel classics-main">
        {selected ? (
          <>
            <div className="classics-head">
              <div>
                <p className="eyebrow">
                  {selected.group} · 第 {selected.no} 篇
                </p>
                <h2>{selected.title}</h2>
              </div>
              <div className="classics-actions">
                <button type="button" className="ghost" onClick={() => setHidden((v) => !v)}>
                  {hidden ? '显示原文（对答案）' : '遮住原文（默写）'}
                </button>
                <button
                  type="button"
                  className="ghost"
                  disabled={hidden || !yiwen}
                  onClick={() => setShowYiwen((v) => !v)}
                  title={hidden ? '默写时不显示译文' : !yiwen ? '暂无译文' : undefined}
                >
                  {showYiwen ? '隐藏白话译文' : '显示白话译文'}
                </button>
                <div className="seg">
                  {(['todo', 'doing', 'done'] as Progress[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={mark === st ? 'on' : ''}
                      onClick={() => setMark(selected.id, st)}
                    >
                      {st === 'todo' ? '未背' : st === 'doing' ? '背诵中' : '过关'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {hidden ? (
              <div className="classics-hidden">
                <p>原文与译文已遮住。在纸上默写后，点「显示原文」校对。</p>
                <p className="hint">提示：篇名「{selected.title}」· {selected.group}</p>
              </div>
            ) : (
              <>
                <article className="classics-text">{selected.text}</article>
                {showYiwen && yiwen ? (
                  <aside className="classics-yiwen">
                    <h3>白话译文</h3>
                    <p className="classics-yiwen-note">
                      备考理解用意译，非中华书局图书照录；名物训诂以统编教材注释为准。
                    </p>
                    <div className="classics-yiwen-body">{yiwen}</div>
                  </aside>
                ) : null}
              </>
            )}
            <p className="hint">
              完整底本：备考资料/语文/高中生必背古诗文72篇.md · 默写范围以统编教材为准
            </p>
          </>
        ) : (
          <p>无匹配篇目</p>
        )}
      </section>
    </div>
  )
}
