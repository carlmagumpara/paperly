import React from 'react'
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  FileText,
  Info,
  MousePointerClick,
  Trash2,
} from 'lucide-react'
import { Badge } from '../../components/Badge.jsx'
import { Button } from '../../components/Button.jsx'
import { Input } from '../../components/Input.jsx'
import { Label } from '../../components/Label.jsx'
import { TextArea } from '../../components/TextArea.jsx'
import { cn } from '../../lib/cn.js'
import { supportsFill, supportsStroke, supportsText } from '../../utils/annotations.js'
import { COLOR_PRESETS, FONT_FAMILIES, FONT_WEIGHTS, HIGHLIGHT_COLORS } from '../../utils/constants.js'
import { clamp } from '../../utils/helpers.js'

function Section({ title, children, className }) {
  return (
    <section className={cn('border-b border-slate-100 px-4 py-4 dark:border-slate-800', className)}>
      <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">{title}</h3>
      <div className="space-y-3">{children}</div>
    </section>
  )
}

function ColorField({ label, value, onChange, presets = COLOR_PRESETS, allowTransparent }) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="mt-1.5 flex items-center gap-2">
        <input
          type="color"
          aria-label={label}
          value={/^#[0-9a-f]{6}$/i.test(value || '') ? value : '#000000'}
          onChange={(event) => onChange(event.target.value)}
          className="h-8 w-9 cursor-pointer rounded-md border border-slate-200 bg-transparent p-0.5 dark:border-slate-700"
        />
        <Input value={value || ''} onChange={(event) => onChange(event.target.value)} className="h-8 flex-1 font-mono text-xs" />
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {presets.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={`Set ${label.toLowerCase()} to ${color}`}
            onClick={() => onChange(color)}
            className={cn(
              'h-5 w-5 rounded-full border border-slate-300/70 transition-transform hover:scale-110 dark:border-slate-600',
              value === color && 'ring-2 ring-brand-500 ring-offset-1 dark:ring-offset-slate-900',
            )}
            style={{ backgroundColor: color }}
          />
        ))}
        {allowTransparent && (
          <button
            type="button"
            onClick={() => onChange('transparent')}
            className={cn(
              'h-5 rounded-md border border-slate-300 px-1.5 text-[10px] text-slate-500 dark:border-slate-600',
              value === 'transparent' && 'ring-2 ring-brand-500',
            )}
          >
            None
          </button>
        )}
      </div>
    </div>
  )
}

