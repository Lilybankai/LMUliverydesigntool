const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState, useCallback, useRef, useEffect } from 'react';

import { useAuth } from '@/lib/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { VEHICLES } from '@/lib/vehicles';

import { createLayer, createTextLayer, createFreeformLayer, createPartLayer, maskPartsFor } from '@/lib/shapes';
import { exportCanvasAsTga } from '@/lib/exportTga';
import { renderRegionMap, drawLiveryLayers, freeOptionFor, REGIONS } from '@/lib/regions';
import { isOptionRegion } from '@/lib/regionPalette';
import { loadImageFile } from '@/lib/importImage';
import TopBar from '@/components/livery/TopBar';
import Toolbar from '@/components/livery/Toolbar';
import LayerPanel from '@/components/livery/LayerPanel';
import { applyColourToSlots } from '@/lib/layerColours';
import PropertiesPanel from '@/components/livery/PropertiesPanel';
import LiveryCanvas from '@/components/livery/LiveryCanvas';
import CarPartsPanel from '@/components/livery/CarPartsPanel';
import ImageImport from '@/components/livery/ImageImport';
import ExportAdDialog from '@/components/livery/ExportAdDialog';
import ApexAioPromo from '@/components/livery/ApexAioPromo';
import ContestBanner from '@/components/livery/ContestBanner';
import ContestSidebarCard from '@/components/livery/ContestSidebarCard';
import ContestAnnounceDialog, { hasSeenContest, markContestSeen } from '@/components/livery/ContestAnnounceDialog';
import { CONTEST_VEHICLE_ID, isContestOpen, trackContest } from '@/lib/elmsContest';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import WhatsNewDialog from '@/components/livery/WhatsNewDialog';
import { hasSeenRelease, markReleaseSeen } from '@/lib/releases';
import InteractiveTutorial from '@/components/livery/InteractiveTutorial';
import MobileWarningDialog from '@/components/livery/MobileWarningDialog';
import SaveDesignDialog from '@/components/livery/SaveDesignDialog';
import MyDesignsDialog from '@/components/livery/MyDesignsDialog';
import PaywallDialog from '@/components/livery/PaywallDialog';
import SuggestionDialog from '@/components/livery/SuggestionDialog';
import { isAdminEmail } from '@/lib/admin';
import useHistory from '@/hooks/useHistory';
import useDraftAutosave from '@/hooks/useDraftAutosave';

import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Slider } from '@/components/ui/slider';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { RotateCcw, Lock, Megaphone } from 'lucide-react';

// Paywall is disabled for now (login is required up front, downloads are free).
// Flip to true to re-enable the free-export limit + subscription gate.
const PAYWALL_ENABLED = false;

// Reverse the in-design image de-duplication applied at save time: image layers
// stored as `ref:<layerId>` point at the first layer that carries the real
// bytes. Resolve each back to a usable imageUrl before the images are loaded.
// Backward compatible — layers without a `ref:` URL pass through untouched.
function resolveImageRefs(layers) {
  const byId = new Map((layers || []).map((l) => [l.id, l]));
  return (layers || []).map((layer) => {
    if (layer.type === 'image' && typeof layer.imageUrl === 'string' && layer.imageUrl.startsWith('ref:')) {
      const target = byId.get(layer.imageUrl.slice(4));
      return { ...layer, imageUrl: target?.imageUrl || null };
    }
    return layer;
  });
}

