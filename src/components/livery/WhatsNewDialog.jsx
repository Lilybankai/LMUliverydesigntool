import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Car, FileDown, Layers, Palette, Puzzle, Scissors, Sparkles } from 'lucide-react';
import { LATEST_RELEASE, markReleaseSeen } from '@/lib/releases';

const ICONS = { car: Car, parts: Puzzle, mask: Scissors, chrome: Sparkles, overlay: Palette, material: Layers };

/** Latest release notes: shown once per release, and any time from the left sidebar. */
export default function WhatsNewDialog({ open, onOpenChange }) {
  const close = () => {
    markReleaseSeen();
    onOpenChange(false);
  };
  const { title, date, items, notice } = LATEST_RELEASE;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) close(); }}>
      <DialogContent className="flex max-h-[90vh] max-w-2xl flex-col gap-0 border-border bg-card p-0">
        <div className="border-b border-border px-6 py-5 pr-12">
          <DialogDescription className="text-xs text-muted-foreground">What&apos;s new · {date}</DialogDescription>
          <DialogTitle className="mt-1 font-rajdhani text-2xl font-bold leading-tight tracking-wide">{title}</DialogTitle>
        </div>

        <div className="min-h-0 overflow-y-auto px-6 py-5">
          <ul className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
            {items.map((item) => {
              const Icon = ICONS[item.icon] || Sparkles;
              return (
                <li key={item.title} className="flex items-start gap-3">
                  <Icon className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-foreground">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{item.text}</p>
                  </div>
                </li>
              );
            })}
          </ul>

          {notice && (
            <div className="mt-5 flex items-start gap-3 rounded-md border border-primary/40 bg-primary/10 p-3">
              <FileDown className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-foreground">{notice.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{notice.text}</p>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-border px-6 py-4">
          <Button size="sm" onClick={close} className="font-rajdhani font-semibold tracking-wide">
            Start designing
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
