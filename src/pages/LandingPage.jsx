import React from 'react'
import {
  ArrowRight,
  Clock3,
  FileStack,
  Highlighter,
  Layers3,
  LockKeyhole,
  Moon,
  PenLine,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react'
import { Badge } from '../components/Badge.jsx'
import { Button, IconButton } from '../components/Button.jsx'
import { FileUploader } from '../components/FileUploader.jsx'
import { Logo } from '../components/Logo.jsx'
import { LoadingSpinner } from '../components/LoadingSpinner.jsx'
import { formatBytes } from '../utils/helpers.js'

const FEATURES = [
  {
    icon: PenLine,
    title: 'Edit with precision',
    description: 'Add text, shapes, images and signatures. Move, resize and style every element you add.',
  },
  {
    icon: Highlighter,
    title: 'Annotate freely',
    description: 'Highlight, underline, strike through, draw freehand, or leave sticky notes on any page.',
  },
  {
    icon: Layers3,
    title: 'Organise pages',
    description: 'Reorder, rotate, duplicate, split, merge and extract pages with simple drag and drop.',
  },
  {
    icon: FileStack,
    title: 'Export with confidence',
    description: 'Download a valid PDF with original content, page order and all of your edits intact.',
  },
]

export function LandingPage({ onFiles, onOpenClick, theme, toggleTheme, recent, onClearRecent, opening }) {
  return (
    <div className="scrollbar-thin min-h-screen overflow-y-auto bg-slate-50 dark:bg-slate-950">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur dark:border-slate-800 dark:bg-slate-900/85">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav className="flex items-center gap-2">
            <a href="#features" className="hidden px-3 py-2 text-sm text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white sm:block">
              Features
            </a>
            <a href="#privacy" className="hidden px-3 py-2 text-sm text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white sm:block">
              Privacy
            </a>
            <IconButton
              size="icon"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={toggleTheme}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </IconButton>
            <Button variant="primary" size="sm" onClick={onOpenClick} className="hidden sm:inline-flex">
              <Upload className="h-4 w-4" /> Open a PDF
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <section className="flex flex-col items-center pt-14 pb-10 text-center sm:pt-20">
          <Badge variant="brand" className="mb-5">
            <ShieldCheck className="h-3.5 w-3.5" /> Private by design · no account needed
          </Badge>
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]">
            Edit PDFs. Simply and Securely.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
            Annotate, reorganise and export PDF documents right in your browser. Your files are processed locally — they are never uploaded to a server.
          </p>
          <Button variant="primary" size="lg" onClick={onOpenClick} className="mt-7">
            Open a PDF <ArrowRight className="h-4 w-4" />
          </Button>
          <p className="mt-3 text-xs text-slate-400">PDF up to 60 MB · password-protected files supported for viewing</p>
        </section>

        <section aria-label="Upload a PDF" className="relative">
          <FileUploader onFiles={onFiles} disabled={opening}>
            {opening ? (
              <div className="flex flex-col items-center gap-4 py-8">
                <LoadingSpinner size="lg" label="Opening your document…" />
                <p className="text-xs text-slate-500">Reading pages and preparing the editor</p>
              </div>
            ) : undefined}
          </FileUploader>
        </section>

        {recent.length > 0 && (
          <section className="mt-8">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                <Clock3 className="h-4 w-4 text-slate-400" /> Recently opened
              </h2>
              <Button size="xs" variant="ghost" onClick={onClearRecent}>
                <Trash2 className="h-3.5 w-3.5" /> Clear
              </Button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {recent.map((item) => (
                <button
                  key={`${item.name}-${item.openedAt}`}
                  type="button"
                  onClick={onOpenClick}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition-colors hover:border-brand-300 hover:bg-brand-50/40 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-brand-700 dark:hover:bg-brand-900/20"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    <FileStack className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-700 dark:text-slate-200">{item.name}</span>
                    <span className="block text-[11px] text-slate-400">
                      {item.pageCount} pages · {formatBytes(item.size || 0)} · {new Date(item.openedAt).toLocaleDateString()}
                    </span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-300" />
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-slate-400">Only file details are saved locally — never the document contents.</p>
          </section>
        )}

        <section id="features" className="mt-20 scroll-mt-24">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Everything you need to work with PDFs</h2>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">A focused workspace with tools that actually work.</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <article
                key={title}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-300">
                  <Icon className="h-5 w-5" strokeWidth={1.8} />
                </span>
                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="privacy" className="mt-16 scroll-mt-24">
          <div className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-300">
              <LockKeyhole className="h-5 w-5" />
            </span>
            <div className="flex-1">
              <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Your documents stay on your device</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                PDFs are read and written entirely in your browser using local JavaScript libraries. Nothing is uploaded, no account is created, and document contents are never saved to local storage. Closing a document clears it from memory.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-400 dark:border-slate-800">
        Paperly · A private, browser-based PDF editor
      </footer>
    </div>
  )
}
