import { createInitialState } from '../data/seed'
import { todayISO } from './dates'
import type { AppState, Milestone, ModuleItem, TextbookTrack } from '../types'

/** 主存储键：升级时务必保留 migrate，禁止无迁移直接换键名 */
export const STORAGE_KEY = 'gaokao-console-v2'
const LEGACY_KEY = 'gaokao-console-v1'
/** 每次成功 save 写入，用于主数据损坏时自愈 */
export const SNAPSHOT_KEY = 'gaokao-console-v2-snapshot'
/** 仅在「重置」前写入；日常 save 不会覆盖，避免重置后立刻丢可恢复副本 */
export const PRE_RESET_KEY = 'gaokao-console-v2-prereset'
const META_KEY = 'gaokao-console-meta'

export type BackupFile = {
  version: number
  app: 'gaokao-console'
  exportedAt: string
  state: AppState
}

function mergeById<T extends { id: string }>(seed: T[], saved: T[] | undefined): T[] {
  const map = new Map(seed.map((x) => [x.id, { ...x }]))
  for (const item of saved ?? []) {
    const base = map.get(item.id)
    map.set(item.id, base ? { ...base, ...item } : item)
  }
  const ordered = seed.map((s) => map.get(s.id)!)
  for (const item of saved ?? []) {
    if (!seed.find((s) => s.id === item.id)) ordered.push(item)
  }
  return ordered
}

/** 合并用户进度与最新种子：模块/里程碑按 id 保留 status；课表结构跟种子更新 */
export function migrate(raw: Partial<AppState>): AppState {
  const initial = createInitialState()
  const modules = mergeById(initial.modules, raw.modules as ModuleItem[] | undefined)
  const milestones = mergeById(initial.milestones, raw.milestones as Milestone[] | undefined)
  const textbooks = mergeById(initial.textbooks, raw.textbooks as TextbookTrack[] | undefined)
  const today = initial.day.date
  const day =
    raw.day?.date === today
      ? raw.day
      : {
          date: today,
          completedBlockIds: [],
          reflection: raw.day?.reflection ?? '',
          rating: raw.day?.rating ?? 0,
        }

  return {
    ...initial,
    ...raw,
    modules,
    milestones,
    textbooks,
    weeklyLogs: raw.weeklyLogs ?? [],
    roundPhase: raw.roundPhase ?? 'r1',
    focusNote: raw.focusNote ?? initial.focusNote,
    errors: raw.errors ?? [],
    scores: raw.scores && raw.scores.length > 0 ? raw.scores : initial.scores,
    launch: mergeById(initial.launch, raw.launch),
    practices: raw.practices ?? [],
    day,
    activeModules: { ...initial.activeModules, ...(raw.activeModules ?? {}) },
    reciteMarks: { ...(raw.reciteMarks ?? {}) },
    scratchpad: typeof raw.scratchpad === 'string' ? raw.scratchpad : '',
    savedNotes: Array.isArray(raw.savedNotes) ? raw.savedNotes : [],
    // 课表模板随代码更新；不覆盖用户进度字段
    schedule: initial.schedule,
    profile: { ...initial.profile, ...(raw.profile ?? {}) },
  }
}

function writeMeta() {
  try {
    localStorage.setItem(META_KEY, JSON.stringify({ savedAt: new Date().toISOString() }))
  } catch {
    /* quota */
  }
}

export function getSavedAt(): string | null {
  try {
    const raw = localStorage.getItem(META_KEY)
    if (!raw) return null
    return (JSON.parse(raw) as { savedAt?: string }).savedAt ?? null
  } catch {
    return null
  }
}

export function loadState(): AppState {
  try {
    let raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      const legacy = localStorage.getItem(LEGACY_KEY)
      if (legacy) {
        const migrated = migrate(JSON.parse(legacy) as Partial<AppState>)
        saveState(migrated)
        return migrated
      }
      const snap = localStorage.getItem(SNAPSHOT_KEY)
      if (snap) {
        const recovered = migrate(JSON.parse(snap) as Partial<AppState>)
        saveState(recovered)
        return recovered
      }
      return createInitialState()
    }
    return migrate(JSON.parse(raw) as Partial<AppState>)
  } catch {
    try {
      const snap = localStorage.getItem(SNAPSHOT_KEY)
      if (snap) return migrate(JSON.parse(snap) as Partial<AppState>)
    } catch {
      /* ignore */
    }
    return createInitialState()
  }
}

export function saveState(state: AppState) {
  const json = JSON.stringify(state)
  localStorage.setItem(STORAGE_KEY, json)
  try {
    localStorage.setItem(SNAPSHOT_KEY, json)
    writeMeta()
  } catch {
    /* private mode / quota：主键已写即可 */
  }
}

/** 重置前写入 PRE_RESET；日常 save 不会盖掉它 */
export function resetState(): AppState {
  try {
    const cur = localStorage.getItem(STORAGE_KEY)
    if (cur) localStorage.setItem(PRE_RESET_KEY, cur)
  } catch {
    /* ignore */
  }
  const s = createInitialState()
  localStorage.setItem(STORAGE_KEY, JSON.stringify(s))
  try {
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(s))
  } catch {
    /* ignore */
  }
  writeMeta()
  return s
}

/** 优先恢复「重置前」副本，否则用最近滚动快照 */
export function restoreSnapshot(): AppState | null {
  try {
    const raw = localStorage.getItem(PRE_RESET_KEY) ?? localStorage.getItem(SNAPSHOT_KEY)
    if (!raw) return null
    const s = migrate(JSON.parse(raw) as Partial<AppState>)
    saveState(s)
    return s
  } catch {
    return null
  }
}

export function buildBackup(state: AppState): BackupFile {
  return {
    version: 2,
    app: 'gaokao-console',
    exportedAt: new Date().toISOString(),
    state,
  }
}

export function downloadBackup(state: AppState) {
  const payload = buildBackup(state)
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `gaokao-backup-${todayISO()}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function parseBackupText(text: string): AppState {
  const data = JSON.parse(text) as BackupFile | AppState | { state: Partial<AppState> }
  if (data && typeof data === 'object' && 'state' in data && (data as BackupFile).state) {
    return migrate((data as BackupFile).state)
  }
  return migrate(data as Partial<AppState>)
}

export async function importBackupFile(file: File): Promise<AppState> {
  const text = await file.text()
  const s = parseBackupText(text)
  saveState(s)
  return s
}
