import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Download, Layers, FolderOpen, Copy, CheckCheck, ChevronDown, Undo2, Redo2, Save, LogOut, User as UserIcon, Lightbulb, LayoutDashboard } from 'lucide-react';
import { BASE_COLOURS, CLASS_ORDER, VEHICLES, vehiclesByClass } from '@/lib/vehicles';
import { TutorialButton } from './InteractiveTutorial';

const INSTALL_PATH = 'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Le Mans Ultimate\\UserData\\Liveries';

const ALL_CLASSES = 'all';

/**
 * Championship colour coding. Only LMP2 ships both variants, but the same cue is used
 * everywhere it applies so the ELMS/WEC distinction is readable at a glance rather
 * than relying on the "(WEC)" / "(ELMS)" suffix in the name.
 */
const SERIES_STYLE = {
  WEC: { text: 'text-sky-400', dot: 'bg-sky-400' },
  ELMS: { text: 'text-amber-400', dot: 'bg-amber-400' },
};

function SeriesBadge({ series }) {
  const style = SERIES_STYLE[series];
  if (!style) return null;
  return (
    <span className={`ml-auto pl-2 flex items-center gap-1.5 text-[9px] font-semibold tracking-wider ${style.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
      {series}
    </span>
  );
}

export default function TopBar({ vehicleId, onVehicleChange, baseColour, onBaseColourChange, customColour, onCustomColourChange, onExport, onStartTutorial, onUndo, onRedo, canUndo, canRedo, onSaveDesign, onOpenMyDesigns, onOpenSuggestions, isAdmin, isAuthenticated, user, onLogout }) {
  const [installOpen, setInstallOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [designsOpen, setDesignsOpen] = useState(false);

  const currentVehicle = VEHICLES.find((v) => v.id === vehicleId) || VEHICLES[0];
  const [classFilter, setClassFilter] = useState(currentVehicle.class || ALL_CLASSES);

  // Follow the vehicle when it changes elsewhere (loading a saved design), so the
  // class dropdown never disagrees with the car actually on the canvas.
  useEffect(() => {
    const v = VEHICLES.find((x) => x.id === vehicleId);
    if (v?.class) setClassFilter(v.class);
  }, [vehicleId]);

  const groups = vehiclesByClass();
  const classes = CLASS_ORDER.filter((c) => groups.some((g) => g.cls === c));
  const visibleGroups = classFilter === ALL_CLASSES ? groups : groups.filter((g) => g.cls === classFilter);

  const handleClassChange = (cls) => {
    setClassFilter(cls);
    if (cls === ALL_CLASSES) return;
    // Jump to the first car in the chosen class. Skipped when the current car is
    // already in it, because switching vehicle clears the canvas.
    if (currentVehicle.class === cls) return;
    const first = groups.find((g) => g.cls === cls)?.vehicles?.[0];
    if (first) onVehicleChange(first.id);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(INSTALL_PATH);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    // Slims down in steps so Export fits down to 1024px: button labels go below 1840px,
    // field labels below 1600px, the logo text and wide selects below 1440px, "4K TGA" below 1200px.
    <header className="flex items-center gap-2 min-[1200px]:gap-3 px-4 h-14 bg-card border-b border-border flex-shrink-0">
      {/* Logo */}
      <div data-tutorial="logo" className="flex flex-shrink-0 items-center gap-2.5 mr-2">
        <div className="brand-gradient-bg clip-chamfer flex items-center justify-center w-8 h-8 shadow-[0_0_16px_-4px_hsl(var(--brand-purple)/0.8)]">
          <Layers className="w-4.5 h-4.5 text-white" />
        </div>
        <div className="hidden min-[1440px]:flex flex-col whitespace-nowrap">
          <span className="font-geom text-lg tracking-wide uppercase leading-none">
            <span className="text-foreground">LMU </span>
            <span className="brand-gradient-text">Livery Studio</span>
          </span>
          <span className="brand-eyebrow text-muted-foreground mt-1">by XILE GT Simracing</span>
        </div>
      </div>

      <div className="hidden min-[1200px]:block w-px h-6 bg-border mx-1" />

      {/* Class filter */}
      <div data-tutorial="vehicle-class" className="flex items-center gap-2">
        <span className="hidden min-[1600px]:inline text-xs text-muted-foreground whitespace-nowrap">Class</span>
        <Select value={classFilter} onValueChange={handleClassChange}>
          <SelectTrigger className="h-8 text-xs w-28 min-[1440px]:w-32 bg-secondary border-border">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_CLASSES} className="text-xs">All classes</SelectItem>
            {classes.map((c) =>
            <SelectItem key={c} value={c} className="text-xs">{c}</SelectItem>
            )}
          </SelectContent>
        </Select>
      </div>

      {/* Vehicle selector */}
      <div data-tutorial="vehicle" className="flex items-center gap-2">
        <span className="hidden min-[1600px]:inline text-xs text-muted-foreground whitespace-nowrap">Vehicle</span>
        <Select value={vehicleId} onValueChange={onVehicleChange}>
          <SelectTrigger className="h-8 text-xs w-48 min-[1440px]:w-56 bg-secondary border-border">
            {/* Rendered explicitly rather than via <SelectValue/>: the current car can
                sit outside the active class filter, which would leave the trigger blank. */}
            <SelectValue>
              <span className="flex items-center w-full">
                <span className={SERIES_STYLE[currentVehicle.series]?.text ?? ''}>{currentVehicle.name}</span>
              </span>
            </SelectValue>
          </SelectTrigger>
          <SelectContent className="max-h-[70vh]">
            {visibleGroups.map(({ cls, vehicles }) =>
            <SelectGroup key={cls}>
                {classFilter === ALL_CLASSES &&
              <SelectLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">{cls}</SelectLabel>
              }
                {vehicles.map((v) =>
              <SelectItem key={v.id} value={v.id} className="text-xs">
                    <span className="flex items-center w-full min-w-[13rem]">
                      <span className={SERIES_STYLE[v.series]?.text ?? ''}>{v.name}</span>
                      <SeriesBadge series={v.series} />
                    </span>
                  </SelectItem>
              )}
              </SelectGroup>
            )}
          </SelectContent>
        </Select>
      </div>

      <div className="hidden min-[1200px]:block w-px h-6 bg-border mx-1" />

      {/* Base colour */}
      <div data-tutorial="base-colour" className="flex items-center gap-2">
        <span className="hidden min-[1600px]:inline text-xs text-muted-foreground whitespace-nowrap">Base Colour</span>
        <Select value={baseColour} onValueChange={onBaseColourChange}>
          <SelectTrigger className="h-8 text-xs w-36 min-[1440px]:w-44 bg-secondary border-border">
            <SelectValue>
              <div className="flex items-center gap-2">
                <div
                  className="w-3 h-3 rounded-sm border border-border flex-shrink-0"
                  style={{ background: baseColour === 'custom' ? customColour : baseColour }} />
                
                {BASE_COLOURS.find((c) => c.value === baseColour)?.label || 'Custom'}
              </div>
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {BASE_COLOURS.map((c) =>
            <SelectItem key={c.value} value={c.value} className="text-xs">
                <div className="flex items-center gap-2">
                  {c.value !== 'custom' &&
                <div className="w-3 h-3 rounded-sm border border-border flex-shrink-0" style={{ background: c.value }} />
                }
                  {c.label}
                </div>
              </SelectItem>
            )}
          </SelectContent>
        </Select>
        {baseColour === 'custom' &&
        <input
          type="color"
          value={customColour}
          onChange={(e) => onCustomColourChange(e.target.value)}
          className="w-8 h-8 rounded cursor-pointer border border-border bg-transparent" />

        }
      </div>

      <div className="flex-1" />

      {/* Undo / Redo */}
      <div data-tutorial="undo-redo" className="flex items-center gap-1">
        <Button
          onClick={onUndo}
          disabled={!canUndo}
          variant="outline"
          size="sm"
          className="h-8 w-8 p-0"
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="w-4 h-4" />
        </Button>
        <Button
          onClick={onRedo}
          disabled={!canRedo}
          variant="outline"
          size="sm"
          className="h-8 w-8 p-0"
          title="Redo (Ctrl+Shift+Z)"
        >
          <Redo2 className="w-4 h-4" />
        </Button>
      </div>

      <TutorialButton onStart={onStartTutorial} />

      {/* Designs Dropdown */}
      <div data-tutorial="designs" className="relative">
        <Button
          onClick={() => setDesignsOpen(!designsOpen)}
          variant="outline"
          size="sm"
          className="h-8 gap-2 text-xs"
          title="Designs"
          aria-label="Designs"
        >
          <Save className="w-4 h-4" />
          <span className="hidden min-[1840px]:inline">Designs</span>
          <ChevronDown className={`w-3 h-3 transition-transform ${designsOpen ? 'rotate-180' : ''}`} />
        </Button>

        {designsOpen && (
          <div className="absolute right-0 top-10 w-56 bg-card border border-border rounded-md shadow-lg z-50 p-1.5">
            {isAuthenticated && user && (
              <div className="px-2 py-1.5 mb-1 border-b border-border">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Signed in as</p>
                <p className="text-xs text-foreground truncate flex items-center gap-1.5">
                  <UserIcon className="w-3 h-3 text-primary flex-shrink-0" />
                  {user.full_name || user.email}
                </p>
              </div>
            )}
            <button
              onClick={() => { setDesignsOpen(false); onSaveDesign(); }}
              className="w-full text-left flex items-center gap-2 px-2 py-1.5 rounded hover:bg-secondary text-xs text-foreground"
            >
              <Save className="w-3.5 h-3.5 text-primary" />
              Save Design…
            </button>
            <button
              onClick={() => { setDesignsOpen(false); onOpenMyDesigns(); }}
              className="w-full text-left flex items-center gap-2 px-2 py-1.5 rounded hover:bg-secondary text-xs text-foreground"
            >
              <FolderOpen className="w-3.5 h-3.5 text-primary" />
              My Designs
            </button>
            {isAdmin && (
              <Link
                to="/admin"
                onClick={() => setDesignsOpen(false)}
                className="w-full text-left flex items-center gap-2 px-2 py-1.5 rounded hover:bg-secondary text-xs text-foreground"
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-primary" />
                Admin Dashboard
              </Link>
            )}
            {isAuthenticated && (
              <button
                onClick={() => { setDesignsOpen(false); onLogout(); }}
                className="w-full text-left flex items-center gap-2 px-2 py-1.5 rounded hover:bg-secondary text-xs text-muted-foreground mt-1 border-t border-border pt-2"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            )}
          </div>
        )}
      </div>

      {/* Install Guide Dropdown */}
      <div data-tutorial="install" className="relative">
        <Button
          onClick={() => setInstallOpen(!installOpen)}
          variant="outline"
          size="sm"
          className="h-8 gap-2 text-xs"
          title="How to Install"
          aria-label="How to Install">
          <FolderOpen className="w-4 h-4" />
          <span className="hidden min-[1840px]:inline">How to Install</span>
          <ChevronDown className={`w-3 h-3 transition-transform ${installOpen ? 'rotate-180' : ''}`} />
        </Button>
        
        {installOpen && (
          <div className="absolute right-0 top-10 w-72 bg-card border border-border rounded-md shadow-lg z-50 p-3">
            <ol className="flex flex-col gap-1.5">
              {[
                'Export the TGAs using the button below (customskin.tga + customskin_region.tga)',
                'Open the folder in Windows Explorer',
                'Drop both customskin.tga and customskin_region.tga into that folder',
                'Launch LMU — your livery will appear in-game',
              ].map((step, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-[10px] font-mono text-primary mt-0.5 flex-shrink-0">{i + 1}.</span>
                  <span className="text-[11px] text-muted-foreground leading-snug">{step}</span>
                </li>
              ))}
            </ol>

            <div className="flex items-center gap-1.5 bg-secondary rounded px-2 py-1.5 mt-2.5">
              <span className="text-[10px] font-mono text-foreground break-all flex-1 leading-relaxed select-all">
                {INSTALL_PATH}
              </span>
              <button
                onClick={handleCopy}
                className="flex-shrink-0 text-muted-foreground hover:text-primary transition-colors"
                title="Copy path"
              >
                {copied
                  ? <CheckCheck className="w-3.5 h-3.5 text-primary" />
                  : <Copy className="w-3.5 h-3.5" />
                }
              </button>
            </div>

            <p className="text-[10px] text-muted-foreground/60 leading-snug mt-2">
              If LMU is installed elsewhere, navigate to your game's <span className="font-mono">UserData\Liveries</span> folder instead.
            </p>
          </div>
        )}
      </div>

      {/* Feedback / Suggest */}
      <Button
        onClick={onOpenSuggestions}
        variant="outline"
        size="sm"
        className="h-8 gap-2 text-xs"
        title="Feedback: suggest a feature or report a bug"
        aria-label="Feedback"
      >
        <Lightbulb className="w-4 h-4 text-primary" />
        <span className="hidden min-[1840px]:inline">Feedback</span>
      </Button>

      {/* Export */}
      <Button
        data-tutorial="export"
        onClick={onExport}
        variant="gradient"
        size="sm"
        className="h-8 flex-shrink-0 gap-2 font-rajdhani font-semibold tracking-wide uppercase">

        <Download className="w-4 h-4" />
        <span>Export<span className="hidden min-[1200px]:inline"> 4K TGA</span></span>
      </Button>
    </header>);

}