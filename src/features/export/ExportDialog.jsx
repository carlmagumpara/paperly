import React, { useMemo, useState } from 'react'
import { Download, FileOutput } from 'lucide-react'
import { Button } from '../../components/Button.jsx'
import { Checkbox } from '../../components/Checkbox.jsx'
import { Input } from '../../components/Input.jsx'
import { Label } from '../../components/Label.jsx'
import { Modal } from '../../components/Modal.jsx'
import { Tabs } from '../../components/Tabs.jsx'
import { parsePageRanges, rangesToIndices, safeName } from '../../utils/helpers.js'

export function ExportDialog({ open, onClose, onExport, filename, onFilenameChange, pageCount, selectedPages, busy, progress }) {
  const [scope, setScope] = useState('all')
  const [range, setRange] = useState('')
  const [includeAnnotations, setIncludeAnnotations] = useState(true)
  const [submitError, setSubmitError] = useState('')

  const rangeError = useMemo(() => {
    if (scope !== 'range' || !range.trim()) return ''
    try {
      const indices = rangesToIndices(parsePageRanges(range, pageCount))
      return indices.length ? '' : 'Enter at least one page.'
    } catch (reason) {
      return reason.message
    }
  }, [scope, range, pageCount])

  let indices = []
  if (scope === 'all') indices = Array.from({ length: pageCount }, (_, index) => index)
  if (scope === 'selected') indices = [...selectedPages].sort((a, b) => a - b)
  if (scope === 'range' && !rangeError) indices = rangesToIndices(parsePageRanges(range, pageCount))

  const handleExport = () => {
    try {
      if (!indices.length) throw new Error('Select at least one page to export.')
      if (!safeName(filename)) throw new Error('Enter a filename.')
      setSubmitError('')
      onExport({ indices, filename: safeName(filename), includeAnnotations })
    } catch (reason) {
      setSubmitError(reason.message)
    }
  }

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      title="Export PDF"
      description="Choose which pages to include. Everything is processed locally in your browser."
      size="md"
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="primary" onClick={handleExport} disabled={busy || !indices.length}>
            <Download className="h-4 w-4" />
            {busy ? `Exporting ${progress}%` : 'Download PDF'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div>
          <Label htmlFor="export-filename">Filename</Label>
          <div className="mt-1.5 flex items-center gap-2">
            <Input
              id="export-filename"
              value={filename}
              onChange={(event) => onFilenameChange(event.target.value)}
              placeholder="my-document"
            />
            <span className="text-sm text-slate-400">.pdf</span>
          </div>
        </div>

        <div>
          <Label>Pages</Label>
          <Tabs
            className="mt-1.5"
            size="sm"
            value={scope}
            onChange={(value) => {
              setScope(value)
              setSubmitError('')
            }}
            tabs={[
              { id: 'all', label: 'All pages' },
              { id: 'selected', label: `Selected${selectedPages.length ? ` (${selectedPages.length})` : ''}` },
              { id: 'range', label: 'Page range' },
            ]}
          />
          {scope === 'range' && (
            <div className="mt-3">
              <Input
                value={range}
                onChange={(event) => setRange(event.target.value)}
                placeholder="e.g. 1-3, 5, 8-10"
                invalid={Boolean(rangeError)}
                aria-label="Page range"
              />
              <p className={`mt-1.5 text-xs ${rangeError ? 'text-red-600 dark:text-red-400' : 'text-slate-500 dark:text-slate-400'}`}>
                {rangeError || 'Pages are written in document order.'}
              </p>
            </div>
          )}
          {scope === 'selected' && !selectedPages.length && (
            <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">No pages selected in the sidebar yet.</p>
          )}
        </div>

        <Checkbox
          checked={includeAnnotations}
          onChange={setIncludeAnnotations}
          label="Include edits and annotations"
          description="Text, shapes, drawings, images and signatures added in this editor."
        />

        {submitError && <p className="text-xs text-red-600 dark:text-red-400">{submitError}</p>}

        <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
          <FileOutput className="h-4 w-4 shrink-0" />
          <span>{indices.length} page{indices.length === 1 ? '' : 's'} will be included. Original page content is preserved.</span>
        </div>
        {busy && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div className="h-full rounded-full bg-brand-500 transition-all duration-200" style={{ width: `${progress}%` }} />
          </div>
        )}
      </div>
    </Modal>
  )
}
