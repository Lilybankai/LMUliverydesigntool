// The car's own body pieces, named and grouped, each one click away from being a layer.
import { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronRight, FolderPlus } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function CarPartsPanel({ url, layers, onAddParts, onSelect, onHoverPart }) {
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);

  useEffect(() => {
    setData(null);
    setOpen(null);
    onHoverPart(null);
    if (!url) return;
    let cancelled = false;
    fetch(url)
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (!cancelled) setData(d); })
      .catch(() => {}); // no parts for this car: the panel just stays hidden
    return () => { cancelled = true; };
  }, [url, onHoverPart]);

  if (!data?.folders?.length) return null;
  const used = new Map(layers.filter(l => l.partId).map(l => [l.partId, l.id]));

  return (
    <div className="flex flex-col gap-0.5">
      <p className="px-2 py-1.5 text-xs font-bold uppercase tracking-widest font-rajdhani text-foreground/80">Car Parts</p>
      {data.folders.map(folder => {
        const isOpen = open === folder.name;
        const missing = folder.parts.filter(p => !used.has(p.id));
        return (
          <div key={folder.name} className="flex flex-col">
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : folder.name)}
                className={cn(
                  'flex-1 min-w-0 flex items-center gap-1 px-2 h-7 text-xs transition-colors',
                  isOpen ? 'text-accent' : 'text-foreground/80 hover:text-accent',
                )}
              >
                {isOpen ? <ChevronDown className="w-3 h-3 flex-shrink-0" /> : <ChevronRight className="w-3 h-3 flex-shrink-0" />}
                <span className="truncate">{folder.name}</span>
                <span className="text-[10px] text-muted-foreground">{folder.parts.length}</span>
              </button>
              <button
                type="button"
                disabled={!missing.length}
                onClick={() => onAddParts(missing, folder.name)}
                title={`Add every part in ${folder.name}`}
                aria-label={`Add every part in ${folder.name}`}
                className="h-6 w-6 flex items-center justify-center rounded text-muted-foreground hover:text-primary hover:bg-primary/10 disabled:opacity-30 disabled:pointer-events-none"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            </div>
            {isOpen && (
              <div
                onMouseLeave={() => onHoverPart(null)}
                className="flex flex-col bg-card border border-border rounded-lg p-1 max-h-72 overflow-y-auto"
              >
                {folder.parts.map(part => {
                  const layerId = used.get(part.id);
                  return (
                    <button
                      key={part.id}
                      type="button"
                      onMouseEnter={() => onHoverPart(part)}
                      onFocus={() => onHoverPart(part)}
                      onBlur={() => onHoverPart(null)}
                      onClick={() => (layerId ? onSelect(layerId) : onAddParts([part], folder.name))}
                      title={layerId ? `Select ${part.name}` : `Add ${part.name} as a layer`}
                      className="flex items-center gap-1.5 px-1.5 py-1 rounded text-left text-[11px] leading-tight hover:bg-primary/10 hover:text-primary"
                    >
                      <span className="flex-1">{part.name}</span>
                      {layerId && <Check className="w-3 h-3 flex-shrink-0 text-accent" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
