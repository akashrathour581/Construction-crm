import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

export type TableDensity = 'comfortable' | 'compact'

export interface TablePreference {
  /** Column keys the user has hidden on this table. */
  hiddenColumns: string[]
  pageSize: number
}

export interface PreferencesState {
  density: TableDensity
  /** Keyed by table id, e.g. `companies`, `bids`. */
  tables: Record<string, TablePreference>
}

const STORAGE_KEY = 'forgecrm.preferences'

function loadInitialState(): PreferencesState {
  const fallback: PreferencesState = { density: 'comfortable', tables: {} }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<PreferencesState>
    return {
      density: parsed.density === 'compact' ? 'compact' : 'comfortable',
      tables: parsed.tables ?? {},
    }
  } catch {
    return fallback
  }
}

const DEFAULT_TABLE: TablePreference = { hiddenColumns: [], pageSize: 25 }

/**
 * Table and layout preferences that should survive a reload but never belong on the
 * server. Persisted by the listener middleware in `store/listeners.ts`.
 */
const preferencesSlice = createSlice({
  name: 'preferences',
  initialState: loadInitialState(),
  reducers: {
    setDensity(state, action: PayloadAction<TableDensity>) {
      state.density = action.payload
    },
    toggleColumn(state, action: PayloadAction<{ tableId: string; columnKey: string }>) {
      const { tableId, columnKey } = action.payload
      const table = (state.tables[tableId] ??= { ...DEFAULT_TABLE })
      table.hiddenColumns = table.hiddenColumns.includes(columnKey)
        ? table.hiddenColumns.filter((key) => key !== columnKey)
        : [...table.hiddenColumns, columnKey]
    },
    setPageSize(state, action: PayloadAction<{ tableId: string; pageSize: number }>) {
      const { tableId, pageSize } = action.payload
      const table = (state.tables[tableId] ??= { ...DEFAULT_TABLE })
      table.pageSize = pageSize
    },
    resetTable(state, action: PayloadAction<string>) {
      delete state.tables[action.payload]
    },
  },
})

export const { setDensity, toggleColumn, setPageSize, resetTable } = preferencesSlice.actions
export const preferencesReducer = preferencesSlice.reducer
export const PREFERENCES_STORAGE_KEY = STORAGE_KEY
export const DEFAULT_TABLE_PREFERENCE = DEFAULT_TABLE
