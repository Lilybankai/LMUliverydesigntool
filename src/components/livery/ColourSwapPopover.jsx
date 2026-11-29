import { useRef, useState } from 'react';
import { Palette } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { collectColours, countLockedColourLayers, normaliseRgb } from '@/lib/layerColours';

// One colour in the palette: a picker swatch plus a hex field. While the picker
// is being dragged the change streams live, as one undo step for the whole drag
// (`first` opens the step, later ticks replace it). The hex field applies on
// Enter / blur.
function ColourRow({ entry, onChange }) {
  // The slots this row controls are captured when an edit starts, so dragging
  // the picker through a colour another row already uses never merges the two.
  const sessionRef = useRef(null);
  const [hex, setHex] = useState(null); // null = not editing the text field
  const cancelRef = useRef(false);

  const live = (rgb) => {
    if (!sessionRef.current) sessionRef.current = { slots: entry.slots, first: true };
    const s = sessionRef.current;
    onChange(s.slots, rgb, s.first);
    s.first = false;
  };
  const applyHex = () => {
    const rgb = cancelRef.current ? null : normaliseRgb(hex ?? '');
    cancelRef.current = false;
    if (rgb && rgb !== entry.rgb) onChange(entry.slots, rgb, true);
    setHex(null);
  };

  return (
    <div className="flex items-center gap-2">
      <input
        type="color"
        value={entry.rgb}
        onChange={e => live(e.target.value)}
        onBlur={() => { sessionRef.current = null; }}
        className="w-8 h-8 flex-shrink-0 rounded cursor-pointer border border-border bg-transparent"
        title="Pick a new colour"
      />
      <Input
        value={hex ?? entry.rgb.toUpperCase()}
        onFocus={() => setHex(entry.rgb.toUpperCase())}
        onChange={e => setHex(e.target.value)}
        onBlur={applyHex}
        onKeyDown={e => {
          if (e.key === 'Enter') e.currentTarget.blur();
          else if (e.key === 'Escape') { cancelRef.current = true; e.currentTarget.blur(); }
        }}
        maxLength={9}
        className="h-7 text-xs font-mono uppercase"
      />
      <span className="text-[10px] text-muted-foreground whitespace-nowrap w-14 text-right">
        {entry.layerCount} {entry.layerCount === 1 ? 'layer' : 'layers'}
      </span>
    </div>
  );
}

// A palette of every colour used by `layers` (a folder, or the whole design).
// Changing a swatch recolours every layer in that set that uses it.
export default function ColourSwapPopover({ layers, title, onChange, triggerClassName, label }) {
  const colours = collectColours(layers);
  const locked = countLockedColourLayers(layers);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size={label ? 'sm' : 'icon'}
          className={cn(label ? 'h-6 px-2 gap-1 text-[10px]' : 'h-5 w-5', triggerClassName)}
          onClick={e => e.stopPropagation()}
          title={`Change colours: ${title}`}
        >
          <Palette className="w-3 h-3" />
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-3" onClick={e => e.stopPropagation()}>
        <div className="flex flex-col gap-2">
          <div>
            <p className="text-xs font-semibold truncate">Colours in {title}</p>
            <p className="text-[10px] text-muted-foreground">
              Change a colour here to update every layer that uses it.
            </p>
          </div>
          {colours.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2 text-center">No editable colours.</p>
          ) : (
            <div className="flex flex-col gap-1.5 max-h-64 overflow-y-auto pr-1">
              {colours.map((entry, i) => (
                <ColourRow key={i} entry={entry} onChange={onChange} />
              ))}
            </div>
          )}
          {locked > 0 && (
            <p className="text-[10px] text-muted-foreground">
              {locked} locked {locked === 1 ? 'layer is' : 'layers are'} not changed.
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
