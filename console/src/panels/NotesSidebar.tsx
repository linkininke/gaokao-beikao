import { useEffect, useMemo, useState } from 'react'
import { todayISO, uid } from '../lib/dates'
import type { SavedNote } from '../types'

const OPEN_KEY = 'gaokao-notes-open'

type Mode = 'draft' | 'archive' | 'view'

function loadOpen(): boolean {
  try {
    return localStorage.getItem(OPEN_KEY) === '1'
  } catch {
    return false
  }
}

function defaultTitle(body: string) {
  const first = body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find(Boolean)
  const tip = (first ?? '未命名笔记').slice(0, 28)
  return `${todayISO()} · ${tip}`
}

function formatWhen(iso: string) {
  if (!iso) return ''
  return iso.slice(0, 19).replace('T', ' ')
}

export function NotesSidebar({
  value,
  savedNotes,
  onChange,
  onSaveNotes,
}: {
  value: string
  savedNotes: SavedNote[]
  onChange: (text: string) => void
  onSaveNotes: (notes: SavedNote[]) => void
}) {
  const [open, setOpen] = useState(loadOpen)
  const [mode, setMode] = useState<Mode>('draft')
  const [viewId, setViewId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editBody, setEditBody] = useState('')

  useEffect(() => {
    try {
      localStorage.setItem(OPEN_KEY, open ? '1' : '0')
    } catch {
      /* ignore */
    }
    document.documentElement.classList.toggle('notes-dock-open', open)
    return () => document.documentElement.classList.remove('notes-dock-open')
  }, [open])

  const sorted = useMemo(
    () => [...savedNotes].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)),
    [savedNotes],
  )

  const viewing = viewId ? savedNotes.find((n) => n.id === viewId) : undefined
  const viewDirty =
    !!viewing && (editTitle.trim() !== viewing.title || editBody !== viewing.body)

  function saveCurrent() {
    const body = value.trim()
    if (!body) {
      alert('当前草稿是空的，写点内容再保存。')
      return
    }
    const suggested = defaultTitle(body)
    const title = (window.prompt('存档标题（可改）', suggested) ?? '').trim()
    if (!title) return
    const now = new Date().toISOString()
    const note: SavedNote = {
      id: uid('note'),
      title,
      body,
      createdAt: now,
      updatedAt: now,
    }
    onSaveNotes([note, ...savedNotes])
    setMode('archive')
    setViewId(note.id)
    setEditTitle(note.title)
    setEditBody(note.body)
    setMode('view')
    alert('已保存到「存档备用」。草稿仍保留。')
  }

  function saveViewEdits() {
    if (!viewing) return
    const title = editTitle.trim() || viewing.title
    if (!editBody.trim()) {
      alert('正文不能为空。')
      return
    }
    const now = new Date().toISOString()
    onSaveNotes(
      savedNotes.map((n) =>
        n.id === viewing.id ? { ...n, title, body: editBody, updatedAt: now } : n,
      ),
    )
  }

  function deleteNote(id: string) {
    if (!confirm('删除这条存档？不可恢复（除非你有导出备份）。')) return
    onSaveNotes(savedNotes.filter((n) => n.id !== id))
    if (viewId === id) {
      setViewId(null)
      setMode('archive')
    }
  }

  function openView(note: SavedNote) {
    setViewId(note.id)
    setEditTitle(note.title)
    setEditBody(note.body)
    setMode('view')
  }

  return (
    <>
      <button
        type="button"
        className={`notes-fab ${open ? 'on' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="notes-sidebar"
        title={open ? '收起笔记' : '打开随手笔记'}
      >
        {open ? '收起' : '笔记'}
      </button>

      <aside id="notes-sidebar" className={`notes-sidebar ${open ? 'open' : ''}`} aria-hidden={!open}>
        <div className="notes-head">
          <div>
            <p className="eyebrow">随时可写 · 可存档</p>
            <h2>随手笔记</h2>
          </div>
          <div className="notes-head-actions">
            <button type="button" className="ghost" onClick={() => setOpen(false)}>
              关闭
            </button>
          </div>
        </div>

        <div className="seg notes-modes">
          <button type="button" className={mode === 'draft' ? 'on' : ''} onClick={() => setMode('draft')}>
            草稿
          </button>
          <button
            type="button"
            className={mode === 'archive' || mode === 'view' ? 'on' : ''}
            onClick={() => {
              setMode('archive')
              setViewId(null)
            }}
          >
            存档备用 ({savedNotes.length})
          </button>
        </div>

        {mode === 'draft' && (
          <>
            <p className="notes-hint">写完点「保存备用」进存档；草稿自动保存，也含在导出备份里。</p>
            <textarea
              className="notes-editor"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={`随手记：易错字、口诀、今日卡点、要查的题……\n\n写完后点「保存备用」，以后在「存档备用」里查看。`}
              spellCheck={false}
            />
            <div className="notes-toolbar">
              <span className="notes-meta">{value.length} 字</span>
              <div className="notes-toolbar-actions">
                <button
                  type="button"
                  className="ghost"
                  disabled={!value.trim()}
                  onClick={() => {
                    if (!confirm('清空草稿？已存档的条目不会删。')) return
                    onChange('')
                  }}
                >
                  清空草稿
                </button>
                <button type="button" className="primary" disabled={!value.trim()} onClick={saveCurrent}>
                  保存备用
                </button>
              </div>
            </div>
          </>
        )}

        {mode === 'archive' && (
          <>
            <p className="notes-hint">点条目打开查看/修改；可载入草稿继续写。</p>
            {sorted.length === 0 ? (
              <div className="notes-empty">还没有存档。先在「草稿」写内容，再点「保存备用」。</div>
            ) : (
              <ul className="notes-archive-list">
                {sorted.map((n) => (
                  <li key={n.id}>
                    <button type="button" className="notes-archive-item" onClick={() => openView(n)}>
                      <strong>{n.title}</strong>
                      <em>
                        {formatWhen(n.updatedAt)} · {n.body.length} 字
                      </em>
                      <span className="notes-archive-preview">{n.body.replace(/\s+/g, ' ').slice(0, 72)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {mode === 'view' && viewing && (
          <>
            <label className="notes-title-label">
              标题
              <input
                className="notes-title-input"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
              />
            </label>
            <textarea
              className="notes-editor"
              value={editBody}
              onChange={(e) => setEditBody(e.target.value)}
              spellCheck={false}
            />
            <p className="notes-hint">
              创建 {formatWhen(viewing.createdAt)}
              {viewing.updatedAt !== viewing.createdAt
                ? ` · 更新 ${formatWhen(viewing.updatedAt)}`
                : ''}
              {viewDirty ? ' · 有未保存修改' : ''}
            </p>
            <div className="notes-toolbar notes-toolbar-wrap">
              <button type="button" className="ghost" onClick={() => setMode('archive')}>
                返回列表
              </button>
              <div className="notes-toolbar-actions">
                <button type="button" className="ghost danger" onClick={() => deleteNote(viewing.id)}>
                  删除
                </button>
                <button
                  type="button"
                  className="ghost"
                  onClick={() => {
                    if (value.trim() && !confirm('当前草稿有内容，载入会覆盖草稿。继续？')) return
                    onChange(editBody)
                    setMode('draft')
                  }}
                >
                  载入草稿
                </button>
                <button type="button" className="primary" disabled={!viewDirty} onClick={saveViewEdits}>
                  保存修改
                </button>
              </div>
            </div>
          </>
        )}

        {mode === 'view' && !viewing && (
          <div className="notes-empty">
            这条存档不存在了。
            <button type="button" className="ghost" onClick={() => setMode('archive')}>
              返回列表
            </button>
          </div>
        )}
      </aside>
    </>
  )
}
