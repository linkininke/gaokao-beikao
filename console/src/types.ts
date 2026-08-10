export type Progress = 'todo' | 'doing' | 'done'
export type Cause = 'K' | 'R' | 'M' | 'C'
export type RoundPhase = 'r1' | 'winter' | 'r2' | 'r3' | 'r4'
export type TabId =
  | 'today'
  | 'progress'
  | 'modules'
  | 'classics'
  | 'errors'
  | 'scores'
  | 'launch'
  | 'resources'

export interface Profile {
  grade: string
  province: string
  subjects: string
  scoreNow: number
  scoreGoal: number
  weakest: string
  mode: string
}

export interface ScheduleBlock {
  id: string
  start: string
  end: string
  minutes: number
  title: string
  tip: string
  kind: 'study' | 'break' | 'life'
  subject?: string
}

export interface ModuleItem {
  id: string
  subject: string
  group: 'A' | 'B' | 'C'
  title: string
  standard: string
  status: Progress
}

export interface Milestone {
  id: string
  phase: string
  title: string
  due: string
  done: boolean
}

export interface TextbookTrack {
  id: string
  subject: string
  book: string
  current: string
  status: Progress
}

export interface WeeklyLog {
  id: string
  weekOf: string
  note: string
  highlight: string
}

export interface ErrorItem {
  id: string
  date: string
  subject: string
  source: string
  summary: string
  cause: Cause
  note: string
  reviews: { d1: boolean; d3: boolean; d7: boolean }
  archived: boolean
}

export interface ScoreRow {
  id: string
  date: string
  total: number
  chinese?: number | null
  math?: number | null
  english?: number | null
  physics?: number | null
  chemistry?: number | null
  biology?: number | null
  note: string
}

export interface LaunchItem {
  id: string
  section: string
  text: string
  done: boolean
}

export interface PracticeLog {
  id: string
  date: string
  block: string
  subject: string
  moduleId: string
  resource: string
  total: number
  wrong: number
  cause: string
  stored: boolean
}

export interface DayState {
  date: string
  completedBlockIds: string[]
  reflection: string
  rating: number
}

export interface AppState {
  profile: Profile
  schedule: ScheduleBlock[]
  modules: ModuleItem[]
  milestones: Milestone[]
  textbooks: TextbookTrack[]
  weeklyLogs: WeeklyLog[]
  roundPhase: RoundPhase
  focusNote: string
  errors: ErrorItem[]
  scores: ScoreRow[]
  launch: LaunchItem[]
  practices: PracticeLog[]
  day: DayState
  activeModules: Record<string, string>
  /** 古诗文72篇默写进度 gs01→todo/doing/done */
  reciteMarks: Record<string, Progress>
  /** 右侧随手笔记（跨页签） */
  scratchpad: string
  /** 已保存备用的笔记条目 */
  savedNotes: SavedNote[]
}

export interface SavedNote {
  id: string
  title: string
  body: string
  createdAt: string
  updatedAt: string
}