export default function LiveryEditor() {
  // `?vehicle=<id>` deep-links straight to a car (the contest page relies on it).
  // An unknown id falls back to the default rather than breaking the editor.
  const [vehicleId, setVehicleId] = useState(() => {
    try {
      const requested = new URLSearchParams(window.location.search).get('vehicle');
      if (requested && VEHICLES.some((v) => v.id === requested)) return requested;
    } catch { /* ignore */ }
    return VEHICLES[0].id;
  });
  const [baseColour, setBaseColour] = useState('#1E6FA8');
  const [customColour, setCustomColour] = useState('#FF0000');
  const { state: layers, set: setLayers, commit: commitLayers, undo, redo, canUndo, canRedo, reset: resetLayers } = useHistory([]);
  const [selectedId, setSelectedId] = useState(null);
  const [hoverPart, setHoverPart] = useState(null); // car part pointed at in the Car Parts list

  // Keyboard shortcuts: Ctrl/Cmd+Z = undo, Ctrl/Cmd+Shift+Z or Ctrl+Y = redo
  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      if (e.key === 'z' || e.key === 'Z') {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
      } else if (e.key === 'y' || e.key === 'Y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);
  const [uvVisible, setUvVisible] = useState(true);
  const [stickersVisible, setStickersVisible] = useState(true);
  const [guidesVisible, setGuidesVisible] = useState(false);
  // Show the material-region map in place of the livery on the canvas.
  const [regionPreview, setRegionPreview] = useState(false);
  const [baseOpacity, setBaseOpacity] = useState(1);
  const [adOpen, setAdOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [toolbarGroup, setToolbarGroup] = useState(null);
  const [canvasDragging, setCanvasDragging] = useState(false);
  // Area-fill tool: when active the canvas is in freeform-draw mode.
  const [areaDrawing, setAreaDrawing] = useState(false);

  // Auto-show tutorial on first visit
  useEffect(() => {
    if (!localStorage.getItem('lmu_tutorial_seen')) {
      const t = setTimeout(() => setTutorialOpen(true), 600);
      return () => clearTimeout(t);
    }
  }, []);

  // Save/Load state
  const { isAuthenticated, user, checkUserAuth, logout } = useAuth();
  const { toast } = useToast();
  // Local backup of unsaved work (survives a forced logout, crash, or tab close).
  const { pendingDraft, saveDraft, keepDraft, clearDraft } = useDraftAutosave(user?.id);
  // Tracks the design currently being edited (set when one is loaded or first
  // saved) so re-saving overwrites it in place instead of creating a duplicate.
  const [currentDesignId, setCurrentDesignId] = useState(null);
  const [currentDesignName, setCurrentDesignName] = useState('');
  const [saveOpen, setSaveOpen] = useState(false);
  const [myDesignsOpen, setMyDesignsOpen] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [contestOpen, setContestOpen] = useState(false);
  // Which surface asked to switch to the contest car while a design was on the
  // canvas; non-null means the confirm dialog is up.
  const [contestSwitchPlacement, setContestSwitchPlacement] = useState(null);

  // Announce the contest once, to people who have already been through the
  // tutorial (so the two never stack). Arriving on the contest car via a
  // contest link counts as having seen it.
  useEffect(() => {
    if (!isContestOpen() || hasSeenContest()) return;
    let requested = null;
    try { requested = new URLSearchParams(window.location.search).get('vehicle'); } catch { /* ignore */ }
    if (requested === CONTEST_VEHICLE_ID) { markContestSeen(); return; }
    if (requested) return;
    try { if (!localStorage.getItem('lmu_tutorial_seen')) return; } catch { return; }
    const t = setTimeout(() => setContestOpen(true), 900);
    return () => clearTimeout(t);
  }, []);
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);

  // Announce the latest release once to returning users. A first-time visitor gets
  // the tutorial instead: nothing is "new" to them. Other dialogs (contest, mobile
  // warning, replies) go first, so wait until none is on screen.
  useEffect(() => {
    if (hasSeenRelease()) return;
    try { if (!localStorage.getItem('lmu_tutorial_seen')) { markReleaseSeen(); return; } } catch { return; }
    const t = setInterval(() => {
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      clearInterval(t);
      // It may have been opened and read from the sidebar while waiting.
      if (!hasSeenRelease()) setWhatsNewOpen(true);
    }, 1200);
    return () => clearInterval(t);
  }, []);
  const [hasActiveSub, setHasActiveSub] = useState(false);

  // Check subscription status for logged-in users.
  useEffect(() => {
    if (!isAuthenticated || !user?.email) {
      setHasActiveSub(false);
      return;
    }
    let cancelled = false;
    db.entities.Subscription
      .filter({ user_email: user.email, status: 'active' }, '-created_date', 1)
      .then(rows => { if (!cancelled) setHasActiveSub(rows && rows.length > 0); })
      .catch(() => { if (!cancelled) setHasActiveSub(false); });
    return () => { cancelled = true; };
  }, [isAuthenticated, user?.email]);

  const stickersImgRef = useRef(null);

  const vehicle = VEHICLES.find(v => v.id === vehicleId) || VEHICLES[0];

  const resolvedBase = baseColour === 'custom' ? customColour : baseColour;

  useEffect(() => {
    stickersImgRef.current = null;
    if (!vehicle.classStickers) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => { stickersImgRef.current = img; };
    img.src = vehicle.classStickers;
  }, [vehicle.classStickers]);

  // Default material-region map for the car. Missing → null, which renders as
  // all base paint. `regionImgTick` re-renders the preview once it arrives.
  const regionImgRef = useRef(null);
  const [regionImgTick, setRegionImgTick] = useState(0);
  useEffect(() => {
    regionImgRef.current = null;
    setRegionImgTick((n) => n + 1);
    if (!vehicle.regionMap) return;
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => { if (!cancelled) { regionImgRef.current = img; setRegionImgTick((n) => n + 1); } };
    img.onerror = () => { if (!cancelled) regionImgRef.current = null; };
    img.src = vehicle.regionMap;
    return () => { cancelled = true; };
  }, [vehicle.regionMap]);

  // Low-res region map for the canvas preview, re-rendered (debounced) as the
  // design changes. Only computed while the preview is switched on.
  const [regionPreviewCanvas, setRegionPreviewCanvas] = useState(null);
  useEffect(() => {
    if (!regionPreview) return;
    const t = setTimeout(() => {
      const scale = Math.min(1, 1024 / Math.max(vehicle.canvasWidth, vehicle.canvasHeight));
      setRegionPreviewCanvas(renderRegionMap({
        width: vehicle.canvasWidth,
        height: vehicle.canvasHeight,
        defaultImg: regionImgRef.current,
        layers,
        scale,
      }));
    }, 150);
    return () => clearTimeout(t);
  }, [regionPreview, layers, vehicle.canvasWidth, vehicle.canvasHeight, regionImgTick]);

  const handleVehicleChange = useCallback((id) => {
    setVehicleId(id);
    resetLayers([]);
    setSelectedId(null);
    // Switching vehicle clears the canvas — that's a fresh design, so the next
    // save should create a new entry rather than overwrite the loaded one.
    setCurrentDesignId(null);
    setCurrentDesignName('');
  }, [resetLayers]);

  // "Design the contest car" from any contest surface. Switching vehicle clears
  // the canvas, so a non-empty design asks first.
  const requestContestVehicle = useCallback((placement) => {
    trackContest('elms_contest_car_requested', { placement });
    if (vehicleId === CONTEST_VEHICLE_ID) return;
    if (layers.length === 0) { handleVehicleChange(CONTEST_VEHICLE_ID); return; }
    setContestSwitchPlacement(placement || 'unknown');
  }, [vehicleId, layers.length, handleVehicleChange]);

  // Returns "<base> N" where N is the next unused index among existing layers
  // whose label starts with the same base name.
  const nextLabel = useCallback((base, existing) => {
    const re = new RegExp('^' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s+(\\d+)(?:\\s|$)', 'i');
    let max = 0;
    for (const l of existing) {
      const m = (l.label || '').match(re);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    }
    return `${base} ${max + 1}`;
  }, []);

  const handleAddShape = useCallback((type) => {
    const layer = createLayer(type, vehicle.canvasWidth, vehicle.canvasHeight);
    setLayers(prev => {
      layer.label = nextLabel(layer.label, prev);
      return [...prev, layer];
    });
    setSelectedId(layer.id);
  }, [vehicle, setLayers, nextLabel]);

  const handleAddText = useCallback(() => {
    const layer = createTextLayer(vehicle.canvasWidth, vehicle.canvasHeight);
    setLayers(prev => {
      layer.label = nextLabel('Text', prev);
      return [...prev, layer];
    });
    setSelectedId(layer.id);
  }, [vehicle, setLayers, nextLabel]);

  // Enter freeform area-draw mode. Deselect first so the drawing overlay is clear.
  const handleStartAreaDraw = useCallback(() => {
    setSelectedId(null);
    setAreaDrawing(true);
  }, []);

  // Finish drawing an area → turn the outline into a fillable freeform layer.
  const handleFinishDraw = useCallback((points) => {
    setAreaDrawing(false);
    if (!points || points.length < 3) return;
    const layer = createFreeformLayer(points);
    setLayers(prev => {
      layer.label = nextLabel('Area', prev);
      return [...prev, layer];
    });
    setSelectedId(layer.id);
  }, [setLayers, nextLabel]);

  // Add body pieces as layers, foldered like the Car Parts panel. They go under
  // the user's own artwork (they are bodywork) but above earlier parts.
  const handleAddParts = useCallback((parts, folder) => {
    if (!parts.length) return;
    const groupId = `parts-${folder.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const added = parts.map(p => ({ ...createPartLayer(p), groupId, groupName: folder }));
    setLayers(prev => {
      // Same folder: above its other parts, but under artwork placed on them.
      let at = prev.findLastIndex(l => l.partId && l.groupId === groupId);
      if (at === -1 && prev.some(l => l.groupId === groupId)) {
        at = prev.findIndex(l => l.groupId === groupId) - 1;
      } else if (at === -1) {
        const partFolders = new Set(prev.filter(l => l.partId && l.groupId).map(l => l.groupId));
        at = prev.findLastIndex(l => partFolders.has(l.groupId));
      }
      return [...prev.slice(0, at + 1), ...added, ...prev.slice(at + 1)];
    });
    if (added.length === 1) setSelectedId(added[0].id);
  }, [setLayers]);

  const handleCancelDraw = useCallback(() => setAreaDrawing(false), []);

  // Normal layer change — commits to history (used by properties panel, etc.)
  const handleLayerChange = useCallback((updated) => {
    setLayers(prev => prev.map(l => l.id === updated.id ? updated : l));
  }, [setLayers]);

  // Live update during canvas drag — does NOT commit; the top of history is replaced
  const handleLayerDrag = useCallback((updated) => {
    setLayers(prev => prev.map(l => l.id === updated.id ? updated : l), { commit: false });
  }, [setLayers]);

  // Called by canvas on mouse-up to snapshot the drag result into history
  const handleLayerCommit = useCallback(() => {
    commitLayers();
  }, [commitLayers]);

  const handleToggleVisible = useCallback((id) => {
    setLayers(prev => prev.map(l => l.id === id ? { ...l, visible: !l.visible } : l));
  }, [setLayers]);

  // Lock/unlock a layer. Locked layers can't be moved, reshaped, or selected on
  // the canvas — handy for an overlay you want to keep in place.
  const handleToggleLock = useCallback((id) => {
    setLayers(prev => prev.map(l => l.id === id ? { ...l, locked: !l.locked } : l));
  }, [setLayers]);

  // Tag layers with a material region, or clear it with null (the layer then
  // just follows the car's default map). One undo step for the whole set.
  const handleSetRegion = useCallback((ids, regionKey) => {
    const targets = new Set(ids);
    setLayers(prev => prev.map(l => {
      if (!targets.has(l.id)) return l;
      if (!regionKey) {
        if (!l.region) return l;
        const next = { ...l };
        delete next.region;
        delete next.chrome;
        return next;
      }
      if (l.region === regionKey) return l;
      const next = { ...l, region: regionKey };
      // Chrome only exists on Option 1 / 2, so any other region ends it.
      if (!isOptionRegion(regionKey)) delete next.chrome;
      return next;
    }), { commit: true });
  }, [setLayers]);

  // One-switch chrome. Uses the option the car's own plates and logos don't,
  // unless the layer is already on one. Colours are left as they were, so
  // switching it off brings the original look back.
  const handleSetChrome = useCallback((ids, on) => {
    const targets = new Set(ids);
    const option = on ? freeOptionFor(regionImgRef.current) : null;
    setLayers(prev => prev.map(l => {
      if (!targets.has(l.id)) return l;
      if (on) return { ...l, chrome: true, region: isOptionRegion(l.region) ? l.region : option };
      const next = { ...l };
      delete next.chrome;
      delete next.region;
      return next;
    }), { commit: true });
  }, [setLayers]);

  const handleRenameLayer = useCallback((id, label) => {
    setLayers(prev => prev.map(l => l.id === id ? { ...l, label } : l));
  }, [setLayers]);

  // ── Layer groups (organisational folders in the Layers panel) ──────────────
  // Membership is stored as groupId/groupName on each layer, so it persists with
  // saved designs and the local draft. Members are kept adjacent in the array so
  // a group reads as one contiguous folder.
  const handleCreateGroup = useCallback((layerId) => {
    setLayers(prev => {
      const existing = new Set(prev.map(l => l.groupId).filter(Boolean));
      const gid = crypto.randomUUID();
      const name = `Group ${existing.size + 1}`;
      return prev.map(l => l.id === layerId ? { ...l, groupId: gid, groupName: name } : l);
    });
  }, [setLayers]);

  // Move a layer into an existing group, placing it adjacent to that group's
  // block so the folder stays contiguous.
  const handleAddToGroup = useCallback((layerId, gid) => {
    setLayers(prev => {
      const group = prev.filter(l => l.groupId === gid);
      if (!group.length) return prev;
      const src = prev.find(l => l.id === layerId);
      if (!src) return prev;
      // maskTo names a part of the old folder, so start afresh in the new one.
      const moved = { ...src, groupId: gid, groupName: group[0].groupName, maskTo: undefined };
      const without = prev.filter(l => l.id !== layerId);
      let insertAt = without.length;
      for (let i = 0; i < without.length; i++) if (without[i].groupId === gid) insertAt = i + 1;
      const arr = [...without];
      arr.splice(insertAt, 0, moved);
      return arr;
    });
  }, [setLayers]);

  // Remove one layer from its group, keeping the rest of the block contiguous.
  const handleRemoveFromGroup = useCallback((layerId) => {
    setLayers(prev => {
      const src = prev.find(l => l.id === layerId);
      if (!src?.groupId) return prev;
      const gid = src.groupId;
      const cleared = { ...src, groupId: undefined, groupName: undefined };
      const without = prev.filter(l => l.id !== layerId);
      let insertAt = without.length;
      for (let i = 0; i < without.length; i++) if (without[i].groupId === gid) insertAt = i + 1;
      const arr = [...without];
      arr.splice(insertAt, 0, cleared);
      return arr;
    });
  }, [setLayers]);

  const handleRenameGroup = useCallback((gid, name) => {
    setLayers(prev => prev.map(l => l.groupId === gid ? { ...l, groupName: name } : l));
  }, [setLayers]);

  // Toggle visibility for a whole group: if any member is visible, hide them
  // all; otherwise show them all.
  const handleToggleGroupVisible = useCallback((gid) => {
    setLayers(prev => {
      const anyVisible = prev.some(l => l.groupId === gid && l.visible);
      return prev.map(l => l.groupId === gid ? { ...l, visible: !anyVisible } : l);
    });
  }, [setLayers]);

  const handleToggleGroupLock = useCallback((gid) => {
    setLayers(prev => {
      const anyUnlocked = prev.some(l => l.groupId === gid && !l.locked);
      return prev.map(l => l.groupId === gid ? { ...l, locked: anyUnlocked } : l);
    });
  }, [setLayers]);

  // Recolour from the Layers-panel palettes (a folder, or the whole design).
  // `first` opens one undo step; the rest of a picker drag replaces it, so a
  // whole drag undoes in one go.
  const handleRecolour = useCallback((slots, rgb, first) => {
    setLayers(prev => applyColourToSlots(prev, slots, rgb), { commit: first });
  }, [setLayers]);

  // Disband a group but keep its layers.
  const handleUngroup = useCallback((gid) => {
    setLayers(prev => prev.map(l => l.groupId === gid ? { ...l, groupId: undefined, groupName: undefined } : l));
  }, [setLayers]);

  // Delete a whole group. Locked members are protected and left behind.
  const handleDeleteGroup = useCallback((gid) => {
    setLayers(prev => prev.filter(l => !(l.groupId === gid && !l.locked)));
    setSelectedId(prev => {
      const sel = layers.find(l => l.id === prev);
      return sel && sel.groupId === gid && !sel.locked ? null : prev;
    });
  }, [setLayers, layers]);

  const handleDelete = useCallback((id) => {
    let removed = false;
    setLayers(prev => {
      const target = prev.find(l => l.id === id);
      if (target?.locked) return prev; // locked layers can't be deleted
      removed = true;
      return prev.filter(l => l.id !== id);
    });
    if (removed) setSelectedId(prev => prev === id ? null : prev);
  }, [setLayers]);

  const handleDuplicate = useCallback((id) => {
    setLayers(prev => {
      const idx = prev.findIndex(l => l.id === id);
      if (idx === -1) return prev;
      const src = prev[idx];
      // Strip any trailing " N" so incremental naming continues from the base name.
      const base = (src.label || 'Layer').replace(/\s+\d+(?:\s*\(Mirror\))?$/i, '').replace(/\s*\(Mirror\)$/i, '');
      const copy = {
        ...src,
        id: crypto.randomUUID(),
        x: src.x + 30,
        y: src.y + 30,
        locked: false, // a fresh copy should be editable even if the source was locked
        corners: (src.corners || [{dx:0,dy:0},{dx:0,dy:0},{dx:0,dy:0},{dx:0,dy:0}]).map(c => ({ ...c })),
        edges: (src.edges || [{dx:0,dy:0},{dx:0,dy:0},{dx:0,dy:0},{dx:0,dy:0}]).map(e => ({ ...e })),
        label: nextLabel(base, prev),
      };
      // Freeform layers carry their geometry in `points`, not x/y — offset those too.
      if (src.type === 'freeform' && Array.isArray(src.points) && !src.contours) {
        copy.points = src.points.map(p => ({ x: p.x + 30, y: p.y + 30 }));
      }
      const arr = [...prev];
      arr.splice(idx + 1, 0, copy);
      return arr;
    });
  }, [setLayers, nextLabel]);

  // Mirror: duplicate the layer and rotate it 180° (offset slightly so it's visible).
  const handleMirror = useCallback((id) => {
    setLayers(prev => {
      const idx = prev.findIndex(l => l.id === id);
      if (idx === -1) return prev;
      const src = prev[idx];
      const base = (src.label || 'Layer').replace(/\s+\d+(?:\s*\(Mirror\))?$/i, '').replace(/\s*\(Mirror\)$/i, '');
      const copy = {
        ...src,
        id: crypto.randomUUID(),
        x: src.x + 30,
        y: src.y + 30,
        rotation: ((src.rotation || 0) + 180) % 360,
        locked: false, // a fresh copy should be editable even if the source was locked
        corners: (src.corners || [{dx:0,dy:0},{dx:0,dy:0},{dx:0,dy:0},{dx:0,dy:0}]).map(c => ({ ...c })),
        edges: (src.edges || [{dx:0,dy:0},{dx:0,dy:0},{dx:0,dy:0},{dx:0,dy:0}]).map(e => ({ ...e })),
        label: `${nextLabel(base, prev)} (Mirror)`,
      };
      const arr = [...prev];
      arr.splice(idx + 1, 0, copy);
      return arr;
    });
  }, [setLayers, nextLabel]);

  const handleImageLayer = useCallback((url, imgW, imgH, imgEl) => {
    const maxSize = Math.min(vehicle.canvasWidth, vehicle.canvasHeight) * 0.4;
    const scale = Math.min(maxSize / imgW, maxSize / imgH, 1);
    const w = imgW * scale;
    const h = imgH * scale;
    const layer = {
      id: crypto.randomUUID(),
      type: 'image',
      x: vehicle.canvasWidth / 2 - w / 2,
      y: vehicle.canvasHeight / 2 - h / 2,
      width: w,
      height: h,
      rx: 0,
      rotation: 0,
      skewX: 0,
      flipX: false,
      flipY: false,
      corners: [{ dx: 0, dy: 0 }, { dx: 0, dy: 0 }, { dx: 0, dy: 0 }, { dx: 0, dy: 0 }],
      edges: [{ dx: 0, dy: 0 }, { dx: 0, dy: 0 }, { dx: 0, dy: 0 }, { dx: 0, dy: 0 }],
      colour: '#FFFFFF',
      colour2: '#FFFFFF',
      opacity: 1,
      visible: true,
      locked: false,
      label: 'Image',
      imageUrl: url,
      _imgElement: imgEl,
    };
    setLayers(prev => {
      layer.label = nextLabel('Image', prev);
      return [...prev, layer];
    });
    setSelectedId(layer.id);
  }, [vehicle, setLayers, nextLabel]);

  const handleReorder = useCallback((fromIdx, toIdx) => {
    if (toIdx < 0 || toIdx >= layers.length) return;
    setLayers(prev => {
      const arr = [...prev];
      const [item] = arr.splice(fromIdx, 1);
      arr.splice(toIdx, 0, item);
      return arr;
    });
  }, [layers, setLayers]);

  const selectedLayer = layers.find(l => l.id === selectedId) || null;

  // Strip non-serializable / transient fields from layers (e.g. cached
  // _imgElement) and de-duplicate repeated images: when several image layers
  // share identical bytes (mirrors, tiled decals, the same logo placed twice),
  // only the first keeps the data — the rest reference it via `ref:<layerId>`.
  // resolveImageRefs() (below) reverses this on load. Zero visual change; it
  // just avoids storing the same image many times in one design.
  const serializeLayers = useCallback((arr) => {
    const firstByUrl = new Map(); // imageUrl -> id of the layer that owns the bytes
    return arr.map(({ _imgElement, ...rest }) => {
      if (rest.type === 'image' && typeof rest.imageUrl === 'string' && !rest.imageUrl.startsWith('ref:')) {
        const owner = firstByUrl.get(rest.imageUrl);
        if (owner) return { ...rest, imageUrl: `ref:${owner}` };
        firstByUrl.set(rest.imageUrl, rest.id);
      }
      return rest;
    });
  }, []);

  // Login is required to reach the tool, so these are always available.
  const requestSaveDesign = useCallback(() => setSaveOpen(true), []);

  const requestMyDesigns = useCallback(() => setMyDesignsOpen(true), []);

  // Save the current livery. Pass { update: true } to overwrite the design the
  // user loaded (currentDesignId); otherwise a new entry is created. Errors are
  // surfaced as a toast instead of failing silently.
  const handleSaveDesign = useCallback(async (name, { update = false } = {}) => {
    const payload = {
      name,
      vehicleId,
      baseColour,
      customColour,
      baseOpacity,
      layers: serializeLayers(layers),
    };
    try {
      if (update && currentDesignId) {
        await db.entities.SavedDesign.update(currentDesignId, payload);
      } else {
        const created = await db.entities.SavedDesign.create(payload);
        if (created?.id) setCurrentDesignId(created.id);
      }
      setCurrentDesignName(name);
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Could not save design',
        description: err?.message || 'Something went wrong. Please try again.',
      });
      throw err; // let the dialog know the save failed so it stays open
    }
    db.analytics.track({
      eventName: 'livery_saved',
      properties: {
        vehicle_id: vehicleId,
        vehicle_name: vehicle.name,
        layer_count: layers.length,
        updated: !!(update && currentDesignId),
      },
    });
    // Work is now safely persisted server-side — drop the local backup so a
    // future session doesn't offer to "restore" an already-saved design.
    clearDraft();
    toast({
      title: update && currentDesignId ? 'Design updated' : 'Design saved',
      description: `"${name}" was saved to your designs.`,
    });
  }, [vehicleId, vehicle.name, baseColour, customColour, baseOpacity, layers, serializeLayers, currentDesignId, clearDraft, toast]);

  // Image layers are saved with their imageUrl but not the live HTMLImageElement
  // (_imgElement is stripped before saving). Rebuild that element from the URL so
  // drawShape has something to draw — otherwise loaded images render as blank.
  // First resolve any de-duplicated `ref:` image URLs back to real bytes.
  const rehydrateImageLayers = useCallback((arr) => Promise.all(
    resolveImageRefs(arr || []).map((layer) => {
      if (layer.type !== 'image' || !layer.imageUrl) return layer;
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve({ ...layer, _imgElement: img });
        img.onerror = () => resolve(layer); // dead URL (e.g. old blob:) — keep layer, just no image
        img.src = layer.imageUrl;
      });
    })
  ), []);

  const handleLoadDesign = useCallback(async (design) => {
    setVehicleId(design.vehicleId);
    if (design.baseColour) setBaseColour(design.baseColour);
    if (design.customColour) setCustomColour(design.customColour);
    if (typeof design.baseOpacity === 'number') setBaseOpacity(design.baseOpacity);
    const layers = await rehydrateImageLayers(design.layers || []);
    resetLayers(layers);
    setSelectedId(null);
    // Remember which design this is so re-saving overwrites it in place.
    setCurrentDesignId(design.id);
    setCurrentDesignName(design.name);
    toast({ title: 'Design loaded', description: `"${design.name}" is ready to edit.` });
  }, [rehydrateImageLayers, resetLayers, toast]);

  // Continuously back the working state up to localStorage. Hold off while a
  // pending draft is awaiting the user's decision so we don't overwrite it with
  // the empty starting canvas before they've had a chance to restore it.
  useEffect(() => {
    if (pendingDraft) return;
    saveDraft({
      vehicleId,
      baseColour,
      customColour,
      baseOpacity,
      layers: serializeLayers(layers),
    });
  }, [pendingDraft, saveDraft, serializeLayers, vehicleId, baseColour, customColour, baseOpacity, layers]);

  const handleRestoreDraft = useCallback(async () => {
    const d = pendingDraft;
    if (!d) return;
    if (d.vehicleId) setVehicleId(d.vehicleId);
    if (d.baseColour) setBaseColour(d.baseColour);
    if (d.customColour) setCustomColour(d.customColour);
    if (typeof d.baseOpacity === 'number') setBaseOpacity(d.baseOpacity);
    const restored = await rehydrateImageLayers(d.layers || []);
    resetLayers(restored);
    setSelectedId(null);
    keepDraft();
    toast({
      title: 'Draft restored',
      description: 'Your unsaved work is back. Save it to keep it permanently.',
    });
  }, [pendingDraft, rehydrateImageLayers, resetLayers, keepDraft, toast]);

  const renderOffscreen = useCallback(() => {
    const offscreen = document.createElement('canvas');
    offscreen.width = vehicle.canvasWidth;
    offscreen.height = vehicle.canvasHeight;
    const ctx = offscreen.getContext('2d');
    ctx.fillStyle = resolvedBase;
    ctx.fillRect(0, 0, offscreen.width, offscreen.height);
    drawLiveryLayers(ctx, layers);
    // Class stickers — always on top for export
    if (stickersVisible && stickersImgRef.current) {
      ctx.drawImage(stickersImgRef.current, 0, 0, offscreen.width, offscreen.height);
    }
    return offscreen;
  }, [vehicle, resolvedBase, layers, stickersVisible]);

  // Paywall logic:
  //  • Anonymous users get 1 free export (tracked in localStorage).
  //  • Signed-in users get a 7-day unlimited free trial from signup, then 1 free
  //    export beyond that, then must subscribe.
  const TRIAL_DAYS = 7;
  const isInFreeTrial = useCallback(() => {
    if (!isAuthenticated || !user?.created_date) return false;
    const signupMs = new Date(user.created_date).getTime();
    if (Number.isNaN(signupMs)) return false;
    return (Date.now() - signupMs) < TRIAL_DAYS * 24 * 60 * 60 * 1000;
  }, [isAuthenticated, user]);

  const hasUsedFreeExport = useCallback(() => {
    if (isAuthenticated && user) return !!user.free_export_used;
    try { return localStorage.getItem('lmu_free_export_used') === '1'; } catch { return false; }
  }, [isAuthenticated, user]);

  const markFreeExportUsed = useCallback(async () => {
    if (isAuthenticated && user && !user.free_export_used) {
      try {
        await db.auth.updateMe({ free_export_used: true });
        checkUserAuth();
      } catch (e) { /* non-fatal */ }
    } else if (!isAuthenticated) {
      try { localStorage.setItem('lmu_free_export_used', '1'); } catch (e) { /* ignore */ }
    }
  }, [isAuthenticated, user, checkUserAuth]);

  const handleExport = useCallback(() => {
    db.analytics.track({
      eventName: 'export_dialog_opened',
      properties: {
        vehicle_id: vehicleId,
        vehicle_name: vehicle.name,
        layer_count: layers.length,
        base_colour: resolvedBase,
      },
    });
    // Gate: active subscribers and trial-window users pass. Otherwise honor the free export.
    if (PAYWALL_ENABLED && !hasActiveSub && !isInFreeTrial() && hasUsedFreeExport()) {
      setPaywallOpen(true);
      return;
    }
    setAdOpen(true);
  }, [vehicleId, vehicle.name, layers.length, resolvedBase, hasUsedFreeExport, hasActiveSub]);

  const handleDownload = useCallback(() => {
    db.analytics.track({
      eventName: 'livery_downloaded',
      properties: {
        vehicle_id: vehicleId,
        vehicle_name: vehicle.name,
        layer_count: layers.length,
        base_colour: resolvedBase,
      },
    });
    exportCanvasAsTga(renderOffscreen(), 'customskin.tga');
    // Material-region map next to it. Fired a moment later so the browser
    // treats it as a second download instead of dropping it.
    const regionCounts = Object.fromEntries(REGIONS.map(r => [r.key, 0]));
    for (const l of layers) if (l.region && l.region in regionCounts) regionCounts[l.region] += 1;
    const defaultRegionImg = regionImgRef.current;
    setTimeout(() => {
      exportCanvasAsTga(renderRegionMap({
        width: vehicle.canvasWidth,
        height: vehicle.canvasHeight,
        defaultImg: defaultRegionImg,
        layers,
      }), 'customskin_region.tga');
      db.analytics.track({
        eventName: 'region_map_downloaded',
        properties: {
          vehicle_id: vehicleId,
          vehicle_name: vehicle.name,
          layer_count: layers.length,
          region_layer_count: Object.values(regionCounts).reduce((a, b) => a + b, 0),
          has_default_region_map: !!defaultRegionImg,
          ...Object.fromEntries(Object.entries(regionCounts).map(([k, n]) => [`region_${k}`, n])),
        },
      });
    }, 400);
    // Only consume the "free export" if the user is NOT a subscriber AND not in their trial window.
    if (PAYWALL_ENABLED && !hasActiveSub && !isInFreeTrial()) markFreeExportUsed();
  }, [renderOffscreen, vehicleId, vehicle.name, vehicle.canvasWidth, vehicle.canvasHeight, layers, resolvedBase, hasActiveSub, isInFreeTrial, markFreeExportUsed]);

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-background">
      <TopBar
        vehicleId={vehicleId}
        onVehicleChange={handleVehicleChange}
        baseColour={baseColour}
        onBaseColourChange={setBaseColour}
        customColour={customColour}
        onCustomColourChange={setCustomColour}
        onExport={handleExport}
        onStartTutorial={() => setTutorialOpen(true)}
        onUndo={undo}
        onRedo={redo}
        canUndo={canUndo}
        canRedo={canRedo}
        onSaveDesign={requestSaveDesign}
        onOpenMyDesigns={requestMyDesigns}
        onOpenSuggestions={() => setSuggestOpen(true)}
        isAdmin={isAdminEmail(user?.email)}
        isAuthenticated={isAuthenticated}
        user={user}
        onLogout={() => logout(true)}
      />

      <ContestBanner
        onContestCar={requestContestVehicle}
        onContestCarAlready={vehicleId === CONTEST_VEHICLE_ID}
      />

      {pendingDraft && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 border-b border-accent/40 bg-accent/10 text-sm">
          <div className="flex items-center gap-2 text-foreground">
            <RotateCcw className="w-4 h-4 flex-shrink-0 text-accent" />
            <span>
              You have unsaved work from a previous session
              {pendingDraft.savedAt
                ? ` (${new Date(pendingDraft.savedAt).toLocaleString()})`
                : ''}
              . Restore it?
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="gradient"
              onClick={handleRestoreDraft}
              className="h-8 font-rajdhani font-semibold uppercase tracking-wide gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restore
            </Button>
            <Button size="sm" variant="ghost" onClick={clearDraft} className="h-8">
              Dismiss
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        {/* Left panel — shape toolbar */}
        <aside className="w-44 flex-shrink-0 border-r border-border bg-card p-2 flex flex-col gap-3 overflow-y-auto">
          <div data-tutorial="toolbar">
            <Toolbar
              onAddShape={handleAddShape}
              onAddText={handleAddText}
              onStartAreaDraw={handleStartAreaDraw}
              areaDrawing={areaDrawing}
              openGroup={toolbarGroup}
              onOpenGroupChange={setToolbarGroup}
            />
          </div>

          <CarPartsPanel
            url={vehicle.partsUrl}
            layers={layers}
            onAddParts={handleAddParts}
            onSelect={setSelectedId}
            onHoverPart={setHoverPart}
          />
          <div data-tutorial="image-import">
            <ImageImport onImageLayer={handleImageLayer} />
          </div>

          <div data-tutorial="base-controls" className="mt-auto flex flex-col gap-3 pb-1">
            {/* Base colour controls */}
            <div className="flex flex-col gap-2">
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-rajdhani">Base</p>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={baseColour === 'custom' ? customColour : baseColour}
                  onChange={e => {
                    setCustomColour(e.target.value);
                    setBaseColour('custom');
                  }}
                  className="w-7 h-7 rounded cursor-pointer border border-border bg-transparent flex-shrink-0"
                />
                <Input
                  value={baseColour === 'custom' ? customColour : baseColour}
                  onChange={e => {
                    setCustomColour(e.target.value);
                    setBaseColour('custom');
                  }}
                  className="h-7 text-xs font-mono uppercase"
                />
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[10px] text-muted-foreground">Opacity</span>
                <span className="text-[10px] text-muted-foreground">{Math.round(baseOpacity * 100)}%</span>
              </div>
              <Slider
                min={0} max={1} step={0.01}
                value={[baseOpacity]}
                onValueChange={([v]) => setBaseOpacity(v)}
              />
            </div>

            {/* UV Guide toggle */}
            <div className="flex items-center gap-2">
              <Switch
                id="uv-toggle"
                checked={uvVisible}
                onCheckedChange={setUvVisible}
                className="data-[state=checked]:bg-primary scale-75"
              />
              <Label htmlFor="uv-toggle" className="text-xs text-muted-foreground cursor-pointer">UV Guide</Label>
            </div>

            {/* Class Stickers toggle */}
            <div className="flex items-center gap-2">
              <Switch
                id="stickers-toggle"
                checked={stickersVisible}
                onCheckedChange={setStickersVisible}
                disabled={!vehicle.classStickers}
                className="data-[state=checked]:bg-primary scale-75"
              />
              <Label htmlFor="stickers-toggle" className={`text-xs cursor-pointer ${vehicle.classStickers ? 'text-muted-foreground' : 'text-muted-foreground/40'}`}>
                Class Stickers
              </Label>
            </div>

            {/* Guide Lines toggle */}
            <div className="flex items-center gap-2">
              <Switch
                id="guides-toggle"
                checked={guidesVisible}
                onCheckedChange={setGuidesVisible}
                className="data-[state=checked]:bg-primary scale-75"
              />
              <Label htmlFor="guides-toggle" className="text-xs text-muted-foreground cursor-pointer">Guide Lines</Label>
            </div>

            {/* Material-region map preview (customskin_region.tga) */}
            <div
              className="flex items-center gap-2"
              title="Preview the material map: base paint, carbon, option 1, option 2 and stickers"
            >
              <Switch
                id="region-toggle"
                checked={regionPreview}
                onCheckedChange={(v) => {
                  setRegionPreview(v);
                  if (v) {
                    db.analytics.track({
                      eventName: 'region_preview_opened',
                      properties: { vehicle_id: vehicleId, vehicle_name: vehicle.name },
                    });
                  }
                }}
                className="data-[state=checked]:bg-primary scale-75"
              />
              <Label htmlFor="region-toggle" className="text-xs text-muted-foreground cursor-pointer">Region Map</Label>
            </div>

            <button
              type="button"
              onClick={() => setWhatsNewOpen(true)}
              className="flex items-center gap-2 py-1 text-xs text-muted-foreground transition-colors hover:text-accent"
            >
              <Megaphone className="w-3.5 h-3.5 text-primary" />
              What&apos;s new
            </button>

            <ContestSidebarCard
              isContestCar={vehicleId === CONTEST_VEHICLE_ID}
              onContestCar={requestContestVehicle}
              onImageLayer={handleImageLayer}
              onBaseColour={setBaseColour}
            />
            <ApexAioPromo />
          </div>
        </aside>

        {/* Canvas */}
        <div
          data-tutorial="canvas"
          className="flex-1 flex overflow-hidden relative"
          onDragOver={e => { e.preventDefault(); setCanvasDragging(true); }}
          onDragLeave={e => {
            // Only clear when leaving the wrapper itself, not child elements
            if (e.currentTarget === e.target) setCanvasDragging(false);
          }}
          onDrop={e => {
            e.preventDefault();
            setCanvasDragging(false);
            const file = e.dataTransfer.files?.[0];
            loadImageFile(file, handleImageLayer);
          }}
        >
        {canvasDragging && (
          <div className="pointer-events-none absolute inset-3 z-10 border-2 border-dashed border-primary bg-primary/10 rounded-lg flex items-center justify-center">
            <span className="text-primary text-sm font-rajdhani font-bold uppercase tracking-widest">Drop image to add</span>
          </div>
        )}
        <LiveryCanvas
          vehicle={vehicle}
          baseColour={resolvedBase}
          baseOpacity={baseOpacity}
          layers={layers}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onLayerChange={handleLayerDrag}
          onLayerCommit={handleLayerCommit}
          uvVisible={uvVisible}
          stickersVisible={stickersVisible}
          guidesVisible={guidesVisible}
          regionPreview={regionPreview ? regionPreviewCanvas : null}
          drawMode={areaDrawing}
          hoverPart={hoverPart}
          onFinishDraw={handleFinishDraw}
          onCancelDraw={handleCancelDraw}
        />
        </div>

        {/* Right panel — layers + properties */}
        <aside className="w-80 flex-shrink-0 border-l border-border bg-card flex flex-col overflow-hidden">
          <ScrollArea className="flex-1 p-2 [&_[data-radix-scroll-area-viewport]>div]:!block">
            <div data-tutorial="layers">
            <LayerPanel
              layers={layers}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onToggleVisible={handleToggleVisible}
              onToggleLock={handleToggleLock}
              onRename={handleRenameLayer}
              onDelete={handleDelete}
              onDuplicate={handleDuplicate}
              onMirror={handleMirror}
              onReorder={handleReorder}
              onCreateGroup={handleCreateGroup}
              onAddToGroup={handleAddToGroup}
              onRemoveFromGroup={handleRemoveFromGroup}
              onRenameGroup={handleRenameGroup}
              onToggleGroupVisible={handleToggleGroupVisible}
              onToggleGroupLock={handleToggleGroupLock}
              onUngroup={handleUngroup}
              onDeleteGroup={handleDeleteGroup}
              onRecolour={handleRecolour}
              onSetRegion={handleSetRegion}
            />
            </div>

            <div data-tutorial="properties">
            {selectedLayer && (
              <>
                <div className="my-3 h-px bg-border" />
                {selectedLayer.locked ? (
                  <div className="flex flex-col items-center gap-3 py-6 px-3 text-center">
                    <Lock className="w-6 h-6 text-primary" />
                    <p className="text-xs text-muted-foreground">
                      <span className="text-foreground font-semibold">{selectedLayer.label}</span> is locked.
                      Unlock it to move or edit.
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleToggleLock(selectedLayer.id)}
                      className="gap-1.5"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      Unlock layer
                    </Button>
                  </div>
                ) : (
                  <PropertiesPanel
                    layer={selectedLayer}
                    maskParts={maskPartsFor(selectedLayer, layers)}
                    onChange={handleLayerChange}
                    onSetRegion={handleSetRegion}
                    onSetChrome={handleSetChrome}
                  />
                )}
              </>
            )}
            </div>
          </ScrollArea>
        </aside>
      </div>

      <MobileWarningDialog />
      <SaveDesignDialog
        open={saveOpen}
        onOpenChange={setSaveOpen}
        onSave={handleSaveDesign}
        currentDesignId={currentDesignId}
        currentDesignName={currentDesignName}
      />
      <MyDesignsDialog open={myDesignsOpen} onOpenChange={setMyDesignsOpen} onLoad={handleLoadDesign} />
      <ExportAdDialog open={adOpen} onOpenChange={setAdOpen} onDownload={handleDownload} />
      <PaywallDialog open={paywallOpen} onOpenChange={setPaywallOpen} />
      <SuggestionDialog open={suggestOpen} onOpenChange={setSuggestOpen} />
      <WhatsNewDialog open={whatsNewOpen} onOpenChange={setWhatsNewOpen} />
      <ContestAnnounceDialog open={contestOpen} onOpenChange={setContestOpen} onContestCar={requestContestVehicle} />
      <AlertDialog open={contestSwitchPlacement !== null} onOpenChange={(v) => { if (!v) setContestSwitchPlacement(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Switch to the contest car?</AlertDialogTitle>
            <AlertDialogDescription>
              Changing vehicle starts a fresh design and clears the canvas. Save your current design first if you want to keep it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep working</AlertDialogCancel>
            <AlertDialogAction onClick={() => { handleVehicleChange(CONTEST_VEHICLE_ID); setContestSwitchPlacement(null); }}>
              Switch car
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <InteractiveTutorial
        open={tutorialOpen}
        onClose={() => setTutorialOpen(false)}
        onStepChange={(step) => { if (step?.group) setToolbarGroup(step.group); }}
      />
    </div>
  );
}