"use client";

import gsap from "gsap";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { starPoints } from "@/campus/geometry";
import { cellCenter, clusterOffset, ROOMS } from "@/campus/rooms";
import { BLOCKS, BOUNDS, DOME, FLOORS, floorName, floorShort, type Poly } from "@/campus/shape";
import { colorOf } from "@/lib/colors";
import type { Placement } from "@/lib/placements";

// Plan units: 1 unit ≈ 0.45 m. Floors are drawn a little taller than life so
// the slabs read at an isometric angle.
const FH = 15;
const SLAB = FH - 2.2;
const LIFT = 70;
const STEM = 26;
const TOP = FLOORS.length * FH;
const ISO = { theta: THREE.MathUtils.degToRad(38), phi: THREE.MathUtils.degToRad(33) };
const TOPDOWN = { theta: 0, phi: THREE.MathUtils.degToRad(89.4) };
const PAD = 24; // same padding as FloorPlan so the hand-off lines up
const DOT_PX = 13;

const C = {
  plate: new THREE.Color("#111217"),
  plateHi: new THREE.Color("#15171d"),
  line: new THREE.Color("#30333c"),
  mid: new THREE.Color("#6b7080"),
  hi: new THREE.Color("#eceef2"),
  grid: new THREE.Color("#1b1d23"),
};

const toWorld = (x: number, y: number) => new THREE.Vector2(x - BOUNDS.cx, y - BOUNDS.cy);

function shapeOf(outline: Poly, holes: Poly[]) {
  const s = new THREE.Shape(outline.map(([x, y]) => toWorld(x, y)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => toWorld(x, y))));
  return s;
}

/** Shape in the XY plane → prism standing on y = 0 with plan y along world z. */
function prism(shape: THREE.Shape, depth: number) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 });
  g.rotateX(Math.PI / 2);
  g.translate(0, depth, 0);
  return g;
}

function starDome(height: number, rise: number) {
  const pts = starPoints(DOME.cx, DOME.cy, DOME.r, DOME.points).map(([x, y]) => toWorld(x, y));
  const base = prism(new THREE.Shape(pts), height);
  const c = toWorld(DOME.cx, DOME.cy);
  const pos: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    pos.push(a.x, height, a.y, b.x, height, b.y, c.x, height + rise, c.y);
  }
  const roof = new THREE.BufferGeometry();
  roof.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  roof.computeVertexNormals();
  return { base, roof };
}

