import React, { useState } from 'react'
import { Check, ClipboardCopy, Download, FileText } from 'lucide-react'
import { Button } from '../../components/Button.jsx'
import { LoadingSpinner } from '../../components/LoadingSpinner.jsx'
import { Modal } from '../../components/Modal.jsx'
import { TextArea } from '../../components/TextArea.jsx'
import { downloadBlob, safeName } from '../../utils/helpers.js'

export function TextExtractionDialog({ open, onClose, text, loading, filename }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const area = document.createElement('textarea')
      area.value = text
      document.body.appendChild(area)
      area.select()
      document.execCommand('copy')
      area.remove()
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Extracted text"
      description="Searchable text found in the original document. Editable overlays you add are not included."
      size="lg"
      footer={
        <>
          <Button onClick={onClose}>Close</Button>
          <Button onClick={copy} disabled={loading || !text}>
            {copied ? <Check className="h-4 w-4" /> : <ClipboardCopy className="h-4 w-4" />}
            {copied ? 'Copied' : 'Copy all'}
          </Button>
          <Button
            variant="primary"
            disabled={loading || !text}
            onClick={() => downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), `${safeName(filename)}-text.txt`)}
          >
            <Download className="h-4 w-4" /> Download .txt
          </Button>
        </>
      }
    >
      {loading ? (
        <div className="py-16 text-center">
          <LoadingSpinner label="Extracting text from every page…" className="justify-center" />
        </div>
      ) : text ? (
        <TextArea
          readOnly
          value={text}
          rows={16}
          aria-label="Extracted PDF text"
          className="scrollbar-thin font-mono text-xs leading-relaxed"
        />
      ) : (
        <div className="flex flex-col items-center gap-3 py-14 text-center text-sm text-slate-500">
          <FileText className="h-8 w-8 text-slate-300" />
          <p>No searchable text was found in this document.</p>
          <p className="text-xs">Scanned or image-only PDFs need OCR before their text can be extracted.</p>
        </div>
      )}
    </Modal>
  )
}
