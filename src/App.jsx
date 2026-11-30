import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ToastViewport } from './components/Toast.jsx'
import { useTheme } from './hooks/useTheme.js'
import { useToasts } from './hooks/useToasts.js'
import { EditorWorkspace } from './pages/EditorWorkspace.jsx'
import { LandingPage } from './pages/LandingPage.jsx'

const RECENT_KEY = 'paperly-recent-documents'

function loadRecent() {
  try {
    const stored = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]')
    return Array.isArray(stored) ? stored.slice(0, 6) : []
  } catch {
    return []
  }
}

export default function App() {
  const { theme, toggleTheme } = useTheme()
  const toasts = useToasts()
  const notify = useMemo(
    () => ({
      success: toasts.success,
      error: toasts.error,
      warning: toasts.warning,
      info: toasts.info,
    }),
    [toasts.success, toasts.error, toasts.warning, toasts.info],
  )

  const [view, setView] = useState('landing')
  const [initialFiles, setInitialFiles] = useState([])
  const [initialMode, setInitialMode] = useState('open')
  const [sessionKey, setSessionKey] = useState(0)
  const [recent, setRecent] = useState(loadRecent)
  const fileInputRef = useRef(null)

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(recent))
    } catch {
      // Ignore storage failures.
    }
  }, [recent])

  const openFiles = (files, mode = 'open') => {
    const list = Array.from(files || [])
    if (!list.length) return
    setInitialFiles(list)
    setInitialMode(mode)
    setSessionKey((key) => key + 1)
    setView('editor')
  }

  const handleDocumentOpened = ({ name, pageCount, size }) => {
    setRecent((current) =>
      [{ name, pageCount, size, openedAt: Date.now() }, ...current.filter((item) => item.name !== name)].slice(0, 6),
    )
  }

  return (
    <>
      {view === 'landing' ? (
        <LandingPage
          onFiles={(files) => openFiles(files)}
          onOpenClick={() => fileInputRef.current?.click()}
          theme={theme}
          toggleTheme={toggleTheme}
          recent={recent}
          onClearRecent={() => setRecent([])}
          opening={false}
        />
      ) : (
        <EditorWorkspace
          key={sessionKey}
          initialFiles={initialFiles}
          initialMode={initialMode}
          theme={theme}
          toggleTheme={toggleTheme}
          notify={notify}
          onDocumentOpened={handleDocumentOpened}
          onClose={() => {
            setView('landing')
            setInitialFiles([])
          }}
        />
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          if (event.target.files?.length) openFiles(event.target.files)
          event.target.value = ''
        }}
      />
      <ToastViewport toasts={toasts.toasts} onDismiss={toasts.dismiss} />
    </>
  )
}
