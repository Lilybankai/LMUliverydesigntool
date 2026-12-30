// Which car parts a layer is cut to. Only shown for artwork in a car-parts folder.
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function MaskSection({ layer, parts, onChange }) {
  if (!parts.length) return null;
  const chosen = layer.maskTo === 'off' || parts.some(p => p.partId === layer.maskTo) ? layer.maskTo : 'folder';
  const unique = parts.filter((p, i) => parts.findIndex(q => q.partId === p.partId) === i);
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-rajdhani">Mask to</p>
      <Select value={chosen} onValueChange={v => onChange({ ...layer, maskTo: v === 'folder' ? undefined : v })}>
        <SelectTrigger className="h-8 text-xs" aria-label="Mask to">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="folder" className="text-xs">Every part in this folder</SelectItem>
          {unique.map(p => <SelectItem key={p.partId} value={p.partId} className="text-xs">{p.label}</SelectItem>)}
          <SelectItem value="off" className="text-xs">No mask</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
