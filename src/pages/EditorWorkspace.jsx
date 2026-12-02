import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  Check,
  Download,
  Expand,
  FilePlus2,
  FileStack,
  FileText,
  Keyboard,
  LockKeyhole,
  Moon,
  PanelLeft,
  Save,
  ScanSearch,
  Scissors,
  Settings2,
  Sun,
  Undo2,
  Redo2,
  X,
} from 'lucide-react'
import { Badge } from '../components/Badge.jsx'
import { Button, IconButton } from '../components/Button.jsx'
import { ConfirmDialog } from '../components/ConfirmDialog.jsx'
import { Dropdown } from '../components/Dropdown.jsx'
import { Input } from '../components/Input.jsx'
import { Label } from '../components/Label.jsx'
import { LoadingSpinner } from '../components/LoadingSpinner.jsx'
import { Logo } from '../components/Logo.jsx'
import { Modal } from '../components/Modal.jsx'
import { useHistory } from '../hooks/useHistory.js'
import { useHotkeys } from '../hooks/useHotkeys.js'
import { AnnotationToolbar } from '../features/annotations/AnnotationToolbar.jsx'
import { PropertiesPanel } from '../features/annotations/PropertiesPanel.jsx'
import { SignatureModal } from '../features/annotations/SignatureModal.jsx'
import { loadSourceFromFile, releaseSource } from '../features/editor/documentLoader.js'
import {
  addAnnotations,
  appendPages,
  documentMetadata,
  makeBlankPage,
  makePage,
  pageDimensions,
  removeAnnotations,
  removePages,
  reorderPages,
  replaceAnnotations,
  rotatePages,
  duplicatePages,
  totalRotation,
} from '../features/editor/editorModel.js'
import { ExportDialog } from '../features/export/ExportDialog.jsx'
import { buildPdf, verifyPdfBytes } from '../features/export/exportPdf.js'
import { PageSidebar } from '../features/page-management/PageSidebar.jsx'
import { TextExtractionDialog } from '../features/text-edit/TextExtractionDialog.jsx'
import { PDFViewer } from '../features/pdf-viewer/PDFViewer.jsx'
import { PageNavigation } from '../features/pdf-viewer/PageNavigation.jsx'
import { SearchBar } from '../features/pdf-viewer/SearchBar.jsx'
import { getPageTextItems } from '../lib/pdf.js'
import { runOcrOnDocument, terminateOcrWorker } from '../features/ocr/ocr.js'
import { createAnnotation } from '../utils/annotations.js'
import { displayDimensions } from '../utils/coordinates.js'
import { clamp, downloadBlob, parsePageRanges, readFileAsDataUrl, safeName } from '../utils/helpers.js'

const NO_INFO = { pageCount: 0, dimensions: '—', pageSize: '—', rotations: [], uniqueSizes: [] }

