// UI bits for tagging layers with an LMU material region (customskin_region.tga).
import { Check, Info, Layers } from 'lucide-react';
import { cn } from '@/lib/utils';
import { REGIONS, regionByKey, OPTION_FINISH_TIP, isOptionRegion, chromeTone, CHROME_TONE_DEFAULT, CHROME_TONE_LIGHT } from '@/lib/regionPalette';
import {
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

/** A small swatch for a region key; hollow dashed ring when untagged. */
export function RegionDot({ regionKey, className }) {
  const r = regionByKey(regionKey);
  return r ? (
    <span
      className={cn('inline-block w-2.5 h-2.5 rounded-full border border-muted-foreground/60 flex-shrink-0', className)}
      style={{ background: r.hex }}
    />
  ) : (
    <span className={cn('inline-block w-2.5 h-2.5 rounded-full border border-dashed border-muted-foreground/70 flex-shrink-0', className)} />
  );
}

/** Tooltip / title text for a region key. */
export function regionTitle(regionKey) {
  const r = regionByKey(regionKey);
  return r ? `Material region: ${r.label} (${r.hint})` : 'Material region: none (follows the car default)';
}

/**
 * The items of a "set material region" dropdown. `current` is the key the
 * targets share (or undefined when mixed); `onPick(key|null)`.
 */
export function RegionMenuItems({ current, onPick, heading = 'Material region' }) {
  return (
    <>
      <DropdownMenuLabel className="text-[10px] uppercase tracking-widest font-rajdhani text-muted-foreground py-1">
        {heading}
      </DropdownMenuLabel>
      {REGIONS.map(r => (
        <DropdownMenuItem key={r.key} onClick={() => onPick(r.key)} className="gap-2">
          <RegionDot regionKey={r.key} className="w-3 h-3" />
          <span className="flex flex-col leading-tight">
            <span className="text-xs">{r.label}</span>
            <span className="text-[10px] text-muted-foreground">{r.hint}</span>
          </span>
          {current === r.key && <Check className="w-3 h-3 ml-auto text-primary" />}
        </DropdownMenuItem>
      ))}
      <DropdownMenuSeparator />
      <DropdownMenuItem onClick={() => onPick(null)} className="gap-2">
        <RegionDot regionKey={null} className="w-3 h-3" />
        <span className="text-xs">None (follows default)</span>
        {current === null && <Check className="w-3 h-3 ml-auto text-primary" />}
      </DropdownMenuItem>
      <p className="px-2 pt-1.5 pb-1 max-w-[15rem] text-[10px] leading-snug text-muted-foreground">
        Option 1 / 2 finishes are chosen in LMU. For a mirror finish, use Make Chrome in the layer’s properties.
      </p>
    </>
  );
}

/** Properties-panel section: five swatches + None for one layer. */
export function RegionSection({ layer, onSetRegion, onSetChrome, onChange }) {
  if (!layer || !onSetRegion) return null;
  const current = regionByKey(layer.region)?.key || null;
  const options = [...REGIONS, { key: null, label: 'None', hint: 'Follows the car’s default region map' }];
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-rajdhani">Material Region</p>
      {onSetChrome && (
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-col">
            <Label htmlFor="make-chrome" className="text-xs">Make Chrome</Label>
            <span className="text-[10px] text-muted-foreground leading-snug">Mirror finish for this whole layer</span>
          </div>
          <Switch id="make-chrome" checked={!!layer.chrome} onCheckedChange={v => onSetChrome([layer.id], v)} />
        </div>
      )}
      {layer.chrome && onChange && <ChromeToneField layer={layer} onChange={onChange} />}
      <TooltipProvider delayDuration={200}>
        <div className="flex items-center gap-1.5">
          {options.map(o => (
            <Tooltip key={o.key ?? 'none'}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => onSetRegion([layer.id], o.key)}
                  aria-label={o.label}
                  aria-pressed={current === o.key}
                  className={cn(
                    'w-7 h-7 rounded flex items-center justify-center border transition-colors',
                    current === o.key ? 'border-primary ring-1 ring-primary' : 'border-border hover:border-muted-foreground',
                  )}
                  style={o.key ? { background: o.hex } : undefined}
                >
                  {!o.key && <Layers className="w-3.5 h-3.5 text-muted-foreground" />}
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-[11px]">
                <span className="font-semibold">{o.label}</span>
                <span className="block opacity-80">{o.hint}</span>
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
      </TooltipProvider>
      <p className="text-[10px] text-muted-foreground leading-snug">
        {current
          ? <>This layer is <span className="text-foreground">{regionByKey(current).label}</span> in customskin_region.tga.</>
          : 'Untagged layers keep the car’s default material.'}
      </p>
      {isOptionRegion(current) && <OptionFinishTip layer={layer} />}
    </div>
  );
}

/** Dark-to-light control for a Make Chrome layer. */
function ChromeToneField({ layer, onChange }) {
  const tone = chromeTone(layer);
  const set = v => onChange({ ...layer, chromeTone: v });
  const presets = [['Dark', 0], ['Default', CHROME_TONE_DEFAULT], ['Light', CHROME_TONE_LIGHT]];
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs">Chrome Tone</span>
        <div className="flex gap-1">
          {presets.map(([label, v]) => (
            <button
              key={label}
              type="button"
              aria-pressed={tone === v}
              title={label === 'Light' ? 'Same grey as the number plates' : undefined}
              onClick={() => set(v)}
              className={cn(
                'px-1.5 h-5 rounded text-[10px] transition-colors',
                tone === v ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground hover:text-foreground',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <Slider aria-label="Chrome tone" min={0} max={255} step={5} value={[tone]} onValueChange={([v]) => set(v)} />
    </div>
  );
}

/** One-line note that Option 1/2 finishes are set in LMU, or what to set for chrome. */
function OptionFinishTip({ layer }) {
  return (
    <div className="flex gap-1.5 rounded border border-border bg-muted/40 p-1.5 text-[10px] leading-snug text-muted-foreground">
      <Info className="w-3 h-3 mt-0.5 flex-shrink-0 text-accent" />
      {layer.chrome
        ? <span>In LMU’s Material Settings, set <span className="text-foreground">{regionByKey(layer.region).label}</span> to <span className="text-foreground">Chrome / Reflective</span>. The silver here is a preview; the layer’s own colour and opacity are ignored while this is on.</span>
        : <span>{OPTION_FINISH_TIP}</span>}
    </div>
  );
}