function NumberField({ label, value, onChange, min, max, step = 1, suffix }) {
  return (
    <div className="min-w-0 flex-1">
      <Label>{label}</Label>
      <div className="relative mt-1.5">
        <Input
          type="number"
          value={Number.isFinite(value) ? Number(value.toFixed(2)) : 0}
          min={min}
          max={max}
          step={step}
          onChange={(event) => {
            const next = Number(event.target.value)
            if (Number.isFinite(next)) onChange(clamp(next, min, max))
          }}
          className="h-8 pr-7 text-xs"
        />
        {suffix && <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">{suffix}</span>}
      </div>
    </div>
  )
}

export function PropertiesPanel({ annotation, docInfo, pageInfo, onUpdate, onDelete, onClose, onExtractText }) {
  return (
    <aside
      aria-label="Properties panel"
      className="scrollbar-thin flex h-full w-full flex-col overflow-y-auto border-l border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 dark:border-slate-800">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Properties</h2>
        {annotation && (
          <Button size="icon-sm" variant="ghost" onClick={onClose} aria-label="Clear selection">
            ×
          </Button>
        )}
      </div>

      {annotation ? (
        <>
          <Section title="Element">
            <div className="flex items-center justify-between gap-2">
              <Badge variant="brand" className="capitalize">
                {annotation.source === 'replacement' ? 'Edited text' : annotation.type === 'redact' ? 'Text cover' : annotation.type}
              </Badge>
              <Button size="xs" variant="ghost" onClick={onDelete} className="text-red-600 dark:text-red-400">
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
            </div>
            {annotation.source === 'replacement' && (
              <p className="text-[11px] leading-relaxed text-amber-600 dark:text-amber-400">
                The original text is covered visually. Its characters remain searchable in the PDF content stream.
              </p>
            )}
            {supportsText(annotation.type) && (
              <div>
                <Label htmlFor="annotation-text">Text</Label>
                <TextArea
                  id="annotation-text"
                  rows={3}
                  value={annotation.text || ''}
                  onChange={(event) => onUpdate({ text: event.target.value })}
                  className="mt-1.5 text-xs"
                />
              </div>
            )}
          </Section>

          {(annotation.type === 'text' || annotation.type === 'date' || annotation.type === 'stamp' || annotation.type === 'note') && (
            <Section title="Typography">
              <div>
                <Label>Font family</Label>
                <select
                  value={annotation.fontFamily}
                  onChange={(event) => onUpdate({ fontFamily: event.target.value })}
                  className="mt-1.5 h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  {FONT_FAMILIES.map((font) => (
                    <option key={font.value} value={font.value}>{font.label}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <NumberField
                  label="Size"
                  value={annotation.fontSize}
                  min={6}
                  max={120}
                  suffix="pt"
                  onChange={(value) => onUpdate({ fontSize: value })}
                />
                <div className="min-w-0 flex-1">
                  <Label>Weight</Label>
                  <select
                    value={annotation.fontWeight}
                    onChange={(event) => onUpdate({ fontWeight: Number(event.target.value) })}
                    className="mt-1.5 h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    {FONT_WEIGHTS.map((weight) => (
                      <option key={weight.value} value={weight.value}>{weight.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <Label>Alignment</Label>
                <div className="mt-1.5 flex gap-1">
                  {[
                    { value: 'left', icon: AlignLeft },
                    { value: 'center', icon: AlignCenter },
                    { value: 'right', icon: AlignRight },
                  ].map(({ value, icon: Icon }) => (
                    <button
                      key={value}
                      type="button"
                      aria-label={`Align ${value}`}
                      aria-pressed={annotation.align === value}
                      onClick={() => onUpdate({ align: value })}
                      className={cn(
                        'flex h-8 flex-1 items-center justify-center rounded-md border transition-colors',
                        annotation.align === value
                          ? 'border-brand-400 bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300'
                          : 'border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800',
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  ))}
                </div>
              </div>
              <ColorField label="Text color" value={annotation.color} onChange={(color) => onUpdate({ color })} />
            </Section>
          )}

          {(supportsFill(annotation.type) || supportsStroke(annotation.type) || annotation.type === 'stamp') && (
            <Section title="Appearance">
              {supportsFill(annotation.type) && (
                <ColorField label="Fill color" value={annotation.fill} onChange={(fill) => onUpdate({ fill })} allowTransparent />
              )}
              {supportsStroke(annotation.type) && (
                <ColorField
                  label="Stroke color"
                  value={annotation.stroke}
                  onChange={(stroke) => onUpdate({ stroke })}
                  presets={annotation.type === 'highlight' ? HIGHLIGHT_COLORS : COLOR_PRESETS}
                />
              )}
              <div>
                <div className="flex items-center justify-between">
                  <Label>Opacity</Label>
                  <span className="text-[11px] tabular-nums text-slate-500">{Math.round((annotation.opacity ?? 1) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={annotation.opacity ?? 1}
                  onChange={(event) => onUpdate({ opacity: Number(event.target.value) })}
                  className="mt-2 w-full accent-brand-600"
                  aria-label="Opacity"
                />
              </div>
              {supportsStroke(annotation.type) && (
                <NumberField
                  label="Stroke width"
                  value={annotation.strokeWidth}
                  min={0.5}
                  max={30}
                  step={0.5}
                  suffix="pt"
                  onChange={(value) => onUpdate({ strokeWidth: value })}
                />
              )}
            </Section>
          )}

          <Section title="Position & size">
            <div className="grid grid-cols-2 gap-2">
              <NumberField label="X" value={annotation.x * 100} min={0} max={100} suffix="%" onChange={(value) => onUpdate({ x: value / 100 })} />
              <NumberField label="Y" value={annotation.y * 100} min={0} max={100} suffix="%" onChange={(value) => onUpdate({ y: value / 100 })} />
              <NumberField label="W" value={annotation.w * 100} min={1} max={100} suffix="%" onChange={(value) => onUpdate({ w: value / 100 })} />
              <NumberField label="H" value={annotation.h * 100} min={1} max={100} suffix="%" onChange={(value) => onUpdate({ h: value / 100 })} />
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">Positions are relative to the page and stay aligned at every zoom level.</p>
          </Section>
        </>
      ) : (
        <>
          <Section title="Document">
            <Button size="sm" variant="outline" onClick={onExtractText} className="w-full justify-center">
              <FileText className="h-4 w-4" /> Extract all text
            </Button>
            <dl className="space-y-2.5 text-xs">
              {[
                ['Pages', docInfo.pageCount],
                ['Page size', docInfo.pageSize],
                ['Dimensions', docInfo.dimensions],
              ].map(([key, value]) => (
                <div key={key} className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">{key}</dt>
                  <dd className="font-medium text-slate-700 dark:text-slate-200">{value}</dd>
                </div>
              ))}
            </dl>
          </Section>
          <Section title="Current page">
            <dl className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Page number</dt>
                <dd className="font-medium text-slate-700 dark:text-slate-200">{pageInfo?.number || '—'}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Rotation</dt>
                <dd className="font-medium text-slate-700 dark:text-slate-200">{pageInfo?.rotation || 0}°</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Annotations</dt>
                <dd className="font-medium text-slate-700 dark:text-slate-200">{pageInfo?.annotations || 0}</dd>
              </div>
            </dl>
          </Section>
          <div className="px-4 py-6">
            <div className="flex gap-3 rounded-xl bg-brand-50 p-3.5 text-xs leading-relaxed text-brand-900 dark:bg-brand-900/30 dark:text-brand-100">
              <MousePointerClick className="mt-0.5 h-4 w-4 shrink-0" />
              <p>Select a tool, then click or drag on the page. Use the Select tool to move, resize, or edit your additions.</p>
            </div>
            <div className="mt-4 flex gap-3 rounded-xl bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <p>Overlays are added on top of the original page. Existing PDF text is not rewritten.</p>
            </div>
          </div>
        </>
      )}
    </aside>
  )
}