function roomGrid() {
  const pos: number[] = [];
  for (const r of ROOMS) {
    const a = toWorld(r.x, r.y);
    const b = toWorld(r.x + r.w, r.y + r.h);
    pos.push(a.x, 0, a.y, b.x, 0, a.y, b.x, 0, a.y, b.x, 0, b.y, b.x, 0, b.y, a.x, 0, b.y, a.x, 0, b.y, a.x, 0, a.y);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

function dotTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#0b0c0f";
  g.beginPath();
  g.arc(32, 32, 26, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 7;
  g.strokeStyle = "#ffffff";
  g.stroke();
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.arc(32, 32, 9, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface FloorParts {
  group: THREE.Group;
  fill: THREE.MeshBasicMaterial;
  edges: THREE.LineBasicMaterial;
  rooms: THREE.LineBasicMaterial;
  meshes: THREE.Mesh[];
  markers: THREE.Group;
}

export interface Campus3DProps {
  placements: Placement[];
  /** Hover and click floors. Off for the landing hero. */
  interactive?: boolean;
  /** Cycle the hover lift on its own (landing hero). */
  autoplay?: boolean;
  /** Set to a floor to fly over it top-down; null for the isometric view. */
  selectedFloor?: number | null;
  onSelectFloor?: (floor: number) => void;
  /** Fires once the camera has landed after selectedFloor changed. */
  onSettled?: (floor: number | null) => void;
  className?: string;
}

export default function Campus3D({
  placements,
  interactive = false,
  autoplay = false,
  selectedFloor = null,
  onSelectFloor,
  onSettled,
  className,
}: Campus3DProps) {
  const host = useRef<HTMLDivElement>(null);
  const labelsHost = useRef<HTMLDivElement>(null);
  const api = useRef<{
    setMarkers: (p: Placement[]) => void;
    select: (f: number | null) => void;
  } | null>(null);
  const cb = useRef({ onSelectFloor, onSettled });
  useEffect(() => {
    cb.current = { onSelectFloor, onSettled };
  });
  const [hover, setHover] = useState<{ floor: number; x: number; y: number } | null>(null);

  const perFloor = useMemo(() => {
    const m = new Map<number, Placement[]>();
    for (const p of placements) if (p.loc?.onMap) m.set(p.loc.floor, [...(m.get(p.loc.floor) ?? []), p]);
    return m;
  }, [placements]);

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    el.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -5000, 5000);
    const cam = { theta: ISO.theta, phi: ISO.phi, halfH: 400, tx: 0, ty: TOP / 2, tz: 0, drift: 1 };

    const disposables: { dispose(): void }[] = [];
    const keep = <T extends { dispose(): void }>(d: T) => (disposables.push(d), d);

    // Ground grid.
    const grid = new THREE.GridHelper(1400, 50, C.grid, C.grid);
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.9;
    grid.position.y = -0.5;
    scene.add(grid);
    keep(grid.geometry);
    keep(grid.material as THREE.Material);

    const shapes = BLOCKS.map((b) => shapeOf(b.outline, b.holes));
    const roomGeo = keep(roomGrid());
    const floors: FloorParts[] = FLOORS.map((f) => {
      const group = new THREE.Group();
      group.position.y = f * FH;
      group.userData.floor = f;
      const fill = keep(
        new THREE.MeshBasicMaterial({ color: C.plate, transparent: true, opacity: 1, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
      );
      const edges = keep(new THREE.LineBasicMaterial({ color: C.mid, transparent: true, opacity: 0.95 }));
      const rooms = keep(new THREE.LineBasicMaterial({ color: C.line, transparent: true, opacity: 0 }));
      const meshes: THREE.Mesh[] = [];
      for (const s of shapes) {
        const g = keep(prism(s, SLAB));
        const mesh = new THREE.Mesh(g, fill);
        mesh.userData.floor = f;
        meshes.push(mesh);
        group.add(mesh);
        group.add(new THREE.LineSegments(keep(new THREE.EdgesGeometry(g, 15)), edges));
      }
      const grid = new THREE.LineSegments(roomGeo, rooms);
      grid.position.y = SLAB + 0.15;
      group.add(grid);
      const markers = new THREE.Group();
      group.add(markers);
      scene.add(group);
      return { group, fill, edges, rooms, meshes, markers };
    });

    // The star-roofed pavilion in the south court.
    const dome = starDome(FH * 1.25, 18);
    const domeFill = keep(new THREE.MeshBasicMaterial({ color: C.plateHi, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, side: THREE.DoubleSide }));
    const domeEdge = keep(new THREE.LineBasicMaterial({ color: C.mid }));
    for (const g of [dome.base, dome.roof]) {
      keep(g);
      scene.add(new THREE.Mesh(g, domeFill));
      scene.add(new THREE.LineSegments(keep(new THREE.EdgesGeometry(g, 1)), domeEdge));
    }

    // Markers: a fixed-size dot in the room plus a stem up out of the roof.
    const dotTex = keep(dotTexture());
    let labelEls: { el: HTMLDivElement; anchor: THREE.Object3D }[] = [];
    // Orthographic camera: sprite scale is in world units, so it is reset each
    // frame to keep the dots a fixed size on screen.
    let dots: THREE.Sprite[] = [];
    const markerMats: THREE.Material[] = [];
    const setMarkers = (list: Placement[]) => {
      for (const f of floors) f.markers.clear();
      markerMats.splice(0).forEach((m) => m.dispose());
      labelsHost.current?.replaceChildren();
      labelEls = [];
      dots = [];
      const groups = new Map<string, Placement[]>();
      for (const p of list) {
        if (!p.loc?.onMap || !p.loc.cell) continue;
        const key = `${p.loc.floor}:${p.loc.cell.wing}${p.loc.cell.n}`;
        groups.set(key, [...(groups.get(key) ?? []), p]);
      }
      for (const g of groups.values())
        g.forEach((p, i) => {
          const floor = floors.find((f) => f.group.userData.floor === p.loc!.floor);
          if (!floor) return;
          const [cx, cy] = cellCenter(p.loc!.cell!);
          const [ox, oy] = clusterOffset(i, g.length, 6);
          const w = toWorld(cx + ox, cy + oy);
          const color = new THREE.Color(colorOf(p.person));
          const mat = new THREE.SpriteMaterial({ map: dotTex, color, depthTest: false, sizeAttenuation: false, transparent: true });
          markerMats.push(mat);
          const dot = new THREE.Sprite(mat);
          dots.push(dot);
          dot.position.set(w.x, SLAB * 0.5, w.y);
          dot.renderOrder = 10;
          const stemTop = TOP - p.loc!.floor * FH + STEM;
          const stemMat = new THREE.LineDashedMaterial({ color, dashSize: 2.5, gapSize: 2, depthTest: false, transparent: true, opacity: 0.85 });
          markerMats.push(stemMat);
          const stemGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(w.x, SLAB * 0.5, w.y), new THREE.Vector3(w.x, stemTop, w.y)]);
          const stem = new THREE.Line(stemGeo, stemMat);
          stem.computeLineDistances();
          stem.renderOrder = 9;
          const anchor = new THREE.Object3D();
          anchor.position.set(w.x, stemTop, w.y);
          floor.markers.add(dot, stem, anchor);
          stem.userData.geo = stemGeo;
          if (labelsHost.current) {
            const el = document.createElement("div");
            el.className = "absolute left-0 top-0 whitespace-nowrap rounded-full border bg-ink/85 px-2 py-0.5 font-mono text-[10.5px] leading-4 backdrop-blur-sm transition-opacity duration-300";
            el.style.borderColor = colorOf(p.person);
            el.style.color = colorOf(p.person);
            el.textContent = `${p.person.isMe ? "you" : p.person.name} · ${p.loc!.code}`;
            labelsHost.current.appendChild(el);
            labelEls.push({ el, anchor });
          }
        });
    };

    // Camera framing.
    const basis = (theta: number, phi: number) => {
      const dir = new THREE.Vector3(Math.cos(phi) * Math.sin(theta), Math.sin(phi), Math.cos(phi) * Math.cos(theta));
      const fwd = dir.clone().negate();
      const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
      const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
      return { dir, right, up };
    };
    const size = () => ({ w: el.clientWidth || 1, h: el.clientHeight || 1 });
    const fitIso = () => {
      const { w, h } = size();
      const aspect = w / h;
      const { right, up } = basis(ISO.theta, ISO.phi);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const X of [BOUNDS.x0 - BOUNDS.cx, BOUNDS.x1 - BOUNDS.cx])
        for (const Z of [BOUNDS.y0 - BOUNDS.cy, BOUNDS.y1 - BOUNDS.cy])
          for (const Y of [0, TOP + STEM + LIFT * 0.45]) {
            const v = new THREE.Vector3(X, Y, Z);
            const a = v.dot(right);
            const b = v.dot(up);
            x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b);
          }
      const halfH = Math.max((y1 - y0) / 2, (x1 - x0) / 2 / aspect) * 1.06;
      const c = right.multiplyScalar((x0 + x1) / 2).add(up.multiplyScalar((y0 + y1) / 2));
      return { halfH, tx: c.x, ty: c.y, tz: c.z };
    };
    const fitTop = (floor: number) => {
      const { w, h } = size();
      const aspect = w / h;
      const vw = BOUNDS.w + PAD * 2;
      const vh = BOUNDS.h + PAD * 2;
      return { halfH: Math.max(vh / 2, vw / 2 / aspect), tx: 0, ty: floor * FH + SLAB, tz: 0 };
    };
    Object.assign(cam, fitIso());

    const applyCamera = (t: number) => {
      const { w, h } = size();
      const aspect = w / h;
      const drift = Math.sin(t * 0.00018) * THREE.MathUtils.degToRad(5) * cam.drift;
      const { dir } = basis(cam.theta + drift, cam.phi);
      const target = new THREE.Vector3(cam.tx, cam.ty, cam.tz);
      camera.position.copy(target).addScaledVector(dir, 2000);
      camera.up.set(0, 1, 0);
      camera.lookAt(target);
      camera.left = -cam.halfH * aspect;
      camera.right = cam.halfH * aspect;
      camera.top = cam.halfH;
      camera.bottom = -cam.halfH;
      camera.updateProjectionMatrix();
    };

    // Floor states.
    let hovered: number | null = null;
    let selected: number | null = null;
    const layout = () => {
      for (const f of floors) {
        const n = f.group.userData.floor as number;
        const focus = selected ?? hovered;
        const lifted = focus !== null && n > focus;
        const isFocus = focus === n;
        const gone = selected !== null && n > selected;
        // Floors above the focused one rise and turn to glass so it shows through.
        gsap.to(f.group.position, { y: n * FH + (lifted ? LIFT + (selected !== null ? 160 : 0) : 0), duration: 0.7, ease: "expo.out", overwrite: "auto" });
        gsap.to(f.rooms, { opacity: isFocus ? 1 : 0, duration: 0.45, overwrite: "auto" });
        gsap.to(f.fill, { opacity: gone ? 0 : lifted ? 0.12 : 1, duration: 0.5, overwrite: "auto" });
        gsap.to(f.edges, { opacity: gone ? 0 : isFocus ? 1 : lifted ? 0.28 : focus === null ? 0.95 : 0.5, duration: 0.45, overwrite: "auto" });
        f.fill.depthWrite = !lifted && !gone;
        f.edges.color.copy(isFocus ? C.hi : C.mid);
        f.rooms.color.copy(isFocus ? C.mid : C.line);
        f.fill.color.copy(isFocus ? C.plateHi : C.plate);
        f.markers.visible = selected === null || n === selected;
      }
      if (labelsHost.current) labelsHost.current.style.opacity = selected === null ? "1" : "0";
    };

    const select = (f: number | null) => {
      selected = f;
      hovered = null;
      setHover(null);
      layout();
      const to = f === null ? { ...ISO, ...fitIso(), drift: 1 } : { ...TOPDOWN, ...fitTop(f), drift: 0 };
      gsap.to(cam, {
        ...to,
        duration: 1.1,
        ease: "power3.inOut",
        overwrite: true,
        onComplete: () => cb.current.onSettled?.(f),
      });
    };

    // Pointer: hover lifts the floors above, click selects.
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const pick = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(floors.flatMap((f) => (f.fill.opacity > 0.5 ? f.meshes : [])), false)[0];
      return hit ? (hit.object.userData.floor as number) : null;
    };
    const onMove = (e: PointerEvent) => {
      if (selected !== null || e.pointerType !== "mouse") return;
      const f = pick(e);
      const r = el.getBoundingClientRect();
      if (f !== hovered) {
        hovered = f;
        layout();
      }
      renderer.domElement.style.cursor = f === null ? "default" : "pointer";
      setHover(f === null ? null : { floor: f, x: e.clientX - r.left, y: e.clientY - r.top });
    };
    const onLeave = () => {
      if (hovered === null) return;
      hovered = null;
      layout();
      setHover(null);
    };
    const onClick = (e: MouseEvent) => {
      if (selected !== null) return;
      const f = pick(e as PointerEvent);
      if (f !== null) cb.current.onSelectFloor?.(f);
    };
    if (interactive) {
      renderer.domElement.addEventListener("pointermove", onMove);
      renderer.domElement.addEventListener("pointerleave", onLeave);
      renderer.domElement.addEventListener("click", onClick);
    }

    // Landing hero: walk the lift up and down the floors on its own.
    let autoTimer: ReturnType<typeof setInterval> | undefined;
    if (autoplay) {
      const seq = [null, 0, 1, 2, null, 1] as const;
      let i = 0;
      autoTimer = setInterval(() => {
        hovered = seq[i++ % seq.length];
        layout();
      }, 2200);
    }

    // Render loop, paused when off screen or the tab is hidden.
    const resize = () => {
      const { w, h } = size();
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      if (selected === null) Object.assign(cam, fitIso());
      else Object.assign(cam, fitTop(selected));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    const v = new THREE.Vector3();
    let visible = true;
    const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    io.observe(el);
    renderer.setAnimationLoop((t) => {
      if (!visible || document.hidden) return;
      applyCamera(t);
      renderer.render(scene, camera);
      const { w, h } = size();
      const unitsPerPx = (2 * cam.halfH) / h;
      for (const d of dots) d.scale.setScalar(DOT_PX * unitsPerPx);
      // Place labels at their stem tops, then push overlapping ones upward.
      const boxes: { x: number; y: number; w: number; h: number }[] = [];
      const placed = labelEls
        .map(({ el: label, anchor }) => {
          anchor.getWorldPosition(v).project(camera);
          label.style.visibility = anchor.parent?.visible ? "visible" : "hidden";
          return { label, x: ((v.x + 1) / 2) * w - 8, y: ((1 - v.y) / 2) * h - 22 };
        })
        .sort((a, b) => b.y - a.y);
      for (const p of placed) {
        const bw = p.label.offsetWidth || 90;
        const bh = (p.label.offsetHeight || 18) + 3;
        let y = p.y;
        for (let guard = 0; guard < 12; guard++) {
          const hit = boxes.find((b) => p.x < b.x + b.w && p.x + bw > b.x && y < b.y + b.h && y + bh > b.y);
          if (!hit) break;
          y = hit.y - bh;
        }
        boxes.push({ x: p.x, y, w: bw, h: bh });
        p.label.style.transform = `translate(${p.x}px, ${y}px)`;
      }
    });

    api.current = { setMarkers, select };
    layout();

    return () => {
      api.current = null;
      clearInterval(autoTimer);
      renderer.setAnimationLoop(null);
      ro.disconnect();
      io.disconnect();
      gsap.killTweensOf(cam);
      for (const f of floors) {
        gsap.killTweensOf(f.group.position);
        gsap.killTweensOf([f.rooms, f.fill, f.edges]);
        f.markers.traverse((o) => (o.userData.geo as THREE.BufferGeometry | undefined)?.dispose());
      }
      markerMats.forEach((m) => m.dispose());
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [interactive, autoplay]);

  useEffect(() => {
    api.current?.setMarkers(placements);
  }, [placements, interactive, autoplay]);

  useEffect(() => {
    api.current?.select(selectedFloor);
  }, [selectedFloor]);

  const hovered = hover ? perFloor.get(hover.floor) ?? [] : [];

  return (
    <div className={className ?? "relative"}>
      <div ref={host} className="absolute inset-0" />
      <div ref={labelsHost} className="pointer-events-none absolute inset-0 transition-opacity duration-500" />
      {hover && (
        <div
          className="pointer-events-none absolute z-10 min-w-36 rounded-lg border border-line-2 bg-ink/90 px-3 py-2 backdrop-blur"
          style={{ transform: `translate(${hover.x + 16}px, ${hover.y + 12}px)`, left: 0, top: 0 }}
        >
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-sm text-hi">{floorName(hover.floor)}</span>
            <span className="font-mono text-[11px] text-mid">{floorShort(hover.floor)}</span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-dim">
            {hovered.length === 0 ? "nobody here now" : hovered.map((p) => (p.person.isMe ? "you" : p.person.name)).join(", ")}
          </div>
          <div className="mt-1.5 font-mono text-[10px] text-mid">click to open the floor</div>
        </div>
      )}
    </div>
  );
}
