import { useCallback, useMemo, useState } from 'react'

const LIMIT = 60

/**
 * Undo/redo container for serializable editor state.
 * `commit` records a snapshot; `live` updates without one; `checkpoint`
 * records the current value once (useful before a pointer drag).
 */
export function useHistory(initialState) {
  const [history, setHistory] = useState({
    past: [],
    present: initialState,
    future: [],
  })

  const resolve = (value, current) => (typeof value === 'function' ? value(current) : value)

  const commit = useCallback((value) => {
    setHistory((state) => {
      const next = resolve(value, state.present)
      if (next === state.present) return state
      return {
        past: [...state.past, state.present].slice(-LIMIT),
        present: next,
        future: [],
      }
    })
  }, [])

  const live = useCallback((value) => {
    setHistory((state) => ({ ...state, present: resolve(value, state.present) }))
  }, [])

  const checkpoint = useCallback(() => {
    setHistory((state) => ({
      ...state,
      past: [...state.past, state.present].slice(-LIMIT),
      future: [],
    }))
  }, [])

  const undo = useCallback(() => {
    setHistory((state) => {
      if (!state.past.length) return state
      return {
        past: state.past.slice(0, -1),
        present: state.past[state.past.length - 1],
        future: [state.present, ...state.future].slice(0, LIMIT),
      }
    })
  }, [])

  const redo = useCallback(() => {
    setHistory((state) => {
      if (!state.future.length) return state
      return {
        past: [...state.past, state.present].slice(-LIMIT),
        present: state.future[0],
        future: state.future.slice(1),
      }
    })
  }, [])

  const reset = useCallback((value) => {
    setHistory({ past: [], present: resolve(value, null), future: [] })
  }, [])

  return useMemo(
    () => ({
      state: history.present,
      canUndo: history.past.length > 0,
      canRedo: history.future.length > 0,
      commit,
      live,
      checkpoint,
      undo,
      redo,
      reset,
    }),
    [history.present, history.past.length, history.future.length, commit, live, checkpoint, undo, redo, reset],
  )
}