export function EditorWorkspace({
  initialFiles,
  initialMode = 'open',
  theme,
  toggleTheme,
  notify,
  onDocumentOpened,
  onClose,
}) {
  const history = useHistory(null)
  const doc = history.state
  const docRef = useRef(null)
  docRef.current = doc
  const notifyRef = useRef(notify)
  notifyRef.current = notify

  const [currentPage, setCurrentPage] = useState(0)
  const [selectedPages, setSelectedPages] = useState([])
  const [selectedAnnotationId, setSelectedAnnotationId] = useState(null)
  const [editingAnnotationId, setEditingAnnotationId] = useState(null)
  const [activeTool, setActiveTool] = useState('select')
  const [zoom, setZoom] = useState(1)
  const [fitMode, setFitMode] = useState(true)
  const [viewportWidth, setViewportWidth] = useState(900)
  const [busy, setBusy] = useState(false)
  const [busyLabel, setBusyLabel] = useState('Working…')
  const [progress, setProgress] = useState(0)
  const [exportOpen, setExportOpen] = useState(false)
  const [exportFilename, setExportFilename] = useState('document-edited')
  const [signatureOpen, setSignatureOpen] = useState(false)
  const [stampOpen, setStampOpen] = useState(false)
  const [stampText, setStampText] = useState('APPROVED')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [splitOpen, setSplitOpen] = useState(false)
  const [splitRanges, setSplitRanges] = useState('1-2, 3-4')
  const [textExtractOpen, setTextExtractOpen] = useState(false)
  const [extractedText, setExtractedText] = useState('')
  const [extractLoading, setExtractLoading] = useState(false)
  const [ocrResults, setOcrResults] = useState({})
  const [ocrRunning, setOcrRunning] = useState(false)
  const [ocrProgress, setOcrProgress] = useState(null)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [passwordValue, setPasswordValue] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [confirm, setConfirm] = useState(null)
  const [renaming, setRenaming] = useState(false)
  const [nameValue, setNameValue] = useState('')
  const [mobilePanel, setMobilePanel] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [activeResult, setActiveResult] = useState(-1)
  const [scanning, setScanning] = useState(false)

  const rootRef = useRef(null)
  const viewerRef = useRef(null)
  const pdfInputRef = useRef(null)
  const imageInputRef = useRef(null)
  const importModeRef = useRef('append')
  const pendingImportRef = useRef(null)
  const initializedRef = useRef(false)

  /* -------------------------------------------------------------------- OCR */

  // OCR results keyed by `ocrKey(sourceId, sourcePageIndex)`.
  const ocrResultsRef = useRef(ocrResults)
  // Number of queued/in-flight OCR jobs; one shared Tesseract worker runs serially.
  const ocrPendingRef = useRef(0)
  const ocrChainRef = useRef(Promise.resolve())

  /** Update OCR results synchronously (ref + state) so async readers see fresh data. */
  const setOcrResultsSync = useCallback((updater) => {
    const next = typeof updater === 'function' ? updater(ocrResultsRef.current) : updater
    ocrResultsRef.current = next
    setOcrResults(next)
  }, [])

  const finishOcrJob = useCallback(() => {
    ocrPendingRef.current = Math.max(0, ocrPendingRef.current - 1)
    if (ocrPendingRef.current === 0) {
      setOcrRunning(false)
      setOcrProgress(null)
    }
  }, [])

  /** Serialize OCR jobs so concurrent imports never share the worker at once. */
  const queueOcrJob = useCallback(
    (job) => {
      ocrPendingRef.current += 1
      setOcrRunning(true)
      setOcrProgress(null)
      const task = ocrChainRef.current.then(job, job).then(
        (value) => {
          finishOcrJob()
          return value
        },
        (error) => {
          finishOcrJob()
          throw error
        },
      )
      ocrChainRef.current = task.catch(() => {})
      return task
    },
    [finishOcrJob],
  )

  /* ---------------------------------------------------------------- loading */

  const processFiles = useCallback(
    async (files, mode = 'open', password = '') => {
      const list = Array.from(files || [])
      if (!list.length) return
      setBusy(true)
      setBusyLabel(mode === 'open' ? 'Opening your document…' : 'Importing PDF pages…')
      try {
        const loaded = []
        for (const file of list) {
          try {
            loaded.push(await loadSourceFromFile(file, password))
          } catch (error) {
            if (error.code === 'PASSWORD') {
              pendingImportRef.current = { files: list, mode }
              setPasswordError(password ? 'Incorrect password. Please try again.' : '')
              if (password) setPasswordValue('')
              setPasswordOpen(true)
              return
            }
            throw error
          }
        }

        const newPages = loaded.flatMap((source) =>
          Array.from({ length: source.pageCount }, (_, index) => makePage({ sourceId: source.id, sourcePageIndex: index })),
        )
        const sources = Object.fromEntries(loaded.map((source) => [source.id, source]))

        if (mode === 'open') {
          const previous = docRef.current
          if (previous) Object.values(previous.sources || {}).forEach(releaseSource)
          setOcrResultsSync({})
          history.reset({ name: loaded[0].name, pages: newPages, sources })
          setCurrentPage(0)
          setSelectedPages([])
          setSelectedAnnotationId(null)
          setEditingAnnotationId(null)
          setActiveTool('select')
          setFitMode(true)
          setZoom(1)
          setExportFilename(`${safeName(loaded[0].name)}-edited`)
          setNameValue(loaded[0].name)
          onDocumentOpened?.({
            name: loaded[0].name,
            pageCount: newPages.length,
            size: list[0].size || 0,
          })
          notifyRef.current?.success(`Opened ${loaded[0].name} — ${newPages.length} pages.`)
        } else {
          history.commit((current) => {
            if (!current) return { name: loaded[0].name, pages: newPages, sources }
            const at = mode === 'insert' ? currentPage + 1 : current.pages.length
            return appendPages(
              { ...current, sources: { ...current.sources, ...sources } },
              newPages,
              at,
            )
          })
          notifyRef.current?.success(`Imported ${newPages.length} page${newPages.length === 1 ? '' : 's'}.`)
        }
        if (loaded.some((source) => source.editError)) {
          notifyRef.current?.warning(
            'One PDF uses encryption that cannot be edited. It can be viewed, but not exported.',
          )
        }
        // Automatically OCR scanned/image-only pages in the imported PDFs;
        // pages that already have a searchable text layer are skipped.
        // OCR runs in the background and can never fail the import itself.
        queueOcrJob(async () => {
          try {
            const results = await runOcrOnDocument(
              { pages: newPages, sources },
              { onProgress: setOcrProgress },
            )
            const count = Object.keys(results).length
            if (count) {
              setOcrResultsSync((prev) => ({ ...prev, ...results }))
              notifyRef.current?.success(
                `OCR complete — ${count} scanned page${count === 1 ? '' : 's'} made searchable.`,
              )
            }
          } catch (error) {
            notifyRef.current?.error(`OCR failed: ${error?.message || 'unknown error'}`)
          }
        })
      } catch (error) {
        notifyRef.current?.error(error?.message || 'This PDF could not be opened.')
      } finally {
        setBusy(false)
        setProgress(0)
      }
    },
    [history, currentPage, onDocumentOpened, queueOcrJob, setOcrResultsSync],
  )

  useEffect(() => {
    if (initializedRef.current) return
    initializedRef.current = true
    if (initialFiles?.length) processFiles(initialFiles, initialMode)
  }, [initialFiles, initialMode, processFiles])

  /* ------------------------------------------------------------------ search */

  useEffect(() => {
    if (!doc || !searchQuery.trim()) {
      setSearchResults([])
      setActiveResult(-1)
      setScanning(false)
      return undefined
    }
    let cancelled = false
    setScanning(true)
    const timer = window.setTimeout(async () => {
      const needle = searchQuery.trim().toLowerCase()
      const found = []
      try {
        for (let index = 0; index < doc.pages.length && !cancelled; index += 1) {
          const page = doc.pages[index]
          if (page.blank) continue
          const source = doc.sources[page.sourceId]
          if (!source?.renderPdf) continue
          let items = await getPageTextItems(source.renderPdf, page.sourcePageIndex + 1)
          if (cancelled) break
          if (!items.length) {
            // Fall back to in-browser OCR results for scanned pages.
            const ocr = ocrResults[`${page.sourceId}:${page.sourcePageIndex}`]
            const ocrText = ocr?.text?.trim()
            if (ocrText) items = [ocrText]
          }
          for (const item of items) {
            if (item.toLowerCase().includes(needle)) {
              found.push({
                pageIndex: index,
                snippet: item.length > 100 ? `${item.slice(0, 100)}…` : item,
              })
            }
          }
        }
        if (!cancelled) {
          setSearchResults(found.slice(0, 200))
          setActiveResult(found.length ? 0 : -1)
        }
      } catch (error) {
        if (!cancelled) notifyRef.current?.error(`Search failed: ${error.message}`)
      } finally {
        if (!cancelled) setScanning(false)
      }
    }, 250)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [searchQuery, doc, ocrResults])

  const navigateResult = useCallback(
    (step) => {
      if (!searchResults.length) return
      const next = (activeResult + step + searchResults.length) % searchResults.length
      setActiveResult(next)
      const pageIndex = searchResults[next].pageIndex
      setCurrentPage(pageIndex)
      viewerRef.current?.scrollToPage(pageIndex)
    },
    [activeResult, searchResults],
  )

  /* --------------------------------------------------------------- geometry */

  const meta = useMemo(() => (doc ? documentMetadata(doc) : NO_INFO), [doc])
  const currentRecord = doc?.pages[Math.min(currentPage, Math.max(doc.pages.length - 1, 0))]
  const currentRotation = doc && currentRecord ? totalRotation(doc, currentRecord) : 0
  const displaySize = useMemo(
    () =>
      currentRecord && doc
        ? displayDimensions(pageDimensions(doc, currentRecord), currentRotation)
        : { width: 612, height: 792 },
    [doc, currentRecord, currentRotation],
  )
  const fitScale = useMemo(
    () => clamp((viewportWidth - 88) / displaySize.width, 0.15, 3),
    [viewportWidth, displaySize.width],
  )
  const effectiveScale = fitMode ? fitScale : zoom
  const effectiveScaleRef = useRef(effectiveScale)
  effectiveScaleRef.current = effectiveScale
  const selectedAnnotation = useMemo(() => {
    if (!doc || !selectedAnnotationId) return null
    for (const page of doc.pages) {
      const found = page.annotations.find((ann) => ann.id === selectedAnnotationId)
      if (found) return found
    }
    return null
  }, [doc, selectedAnnotationId])
  const selectedPageInfo = currentRecord
    ? {
        number: currentPage + 1,
        rotation: currentRotation,
        annotations: currentRecord.annotations.length,
      }
    : null

  const handleViewportWidth = useCallback((width) => setViewportWidth(width), [])
  const changeZoom = useCallback((delta, reset = false) => {
    setFitMode(false)
    if (reset) {
      setZoom(1)
      return
    }
    const base = effectiveScaleRef.current
    setZoom(clamp(Number((base + delta).toFixed(2)), 0.25, 4))
  }, [])
  const goToPage = useCallback((page) => {
    setCurrentPage(page)
    viewerRef.current?.scrollToPage(page)
  }, [])

  /* ------------------------------------------------------------ annotations */

  const addAnnotation = useCallback(
    (pageIndex, annotation) => {
      history.commit((current) =>
        addAnnotations(
          current,
          current.pages[pageIndex].id,
          Array.isArray(annotation) ? annotation : [annotation],
        ),
      )
    },
    [history],
  )

  const updateAnnotation = useCallback(
    (pageIndex, id, patch, options = {}) => {
      const updater = (current) => {
        const page = current.pages[pageIndex]
        if (!page) return current
        return replaceAnnotations(
          current,
          page.id,
          page.annotations.map((annotation) => (annotation.id === id ? { ...annotation, ...patch } : annotation)),
        )
      }
      if (options.live) history.live(updater)
      else history.commit(updater)
    },
    [history],
  )

  const selectAnnotation = useCallback((pageIndex, id) => {
    setSelectedAnnotationId(id)
    setEditingAnnotationId(null)
    if (id != null) setCurrentPage(pageIndex)
  }, [])

  const deleteAnnotation = useCallback(() => {
    if (!doc || !selectedAnnotationId) return
    const pageIndex = doc.pages.findIndex((page) =>
      page.annotations.some((ann) => ann.id === selectedAnnotationId),
    )
    if (pageIndex < 0) return
    history.commit((current) =>
      removeAnnotations(current, current.pages[pageIndex].id, [selectedAnnotationId]),
    )
    setSelectedAnnotationId(null)
    setEditingAnnotationId(null)
    notifyRef.current?.success('Annotation deleted.')
  }, [doc, selectedAnnotationId, history])

  const placeCenteredAnnotation = useCallback(
    (annotation, w = 0.3, h = 0.08) => {
      if (!doc) return
      const pageIndex = Math.min(currentPage, doc.pages.length - 1)
      const placed = {
        ...annotation,
        x: clamp((1 - w) / 2, 0, 1),
        y: clamp((1 - h) / 2, 0, 1),
        w,
        h,
      }
      addAnnotation(pageIndex, placed)
      setSelectedAnnotationId(placed.id)
      setActiveTool('select')
      notifyRef.current?.success(`${annotation.type === 'signature' ? 'Signature' : 'Image'} added to page ${pageIndex + 1}.`)
    },
    [doc, currentPage, addAnnotation],
  )

  const handleCustomTool = useCallback(
    (tool) => {
      if (tool === 'image') imageInputRef.current?.click()
      if (tool === 'signature') setSignatureOpen(true)
    },
    [],
  )

  const handleImageFile = useCallback(
    async (file) => {
      if (!file || !doc) return
      try {
        await new Promise((resolve, reject) => {
          const validate = file.type.startsWith('image/')
          if (!validate) reject(new Error('Please choose a PNG or JPEG image.'))
          else resolve()
        })
        const src = await readFileAsDataUrl(file)
        const image = new Image()
        await new Promise((resolve, reject) => {
          image.onload = resolve
          image.onerror = () => reject(new Error('The image could not be read.'))
          image.src = src
        })
        const widthFraction = 0.32
        const pixelWidth = widthFraction * displaySize.width
        const pixelHeight = pixelWidth * (image.height / image.width)
        const heightFraction = clamp(pixelHeight / displaySize.height, 0.02, 0.8)
        placeCenteredAnnotation(createAnnotation('image', { src }), widthFraction, heightFraction)
      } catch (error) {
        notifyRef.current?.error(error.message)
      }
    },
    [doc, displaySize, placeCenteredAnnotation],
  )

  /* ------------------------------------------------------------ page actions */

  const rotateSelected = useCallback(
    (delta, indicesArg) => {
      const indices = indicesArg ?? selectedPages
      if (!doc || !indices.length) return
      history.commit((current) =>
        rotatePages(
          current,
          indices.map((index) => current.pages[index].id).filter(Boolean),
          delta,
        ),
      )
    },
    [doc, selectedPages, history],
  )

  const duplicateSelected = useCallback(
    (indicesArg) => {
      const indices = indicesArg ?? selectedPages
      if (!doc || !indices.length) return
      history.commit((current) =>
        duplicatePages(
          current,
          indices.map((index) => current.pages[index].id).filter(Boolean),
        ),
      )
      setSelectedPages([])
      notifyRef.current?.success(`Duplicated ${indices.length} page${indices.length === 1 ? '' : 's'}.`)
    },
    [doc, selectedPages, history],
  )

  const requestDeletePages = useCallback(
    (indicesArg) => {
      const indices = indicesArg ?? selectedPages
      if (!doc || !indices.length) return
      if (indices.length >= doc.pages.length) {
        notifyRef.current?.warning('A document must keep at least one page.')
        return
      }
      setConfirm({
        title: `Delete ${indices.length} page${indices.length === 1 ? '' : 's'}?`,
        description: 'The selected pages will be removed from the document. You can still undo this while the editor is open.',
        confirmLabel: 'Delete pages',
        onConfirm: () => {
          history.commit((current) =>
            removePages(
              current,
              indices.map((index) => current.pages[index].id).filter(Boolean),
            ),
          )
          setSelectedPages([])
          setCurrentPage((value) => Math.min(value, doc.pages.length - indices.length - 1))
          setConfirm(null)
          notifyRef.current?.success('Pages deleted.')
        },
      })
    },
    [doc, selectedPages, history],
  )

  const reorder = useCallback(
    (from, to) => {
      if (!doc) return
      history.commit((current) => reorderPages(current, from, to))
      setSelectedPages([])
    },
    [doc, history],
  )

  const addBlankPage = useCallback(() => {
    if (!doc) return
    const size = pageDimensions(doc, currentRecord || doc.pages[0])
    const page = makeBlankPage(size.width, size.height)
    history.commit((current) => {
      const at = currentRecord ? Math.min(currentPage + 1, current.pages.length) : current.pages.length
      return appendPages(current, [page], at)
    })
    setSelectedPages([])
    goToPage(Math.min(currentPage + 1, doc.pages.length))
    notifyRef.current?.success('Blank page added.')
  }, [doc, currentRecord, currentPage, history, goToPage])

  const requestImport = useCallback((mode) => {
    importModeRef.current = mode
    pdfInputRef.current?.click()
  }, [])

  /* ---------------------------------------------------------------- export */

  const handleExport = useCallback(
    async ({ indices, filename, includeAnnotations = true }) => {
      if (!doc) return
      setBusy(true)
      setBusyLabel('Exporting your PDF…')
      setProgress(0)
      try {
        const bytes = await buildPdf(doc, {
          pageIndices: indices,
          includeAnnotations,
          onProgress: setProgress,
          ocrResults,
        })
        const blob = new Blob([bytes], { type: 'application/pdf' })
        downloadBlob(blob, `${filename}.pdf`)
        try {
          const reopenedPages = await verifyPdfBytes(bytes)
          if (reopenedPages !== indices.length) {
            notifyRef.current?.warning(
              `Exported PDF reopened with ${reopenedPages} pages instead of ${indices.length}.`,
            )
          }
        } catch {
          notifyRef.current?.warning('The exported PDF downloaded, but could not be verified locally.')
        }
        notifyRef.current?.success(`Saved ${filename}.pdf (${indices.length} pages).`)
        setExportOpen(false)
      } catch (error) {
        notifyRef.current?.error(`Export failed: ${error.message}`)
      } finally {
        setBusy(false)
        setProgress(0)
      }
    },
    [doc, ocrResults],
  )

  const quickSave = useCallback(() => {
    if (!doc) return
    handleExport({
      indices: doc.pages.map((_, index) => index),
      filename: safeName(doc.name),
      includeAnnotations: true,
    })
  }, [doc, handleExport])

  const exportPages = useCallback(
    (indices, label) => {
      if (!doc || !indices.length) return
      handleExport({ indices, filename: `${safeName(doc.name)}-${label}`, includeAnnotations: true })
    },
    [doc, handleExport],
  )

  const handleSplit = useCallback(async () => {
    if (!doc) return
    try {
      const ranges = parsePageRanges(splitRanges, doc.pages.length)
      if (ranges.length < 2) throw new Error('Enter at least two page ranges, separated by commas.')
      setBusy(true)
      setBusyLabel('Splitting document…')
      for (let index = 0; index < ranges.length; index += 1) {
        const { start, end } = ranges[index]
        const indices = Array.from({ length: end - start + 1 }, (_, offset) => start + offset)
        const bytes = await buildPdf(doc, { pageIndices: indices, onProgress: setProgress, ocrResults })
        downloadBlob(
          new Blob([bytes], { type: 'application/pdf' }),
          `${safeName(doc.name)}-part-${index + 1}.pdf`,
        )
      }
      notifyRef.current?.success(`Created ${ranges.length} PDF files.`)
      setSplitOpen(false)
    } catch (error) {
      notifyRef.current?.error(`Split failed: ${error.message}`)
    } finally {
      setBusy(false)
      setProgress(0)
    }
  }, [doc, splitRanges, ocrResults])

  const extractAllText = useCallback(
    async (results = ocrResultsRef.current) => {
      if (!doc) return ''
      const chunks = []
      for (let index = 0; index < doc.pages.length; index += 1) {
        const page = doc.pages[index]
        const source = page.blank ? null : doc.sources[page.sourceId]
        if (!source?.renderPdf) continue
        const items = await getPageTextItems(source.renderPdf, page.sourcePageIndex + 1)
        if (items.length) {
          chunks.push(`--- Page ${index + 1} ---\n${items.join('\n')}`)
          continue
        }
        // Fall back to in-browser OCR for scanned/image-only pages.
        const ocr = results[`${page.sourceId}:${page.sourcePageIndex}`]
        const ocrText = ocr?.text?.trim()
        if (ocrText) chunks.push(`--- Page ${index + 1} ---\n${ocrText}`)
      }
      return chunks.join('\n\n')
    },
    [doc],
  )

  const handleExtractText = useCallback(async () => {
    if (!doc) return
    setTextExtractOpen(true)
    setExtractLoading(true)
    setExtractedText('')
    try {
      // Wait for any in-flight (automatic or manual) OCR to finish first.
      await ocrChainRef.current.catch(() => {})
      setExtractedText(await extractAllText(ocrResultsRef.current))
    } catch (error) {
      notifyRef.current?.error(`Text extraction failed: ${error.message}`)
    } finally {
      setExtractLoading(false)
    }
  }, [doc, extractAllText])

  /* -------------------------------------------------------------------- OCR */

  const handleRunOcr = useCallback(
    async ({ reExtract = false } = {}) => {
      const currentDoc = docRef.current
      if (!currentDoc || ocrPendingRef.current > 0) return
      try {
        const { count, merged } = await queueOcrJob(async () => {
          const results = await runOcrOnDocument(currentDoc, {
            skipKeys: new Set(Object.keys(ocrResultsRef.current)),
            onProgress: setOcrProgress,
          })
          const merged = { ...ocrResultsRef.current, ...results }
          setOcrResultsSync(merged)
          return { count: Object.keys(results).length, merged }
        })
        if (count) {
          notifyRef.current?.success(`OCR complete — ${count} scanned page${count === 1 ? '' : 's'} made searchable.`)
        } else {
          notifyRef.current?.info('No scanned pages needing OCR were found.')
        }
        if (reExtract) {
          setExtractLoading(true)
          try {
            setExtractedText(await extractAllText(merged))
          } finally {
            setExtractLoading(false)
          }
        }
      } catch (error) {
        notifyRef.current?.error(`OCR failed: ${error.message}`)
      }
    },
    [queueOcrJob, extractAllText, setOcrResultsSync],
  )

  /* -------------------------------------------------------------- lifecycle */

  useEffect(() => () => { terminateOcrWorker() }, [])

  const requestClose = useCallback(() => {
    setConfirm({
      title: 'Close this document?',
      description: 'Your changes will be cleared from memory. Download the PDF first if you want to keep your edits.',
      confirmLabel: 'Close document',
      onConfirm: () => {
        const current = docRef.current
        if (current) Object.values(current.sources || {}).forEach(releaseSource)
        history.reset(null)
        onClose?.()
      },
    })
  }, [history, onClose])

  const commitRename = useCallback(() => {
    if (!doc) return
    const name = safeName(nameValue)
    if (name && name !== doc.name) {
      history.commit((current) => ({ ...current, name: `${name}.pdf` }))
      notifyRef.current?.success('Document renamed.')
    }
    setRenaming(false)
  }, [doc, nameValue, history])

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) rootRef.current?.requestFullscreen?.().catch(() => {})
    else document.exitFullscreen?.()
  }, [])

  /* --------------------------------------------------------------- shortcuts */

  const handlers = useMemo(() => {
    const setTool = (id) => {
      setActiveTool(id)
      setEditingAnnotationId(null)
    }
    const common = {
      'mod+o': () => requestImport('append'),
      'mod+s': () => quickSave(),
      'mod+f': () => document.querySelector('[aria-label="Search text in PDF"]')?.focus(),
      'mod+z': () => history.undo(),
      'mod+shift+z': () => history.redo(),
      'mod+y': () => history.redo(),
      escape: () => {
        setSelectedAnnotationId(null)
        setEditingAnnotationId(null)
        setActiveTool('select')
        setMobilePanel(null)
        setSearchQuery('')
      },
      delete: () => deleteAnnotation(),
      backspace: () => deleteAnnotation(),
      '+': () => changeZoom(0.1),
      equal: () => changeZoom(0.1),
      '-': () => changeZoom(-0.1),
      arrowleft: () => goToPage(Math.max(currentPage - 1, 0)),
      arrowright: () => goToPage(Math.min(currentPage + 1, (doc?.pages.length || 1) - 1)),
      v: () => setTool('select'),
      t: () => setTool('text'),
      h: () => setTool('highlight'),
      u: () => setTool('underline'),
      s: () => setTool('strikethrough'),
      r: () => setTool('rect'),
      o: () => setTool('ellipse'),
      l: () => setTool('line'),
      d: () => setTool('freehand'),
      n: () => setTool('note'),
      i: () => handleCustomTool('image'),
      g: () => handleCustomTool('signature'),
      p: () => setTool('stamp'),
      e: () => setTool('date'),
      m: () => setTool('editText'),
    }
    return common
  }, [currentPage, doc, changeZoom, deleteAnnotation, goToPage, handleCustomTool, history, quickSave, requestImport])

  useHotkeys(handlers, !busy && !passwordOpen && !confirm && !settingsOpen)

  if (!doc) return null

  return (
    <div ref={rootRef} className="flex h-screen min-h-0 w-full flex-col overflow-hidden bg-slate-50 dark:bg-slate-950">
      <header className="flex shrink-0 flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-2 py-2 dark:border-slate-800 dark:bg-slate-900 sm:h-14 sm:flex-nowrap sm:px-3 sm:py-0">
        <IconButton size="icon-sm" aria-label="Close document and go home" onClick={requestClose}>
          <ArrowLeft className="h-4 w-4" />
        </IconButton>
        <Logo compact className="hidden lg:flex" />

        <div className="flex min-w-0 max-w-56 items-center gap-1.5">
          {renaming ? (
            <Input
              autoFocus
              value={nameValue}
              onChange={(event) => setNameValue(event.target.value)}
              onBlur={commitRename}
              onKeyDown={(event) => {
                if (event.key === 'Enter') commitRename()
                if (event.key === 'Escape') setRenaming(false)
              }}
              className="h-8 text-sm"
              aria-label="Document name"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setNameValue(doc.name.replace(/\.pdf$/i, ''))
                setRenaming(true)
              }}
              title="Rename document"
              className="max-w-48 truncate rounded-md px-1.5 py-1 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              {doc.name}
            </button>
          )}
          <Badge variant="neutral" className="hidden sm:inline-flex">{doc.pages.length} pages</Badge>
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          <IconButton size="icon-sm" aria-label="Toggle pages panel" className="md:hidden" onClick={() => setMobilePanel(mobilePanel === 'pages' ? null : 'pages')}>
            <PanelLeft className="h-4 w-4" />
          </IconButton>
          <SearchBar
            query={searchQuery}
            onQueryChange={setSearchQuery}
            results={searchResults}
            activeIndex={activeResult}
            onNavigate={navigateResult}
            onPick={(index) => {
              setActiveResult(index)
              goToPage(searchResults[index].pageIndex)
            }}
            scanning={scanning}
            className="hidden sm:block"
          />
          <div className="hidden items-center gap-0.5 lg:flex">
            <IconButton size="icon-sm" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!history.canUndo} onClick={history.undo}>
              <Undo2 className="h-4 w-4" />
            </IconButton>
            <IconButton size="icon-sm" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!history.canRedo} onClick={history.redo}>
              <Redo2 className="h-4 w-4" />
            </IconButton>
          </div>
          <PageNavigation
            currentPage={currentPage}
            totalPages={doc.pages.length}
            onPageChange={goToPage}
            zoom={effectiveScale}
            onZoom={changeZoom}
            onFit={() => setFitMode(true)}
            className="hidden sm:flex"
          />
          <IconButton size="icon-sm" aria-label="Save" title="Save (Ctrl+S)" onClick={quickSave} className="hidden sm:inline-flex">
            <Save className="h-4 w-4" />
          </IconButton>
          <Button size="sm" variant="primary" onClick={() => setExportOpen(true)} className="hidden sm:inline-flex">
            <Download className="h-4 w-4" /> Export
          </Button>
          <Dropdown
            label=""
            size="icon-sm"
            variant="ghost"
            align="right"
            className="shrink-0"
            items={[
              { id: 'save', label: 'Save PDF', icon: Save, onClick: quickSave },
              { id: 'export', label: 'Export options…', icon: Download, onClick: () => setExportOpen(true) },
              { separator: true },
              { id: 'merge', label: 'Merge / append PDF', icon: FileStack, onClick: () => requestImport('append') },
              { id: 'insert', label: 'Insert pages after current', icon: FilePlus2, onClick: () => requestImport('insert') },
              { id: 'split', label: 'Split by page ranges', icon: Scissors, onClick: () => setSplitOpen(true) },
              { id: 'extract', label: 'Extract selected pages', icon: Download, disabled: !selectedPages.length, onClick: () => exportPages(selectedPages, 'extracted') },
              { id: 'extract-text', label: 'Extract all text', icon: FileText, onClick: handleExtractText },
              {
                id: 'run-ocr',
                label: ocrRunning ? 'Running OCR…' : 'Run OCR on scanned pages',
                icon: ScanSearch,
                disabled: ocrRunning,
                onClick: () => handleRunOcr(),
              },
              { separator: true },
              { id: 'fullscreen', label: 'Toggle fullscreen', icon: Expand, onClick: toggleFullscreen },
              { id: 'settings', label: 'Settings & shortcuts', icon: Settings2, onClick: () => setSettingsOpen(true) },
              { id: 'close', label: 'Close document', icon: X, onClick: requestClose, danger: true },
            ]}
          />
          <IconButton
            size="icon-sm"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={toggleTheme}
            className="hidden sm:inline-flex"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </IconButton>
        </div>
      </header>

      <AnnotationToolbar
        orientation="horizontal"
        className="flex sm:hidden"
        activeTool={activeTool}
        onToolChange={setActiveTool}
        onCustomTool={handleCustomTool}
        onUndo={history.undo}
        onRedo={history.redo}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        onDelete={deleteAnnotation}
        canDelete={Boolean(selectedAnnotation)}
      />

      <div className="flex shrink-0 items-center justify-center border-b border-slate-200 bg-white px-2 py-1.5 dark:border-slate-800 dark:bg-slate-900 sm:hidden">
        <PageNavigation
          currentPage={currentPage}
          totalPages={doc.pages.length}
          onPageChange={goToPage}
          zoom={effectiveScale}
          onZoom={changeZoom}
          onFit={() => setFitMode(true)}
        />
      </div>

      <div className="flex min-h-0 flex-1">
        <AnnotationToolbar
          className="hidden sm:flex"
          activeTool={activeTool}
          onToolChange={setActiveTool}
          onCustomTool={handleCustomTool}
          onUndo={history.undo}
          onRedo={history.redo}
          canUndo={history.canUndo}
          canRedo={history.canRedo}
          onDelete={deleteAnnotation}
          canDelete={Boolean(selectedAnnotation)}
        />

        <PageSidebar
          className="hidden md:flex"
          state={doc}
          selectedPages={selectedPages}
          onSelectPages={setSelectedPages}
          onPageActivate={setCurrentPage}
          onAddBlank={addBlankPage}
          onImport={() => requestImport('append')}
          onRotate={rotateSelected}
          onDuplicate={duplicateSelected}
          onDelete={requestDeletePages}
          onReorder={reorder}
          onExtract={() => exportPages(selectedPages, 'extracted')}
          onExportSelected={() => exportPages(selectedPages, 'selected')}
        />

        <main className="relative min-w-0 flex-1">
          <PDFViewer
            ref={viewerRef}
            state={doc}
            scale={effectiveScale}
            activeTool={activeTool}
            selectedAnnotationId={selectedAnnotationId}
            editingAnnotationId={editingAnnotationId}
            onSelectAnnotation={selectAnnotation}
            onSetEditingAnnotation={(pageIndex, id) => {
              setEditingAnnotationId(id)
              if (id) setCurrentPage(pageIndex)
            }}
            onAddAnnotation={addAnnotation}
            onUpdateAnnotation={updateAnnotation}
            onCheckpoint={history.checkpoint}
            onToolConsumed={() => setActiveTool('select')}
            onPageChange={setCurrentPage}
            onViewportWidth={handleViewportWidth}
            onMissingText={() =>
              notifyRef.current?.warning('No searchable text at that position. Try another spot, or run OCR on scanned pages first.')
            }
            ocrResults={ocrResults}
          />
        </main>

        <div className="hidden w-72 shrink-0 xl:block">
          <PropertiesPanel
            annotation={selectedAnnotation}
            docInfo={meta}
            pageInfo={selectedPageInfo}
            onUpdate={(patch, options) => {
              const pageIndex = doc.pages.findIndex((page) =>
                page.annotations.some((ann) => ann.id === selectedAnnotationId),
              )
              if (pageIndex >= 0) updateAnnotation(pageIndex, selectedAnnotationId, patch, options)
            }}
            onDelete={deleteAnnotation}
            onClose={() => setSelectedAnnotationId(null)}
          />
        </div>
      </div>

      <footer className="flex h-8 shrink-0 items-center gap-4 border-t border-slate-200 bg-white px-3 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        <span className="flex items-center gap-1.5">
          <LockKeyhole className="h-3 w-3" /> Processed locally
        </span>
        <span className="hidden sm:inline">{meta.dimensions} · {meta.pageCount} pages</span>
        <span className="hidden md:inline">Page {currentPage + 1} · {Math.round(effectiveScale * 100)}% zoom</span>
        {ocrRunning && (
          <span className="flex items-center gap-1.5">
            <LoadingSpinner size="xs" />
            Running OCR{ocrProgress ? `… page ${ocrProgress.page} of ${ocrProgress.total}` : '…'}
          </span>
        )}
        <span className="ml-auto hidden lg:inline">V select · T text · H highlight · Ctrl+S save · Ctrl+F search</span>
      </footer>

      {/* Mobile drawers */}
      {mobilePanel === 'pages' && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="absolute inset-0 bg-slate-950/40" onClick={() => setMobilePanel(null)} />
          <div className="relative flex h-full w-64 flex-col bg-white shadow-xl dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 dark:border-slate-800">
              <span className="text-sm font-semibold">Pages</span>
              <IconButton size="icon-sm" aria-label="Close pages panel" onClick={() => setMobilePanel(null)}>
                <X className="h-4 w-4" />
              </IconButton>
            </div>
            <div className="min-h-0 flex-1">
              <PageSidebar
                className="h-full w-full border-r-0"
                state={doc}
                selectedPages={selectedPages}
                onSelectPages={setSelectedPages}
                onPageActivate={(index) => {
                  setCurrentPage(index)
                  viewerRef.current?.scrollToPage(index)
                }}
                onAddBlank={addBlankPage}
                onImport={() => requestImport('append')}
                onRotate={rotateSelected}
                onDuplicate={duplicateSelected}
                onDelete={requestDeletePages}
                onReorder={reorder}
                onExtract={() => exportPages(selectedPages, 'extracted')}
                onExportSelected={() => exportPages(selectedPages, 'selected')}
              />
            </div>
          </div>
        </div>
      )}
      {mobilePanel === 'properties' && (
        <div className="fixed inset-0 z-50 flex xl:hidden">
          <div className="absolute inset-0 bg-slate-950/40" onClick={() => setMobilePanel(null)} />
          <div className="relative ml-auto flex h-full w-72 flex-col bg-white shadow-xl dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 dark:border-slate-800">
              <span className="text-sm font-semibold">Properties</span>
              <IconButton size="icon-sm" aria-label="Close properties panel" onClick={() => setMobilePanel(null)}>
                <X className="h-4 w-4" />
              </IconButton>
            </div>
            <div className="min-h-0 flex-1">
              <PropertiesPanel
                annotation={selectedAnnotation}
                docInfo={meta}
                pageInfo={selectedPageInfo}
                onUpdate={(patch, options) => {
                  const pageIndex = doc.pages.findIndex((page) =>
                    page.annotations.some((ann) => ann.id === selectedAnnotationId),
                  )
                  if (pageIndex >= 0) updateAnnotation(pageIndex, selectedAnnotationId, patch, options)
                }}
                onDelete={deleteAnnotation}
                onClose={() => setSelectedAnnotationId(null)}
                onExtractText={handleExtractText}
              />
            </div>
          </div>
        </div>
      )}

      {/* A compact properties trigger for narrow screens */}
      <button
        type="button"
        onClick={() => setMobilePanel('properties')}
        className="fixed bottom-12 right-3 z-30 rounded-full bg-slate-900 px-3 py-2 text-xs font-medium text-white shadow-lg xl:hidden"
      >
        Properties
      </button>

      {/* Hidden file inputs */}
      <input
        ref={pdfInputRef}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const files = Array.from(event.target.files || [])
          if (files.length) processFiles(files, importModeRef.current)
          event.target.value = ''
        }}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          if (event.target.files?.[0]) handleImageFile(event.target.files[0])
          event.target.value = ''
        }}
      />

      {/* Dialogs */}
      <ExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        onExport={handleExport}
        filename={exportFilename}
        onFilenameChange={setExportFilename}
        pageCount={doc.pages.length}
        selectedPages={selectedPages}
        busy={busy && exportOpen}
        progress={progress}
      />

      <SignatureModal
        open={signatureOpen}
        onClose={() => setSignatureOpen(false)}
        onSave={(src) => placeCenteredAnnotation(createAnnotation('signature', { src }), 0.36, 0.36 * displaySize.width * (200 / 520) / displaySize.height)}
      />

      <Modal
        open={stampOpen}
        onClose={() => setStampOpen(false)}
        title="Custom stamp"
        description="Add a text stamp to the current page."
        size="sm"
        footer={
          <>
            <Button onClick={() => setStampOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                const text = stampText.trim()
                if (!text) return
                placeCenteredAnnotation(
                  createAnnotation('stamp', { text, color: '#dc2626', stroke: '#dc2626' }),
                  clamp(text.length * 0.012 + 0.12, 0.18, 0.6),
                  0.09,
                )
                setStampOpen(false)
              }}
            >
              Add stamp
            </Button>
          </>
        }
      >
        <Label htmlFor="stamp-text">Stamp text</Label>
        <Input id="stamp-text" value={stampText} onChange={(event) => setStampText(event.target.value)} autoFocus />
      </Modal>

      <TextExtractionDialog
        open={textExtractOpen}
        onClose={() => setTextExtractOpen(false)}
        text={extractedText}
        loading={extractLoading}
        filename={doc.name}
        ocrRunning={ocrRunning}
        ocrProgress={ocrProgress}
        onRunOcr={() => handleRunOcr({ reExtract: true })}
      />

      <Modal
        open={splitOpen}
        onClose={() => setSplitOpen(false)}
        title="Split PDF"
        description="Enter page ranges separated by commas. Each range becomes a separate downloaded PDF."
        size="md"
        footer={
          <>
            <Button onClick={() => setSplitOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSplit} disabled={busy}>Split & download</Button>
          </>
        }
      >
        <Label htmlFor="split-ranges">Page ranges</Label>
        <Input id="split-ranges" value={splitRanges} onChange={(event) => setSplitRanges(event.target.value)} placeholder="1-2, 3-4, 5" />
        <p className="mt-2 text-xs text-slate-500">Document has {doc.pages.length} pages.</p>
      </Modal>

      <Modal
        open={passwordOpen}
        onClose={() => setPasswordOpen(false)}
        title="Password-protected PDF"
        description="This document requires a password to open. The password is used locally and is never stored."
        size="sm"
        footer={
          <>
            <Button onClick={() => setPasswordOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                const pending = pendingImportRef.current
                if (pending) processFiles(pending.files, pending.mode, passwordValue)
                setPasswordOpen(false)
              }}
            >
              Unlock
            </Button>
          </>
        }
      >
        <Label htmlFor="pdf-password">PDF password</Label>
        <Input
          id="pdf-password"
          type="password"
          value={passwordValue}
          onChange={(event) => setPasswordValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              const pending = pendingImportRef.current
              if (pending) processFiles(pending.files, pending.mode, passwordValue)
              setPasswordOpen(false)
            }
          }}
          autoFocus
        />
        {passwordError && <p className="mt-2 text-xs text-red-600">{passwordError}</p>}
      </Modal>

      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Settings & shortcuts"
        description="Editor preferences and keyboard shortcuts."
        size="md"
        footer={<Button onClick={() => setSettingsOpen(false)}>Done</Button>}
      >
        <div className="space-y-5">
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Appearance</h3>
            <div className="flex gap-2">
              <Button size="sm" variant={theme === 'light' ? 'primary' : 'secondary'} onClick={() => theme !== 'light' && toggleTheme()}>
                <Sun className="h-4 w-4" /> Light
              </Button>
              <Button size="sm" variant={theme === 'dark' ? 'primary' : 'secondary'} onClick={() => theme !== 'dark' && toggleTheme()}>
                <Moon className="h-4 w-4" /> Dark
              </Button>
            </div>
          </div>
          <div>
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
              <Keyboard className="h-3.5 w-3.5" /> Keyboard shortcuts
            </h3>
            <div className="grid gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
              {[
                ['Open PDF', 'Ctrl / ⌘ + O'],
                ['Save PDF', 'Ctrl / ⌘ + S'],
                ['Undo / Redo', 'Ctrl+Z / Ctrl+Shift+Z'],
                ['Find text', 'Ctrl / ⌘ + F'],
                ['Delete selection', 'Delete'],
                ['Select / Text / Draw', 'V / T / D'],
                ['Edit original text', 'M'],
                ['Highlight / Note', 'H / N'],
                ['Zoom in / out', '+ / −'],
                ['Previous / next page', '← / →'],
              ].map(([label, shortcut]) => (
                <div key={label} className="flex items-center justify-between gap-3 border-b border-slate-100 py-1 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-300">{label}</span>
                  <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800 dark:text-slate-300">{shortcut}</kbd>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
            <div className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
              <Check className="h-3.5 w-3.5 text-emerald-500" /> Local processing
            </div>
            <p className="mt-1">No document data is sent to any server. Closing the document clears it from memory.</p>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={confirm?.onConfirm}
        title={confirm?.title}
        description={confirm?.description}
        confirmLabel={confirm?.confirmLabel}
      />

      {busy && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/30 backdrop-blur-[1px]">
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-slate-200 bg-white px-8 py-7 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <LoadingSpinner size="lg" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{busyLabel}</p>
            {progress > 0 && (
              <div className="h-1.5 w-48 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${progress}%` }} />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
