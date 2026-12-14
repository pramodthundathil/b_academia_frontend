import type { PayloadAction } from '@reduxjs/toolkit'
import { configureStore, createSlice } from '@reduxjs/toolkit'
import { useSelector } from 'react-redux'
import type { Problem } from './data'
import { dataApi } from './data'
import type { Me } from './types'

type Session = { status: 'loading' | 'ready' | 'failed'; me: Me | null; problem: Problem | null; loadedAt: number }

const session = createSlice({
  name: 'session',
  initialState: { status: 'loading', me: null, problem: null, loadedAt: 0 } as Session,
  reducers: {
    loading: (s) => {
      if (!s.me) Object.assign(s, { status: 'loading', problem: null })
    },
    loaded: (_, { payload }: PayloadAction<Me | null>): Session => ({ status: 'ready', me: payload, problem: null, loadedAt: Date.now() }),
    // Someone already signed in keeps working; only a first load shows the problem.
    failed: (s, { payload }: PayloadAction<Problem>) => {
      if (!s.me) Object.assign(s, { status: 'failed', problem: payload })
    },
  },
})

export type Message = { text: string; bad: boolean; id: number }

const SMALL_MENU = 'small-menu'
const remembered = () => {
  try {
    return localStorage.getItem(SMALL_MENU) === 'yes'
  } catch {
    return false
  }
}

const ui = createSlice({
  name: 'ui',
  initialState: { smallMenu: remembered(), message: null as Message | null },
  reducers: {
    menuSized: (s, { payload }: PayloadAction<boolean>) => {
      s.smallMenu = payload
    },
    messaged: (s, { payload }: PayloadAction<Message | null>) => {
      s.message = payload
    },
  },
})

export const store = configureStore({
  reducer: { data: dataApi.reducer, session: session.reducer, ui: ui.reducer },
  middleware: (standard) => standard().concat(dataApi.middleware),
})

export type RootState = ReturnType<typeof store.getState>
export const useStore = useSelector.withTypes<RootState>()
export const sessionActions = session.actions
export const { messaged } = ui.actions

export function setSmallMenu(small: boolean) {
  store.dispatch(ui.actions.menuSized(small))
  try {
    localStorage.setItem(SMALL_MENU, small ? 'yes' : 'no')
  } catch {
    // Private browsing: it lasts until the page closes.
  }
}
