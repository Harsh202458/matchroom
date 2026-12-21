'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { sounds } from '../utils/sound';
import { isEligiblePair } from '../utils/matching';
import { loadMatches } from '../utils/data';
import SocialBadges from './SocialBadges';
import { avatarUrl } from '../utils/paths';

export interface PersonNode {
  id: number | string;
  name: string;
  headline: string;
  photo: string;
  gender?: 'male' | 'female' | 'other' | string;
  looking_for?: 'men' | 'women' | 'everyone' | string;
  seeking?: 'men' | 'women' | 'everyone' | string;
  location?: string;
  followers?: number;
  interests?: string[];
  hobbies?: string[];
  values?: string[];
  needs?: string[];
  dealbreakers?: string[];
  agentVoice?: string;
  summary?: string;
  observed_facts?: string[];
  inferred_traits?: { trait: string; rationale: string; confidence: string }[];
  unknown_factors?: string[];
  linkedin_url?: string;
  instagram_url?: string;
  isVerified?: boolean; // agents created before readFrom existed
  readFrom?: string[];
}

interface MatchmakingFieldProps {
  people: PersonNode[];
  onSelectPerson?: (person: PersonNode) => void;
  selectedPersonId?: number | string | null;
  ambientOnly?: boolean;
}

// Lightweight fast pseudo-noise
function pseudoNoise(x: number, y: number, t: number): number {
  return Math.sin(x * 0.003 + t) * Math.cos(y * 0.003 + t * 0.8) +
         Math.sin((x + y) * 0.002 - t * 0.5) * 0.5;
}

export default function MatchmakingField({
  people,
  onSelectPerson,
  selectedPersonId,
  ambientOnly = false
}: MatchmakingFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoveredNode, setHoveredNode] = useState<PersonNode | null>(null);
  // Hover card is moved by writing to the DOM directly: no React render per mouse move
  const hoverCardRef = useRef<HTMLDivElement | null>(null);
  const hoverPosRef = useRef({ x: 0, y: 0 });
  const [activeToast, setActiveToast] = useState<{ pA: string; pB: string; score: number } | null>(null);

  // Synchronous refs for 60fps rendering without React re-render lag
  const hoveredIdRef = useRef<number | string | null>(null);
  const pausedRef = useRef(false);
  // Bumped when the window crosses the phone breakpoint, to lay the field out again
  const [layout, setLayout] = useState(0);
  const scrollYRef = useRef(0);
  const scrollProgressRef = useRef(0);

  useEffect(() => {
    pausedRef.current = Boolean(selectedPersonId);
  }, [selectedPersonId]);

  // Keep the latest callback in a ref. Depending on it directly rebuilt the whole
  // canvas (nodes, timers, images) every time the parent re-rendered.
  const onSelectRef = useRef(onSelectPerson);
  useEffect(() => {
    onSelectRef.current = onSelectPerson;
  }, [onSelectPerson]);

  const placeHoverCard = () => {
    const el = hoverCardRef.current;
    if (!el) return;
    const { x, y } = hoverPosRef.current;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const gap = 40;
    const fitsRight = x + gap + w < window.innerWidth - 8;
    const fitsLeft = x - gap - w > 8;
    // Beside the photo where there is room, otherwise (phones) above or below it
    const toLeft = fitsLeft && (!fitsRight || x < window.innerWidth / 2); // away from the headline if possible
    const left = toLeft ? x - gap - w : fitsRight ? x + gap : Math.max(8, Math.min(window.innerWidth - w - 8, x - w / 2));
    const top = fitsRight || fitsLeft ? y - h / 2 : y - h - gap > 84 ? y - h - gap : y + gap;
    el.style.left = `${left}px`;
    el.style.top = `${Math.max(84, Math.min(window.innerHeight - h - 12, top))}px`;
  };

  // Position the card as soon as it mounts
  useEffect(() => {
    if (hoveredNode) placeHoverCard();
  }, [hoveredNode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let animId: number;
    let time = 0;
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const prefersReducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Scroll listener for smooth parallax & camera depth
    const handleScroll = () => {
      const sy = window.scrollY || 0;
      scrollYRef.current = sy;
      // The notice belongs to the hero: never leave it over the text further down
      if (sy > window.innerHeight * 0.5) setActiveToast(null);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollProgressRef.current = Math.min(1, Math.max(0, sy / maxScroll));
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    /**
     * Where photos may be, in page coordinates, measured from the real hero:
     * phones get a reserved band ([data-field-zone]); wider screens get everything
     * between the navbar and the fold except the hero text ([data-keep-clear]).
     */
    let zone = { left: 0, top: 90, right: window.innerWidth, bottom: window.innerHeight };
    let clear: { left: number; top: number; right: number; bottom: number } | null = null;
    const pageRect = (el: Element | null) => {
      const b = el?.getBoundingClientRect();
      return b && b.width ? { left: b.left, top: b.top + window.scrollY, right: b.right, bottom: b.bottom + window.scrollY } : null;
    };
    const measure = () => {
      const band = isMobile ? pageRect(document.querySelector('[data-field-zone]')) : null;
      zone = band ?? { left: 0, top: 90, right: window.innerWidth, bottom: window.innerHeight };
      clear = band ? null : pageRect(document.querySelector('[data-keep-clear]'));
    };

    // Handle DPR capped to 1.5 to guarantee 60fps without GPU throttling
    const updateSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.resetTransform?.();
      ctx.scale(dpr, dpr);
      if (w < 768 !== isMobile) setLayout(n => n + 1);
      measure();
    };
    updateSize();
    window.addEventListener('resize', updateSize);

    // Ambient particles: lightweight and subtle
    const particleCount = ambientOnly ? 35 : (isMobile ? 40 : 70);
    const particles = Array.from({ length: particleCount }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      radius: Math.random() * 1.0 + 0.5,
      alpha: Math.random() * 0.12 + 0.04,
      speedX: (Math.random() - 0.5) * 0.15,
      speedY: (Math.random() - 0.5) * 0.15
    }));

    // If ambient-only, run ultra-light particle loop and return
    if (ambientOnly) {
      let lastAmbient = 0;
      const renderAmbient = (now: number = performance.now()) => {
        if (document.hidden || now - lastAmbient < 32) {
          animId = requestAnimationFrame(renderAmbient);
          return;
        }
        lastAmbient = now;
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        ctx.fillStyle = 'rgba(244, 244, 246, 0.1)';
        particles.forEach(p => {
          p.x += p.speedX;
          p.y += p.speedY;
          if (p.x < 0) p.x = window.innerWidth;
          if (p.x > window.innerWidth) p.x = 0;
          if (p.y < 0) p.y = window.innerHeight;
          if (p.y > window.innerHeight) p.y = 0;

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
        });
        animId = requestAnimationFrame(renderAmbient);
      };
      renderAmbient();

      return () => {
        cancelAnimationFrame(animId);
        window.removeEventListener('resize', updateSize);
        window.removeEventListener('scroll', handleScroll);
      };
    }

    // Preload image cache once (decode off the main thread where supported)
    const imgCache = new Map<number | string, HTMLImageElement>();
    people.forEach(p => {
      const img = new Image();
      img.decoding = 'async';
      img.src = avatarUrl(p);
      imgCache.set(p.id, img);
    });

    const displayPeople = isMobile ? people.slice(0, 10) : people;
    const half = Math.ceil(displayPeople.length / 2);
    const nodes = displayPeople.map((person, i) => {
      const angle = (i / displayPeople.length) * Math.PI * 2;
      const midX = (zone.left + zone.right) / 2;
      const midY = (zone.top + zone.bottom) / 2;
      return {
        id: person.id,
        person,
        // Phones: two rows. Wider screens: a ring around the text.
        x: isMobile
          ? zone.left + (((i % half) + 0.5) / half) * (zone.right - zone.left)
          : midX + Math.cos(angle) * (zone.right - zone.left) * 0.42,
        y: isMobile
          ? zone.top + (i < half ? 0.27 : 0.73) * (zone.bottom - zone.top)
          : midY + Math.sin(angle) * (zone.bottom - zone.top) * 0.42,
        vx: 0,
        vy: 0,
        radius: isMobile ? 20 : 22,
      };
    });

    // Connections and dynamic pair attraction
    interface ActiveLink {
      source: typeof nodes[0];
      target: typeof nodes[0];
      drawProgress: number;
      life: number;
    }
    const activeLinks: ActiveLink[] = [];

    // Periodic organic connection pairing (every 10s) - ONLY BETWEEN ELIGIBLE PAIRS
    let pairInterval: ReturnType<typeof setInterval>;
    let toastTimer: ReturnType<typeof setTimeout> | undefined;
    let matches: Awaited<ReturnType<typeof loadMatches>> = null;
    loadMatches().then(m => {
      matches = m;
    });
    const triggerPair = () => {
      if (document.hidden || pausedRef.current || scrollYRef.current > window.innerHeight * 0.5) return;
      if (nodes.length < 2 || prefersReducedMotion) return;
      const idxA = Math.floor(Math.random() * nodes.length);
      const nA = nodes[idxA];

      // Only pairs that really have a saved date, with that date's score
      const eligible = nodes.filter(nB => nB.id !== nA.id && isEligiblePair(nA.person, nB.person) && matches?.[nA.id]?.[nB.id]);
      if (eligible.length === 0) return;

      const nB = eligible[Math.floor(Math.random() * eligible.length)];
      const score = matches![nA.id][nB.id].compatibilityScore;

      activeLinks.push({
        source: nA,
        target: nB,
        drawProgress: 0,
        life: 1.0
      });

      sounds.playConnect();

      setActiveToast({
        pA: nA.person.name,
        pB: nB.person.name,
        score
      });
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => setActiveToast(null), 3500);
    };

    pairInterval = setInterval(triggerPair, 10000);
    const initialPairTimeout = setTimeout(triggerPair, 2500);

    // Mouse Tracking (debounced React updates to eliminate render lag)
    const handlePointerMove = (e: PointerEvent) => {
      const mx = e.clientX;
      const my = e.clientY;
      let found: typeof nodes[0] | null = null;

      for (const n of nodes) {
        const d = Math.hypot(n.x - mx, n.y - scrollYRef.current - my);
        if (d < n.radius + 14) {
          found = n;
          break;
        }
      }

      const nextId = found ? found.id : null;
      if (hoveredIdRef.current !== nextId) {
        hoveredIdRef.current = nextId;
        setHoveredNode(found ? found.person : null);
        canvas.style.cursor = found ? 'pointer' : 'default';
      }

      if (found) {
        hoverPosRef.current = { x: mx, y: my };
        placeHoverCard();
      }
    };

    const handleCanvasClick = (e: MouseEvent) => {
      const mx = e.clientX;
      const my = e.clientY;
      for (const n of nodes) {
        const d = Math.hypot(n.x - mx, n.y - scrollYRef.current - my);
        if (d < n.radius + 18) {
          sounds.playClick();
          onSelectRef.current?.(n.person);
          break;
        }
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    canvas.addEventListener('click', handleCanvasClick);

    const PAD = 10;
    const stepNodes = (drift: boolean) => {
      nodes.forEach((n, i) => {
        if (drift) {
          const flowAngle = pseudoNoise(n.x, n.y, time) * Math.PI * 2;
          n.vx += Math.cos(flowAngle) * 0.02;
          n.vy += Math.sin(flowAngle) * 0.02;
        }

        // Photos keep their distance from each other
        for (let j = i + 1; j < nodes.length; j++) {
          const other = nodes[j];
          const dx = n.x - other.x;
          const dy = n.y - other.y;
          const dist = Math.hypot(dx, dy) || 1;
          const minDist = n.radius + other.radius + (isMobile ? 8 : 30);
          if (dist < minDist) {
            const f = ((minDist - dist) / minDist) * (drift ? 0.1 : 1.5);
            n.vx += (dx / dist) * f;
            n.vy += (dy / dist) * f;
            other.vx -= (dx / dist) * f;
            other.vy -= (dy / dist) * f;
          }
        }

        // A photo under the pointer holds still, so it can be clicked
        if (drift && n.id === hoveredIdRef.current) {
          n.vx = 0;
          n.vy = 0;
        }

        n.vx *= 0.93;
        n.vy *= 0.93;
        n.x += n.vx;
        n.y += n.vy;

        // Never over the hero text: leave by the nearest side that has room
        const m = n.radius + PAD;
        if (clear && n.x > clear.left - m && n.x < clear.right + m && n.y > clear.top - m && n.y < clear.bottom + m) {
          const exits = [
            { d: n.x - (clear.left - m), x: clear.left - m, y: n.y },
            { d: clear.right + m - n.x, x: clear.right + m, y: n.y },
            { d: n.y - (clear.top - m), x: n.x, y: clear.top - m },
            { d: clear.bottom + m - n.y, x: n.x, y: clear.bottom + m },
          ].filter(e => e.x >= zone.left + n.radius && e.x <= zone.right - n.radius && e.y >= zone.top + n.radius && e.y <= zone.bottom - n.radius)
            .sort((a, b) => a.d - b.d);
          if (exits[0]) {
            if (exits[0].x !== n.x) n.vx = 0;
            else n.vy = 0;
            n.x = exits[0].x;
            n.y = exits[0].y;
          }
        }

        const edge = n.radius + 4;
        if (n.x < zone.left + edge) { n.x = zone.left + edge; n.vx = Math.abs(n.vx) * 0.5; }
        if (n.x > zone.right - edge) { n.x = zone.right - edge; n.vx = -Math.abs(n.vx) * 0.5; }
        if (n.y < zone.top + edge) { n.y = zone.top + edge; n.vy = Math.abs(n.vy) * 0.5; }
        if (n.y > zone.bottom - edge) { n.y = zone.bottom - edge; n.vy = -Math.abs(n.vy) * 0.5; }
      });
    };

    // Settle before the first frame, and again when the hero's own size changes
    const settle = () => {
      measure();
      for (let i = 0; i < 160; i++) stepNodes(false);
    };
    settle();
    const heroObserver = new ResizeObserver(settle);
    document.querySelectorAll('[data-keep-clear], [data-field-zone]').forEach(el => heroObserver.observe(el));

    // Render loop. Once the hero has scrolled away only particles are left,
    // so it drops to ~20fps to leave the main thread free for scrolling.
    let lastFrame = 0;
    const render = (now: number = performance.now()) => {
      if (document.hidden) {
        animId = requestAnimationFrame(render);
        return;
      }
      const behindContent = scrollYRef.current > window.innerHeight * 0.9;
      if (behindContent && now - lastFrame < 48) {
        animId = requestAnimationFrame(render);
        return;
      }
      lastFrame = now;

      time += prefersReducedMotion ? 0 : 0.006;

      const curW = window.innerWidth;
      const curH = window.innerHeight;

      ctx.clearRect(0, 0, curW, curH);

      // 1. Ambient Particles
      ctx.fillStyle = 'rgba(244, 244, 246, 0.12)';
      particles.forEach(p => {
        p.x += p.speedX;
        p.y += p.speedY;
        if (p.x < 0) p.x = curW;
        if (p.x > curW) p.x = 0;
        if (p.y < 0) p.y = curH;
        if (p.y > curH) p.y = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      });

      // Subtle dark gradient overlay increasing as user scrolls down into content
      const scrollOverlayAlpha = Math.min(0.72, scrollProgressRef.current * 0.85);
      if (scrollOverlayAlpha > 0.02) {
        ctx.fillStyle = `rgba(7, 7, 10, ${scrollOverlayAlpha})`;
        ctx.fillRect(0, 0, curW, curH);
      }

      if (!prefersReducedMotion && !behindContent) stepNodes(true);

      // 3. Draw Active Links
      for (let i = activeLinks.length - 1; i >= 0; i--) {
        const link = activeLinks[i];
        if (link.drawProgress < 1) {
          link.drawProgress += 0.03;
        } else {
          link.life -= 0.003;
        }

        if (link.life <= 0) {
          activeLinks.splice(i, 1);
          continue;
        }

        const x1 = link.source.x;
        const y1 = link.source.y - scrollYRef.current;
        const x2 = link.target.x;
        const y2 = link.target.y - scrollYRef.current;
        const midX = (x1 + x2) / 2;
        const midY = (y1 + y2) / 2 - 20;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(midX, midY, x2, y2);

        const alpha = Math.min(1, link.life) * link.drawProgress;
        ctx.strokeStyle = `rgba(139, 92, 246, ${alpha * 0.75})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.restore();
      }

      // 4. Render Nodes with Depth Parallax
      const currentHoverId = hoveredIdRef.current;
      const isAnyHovered = currentHoverId !== null;

      nodes.forEach(n => {
        const isHovered = currentHoverId === n.id;
        const scale = isHovered ? 1.15 : 1.0;
        const r = n.radius * scale;
        const nodeAlpha = isAnyHovered ? (isHovered ? 1.0 : 0.25) : 1.0;

        // The field is part of the hero: it scrolls away with it instead of sliding under the text below
        const drawX = n.x;
        const drawY = n.y - scrollYRef.current;
        if (drawY < -40 || drawY > curH + 40) return;

        ctx.save();
        ctx.globalAlpha = nodeAlpha;

        // Background circle
        ctx.beginPath();
        ctx.arc(drawX, drawY, r, 0, Math.PI * 2);
        ctx.fillStyle = '#0E0E13';
        ctx.fill();

        // Border
        ctx.strokeStyle = isHovered ? '#8B5CF6' : 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = isHovered ? 2 : 1;
        ctx.stroke();

        // Avatar Clip
        ctx.save();
        ctx.beginPath();
        ctx.arc(drawX, drawY, r - 1, 0, Math.PI * 2);
        ctx.clip();

        const img = imgCache.get(n.id);
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, drawX - r, drawY - r, r * 2, r * 2);
        } else {
          ctx.fillStyle = '#14141B';
          ctx.fillRect(drawX - r, drawY - r, r * 2, r * 2);
          ctx.fillStyle = '#F4F4F6';
          ctx.font = '600 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(n.person.name.charAt(0), drawX, drawY);
        }
        ctx.restore();

        // Agent Dot
        const dotAngle = -Math.PI / 4;
        const dotDist = r + 2;
        const dotX = drawX + Math.cos(dotAngle) * dotDist;
        const dotY = drawY + Math.sin(dotAngle) * dotDist;

        ctx.beginPath();
        ctx.arc(dotX, dotY, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = '#8B5CF6';
        ctx.fill();

        ctx.restore();
      });

      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
      heroObserver.disconnect();
      clearInterval(pairInterval);
      clearTimeout(initialPairTimeout);
      clearTimeout(toastTimer);
      window.removeEventListener('resize', updateSize);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('click', handleCanvasClick);
    };
  }, [people, ambientOnly, layout]);

  return (
    <div className={`fixed inset-0 z-0 overflow-hidden ${ambientOnly ? 'pointer-events-none opacity-25' : 'pointer-events-auto'}`}>
      <canvas ref={canvasRef} className="block w-full h-full" aria-hidden="true" />

      {/* Hover preview: in <body>, so it sits above the hero text instead of behind it */}
      {!ambientOnly && hoveredNode && createPortal(
        <div ref={hoverCardRef} className="fixed z-40 pointer-events-none left-0 top-0">
          <div className="card-panel p-4 min-w-[260px] max-w-[300px] border border-white/15 shadow-2xl !bg-[var(--surface)]">
            <div className="flex items-center gap-3 pb-3 border-b border-white/[0.08]">
              <div className="relative w-10 h-10 rounded-full overflow-hidden shrink-0 border border-white/20">
                <img src={avatarUrl(hoveredNode)} alt={hoveredNode.name} className="w-full h-full object-cover" />
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-sm text-[var(--text)] truncate">{hoveredNode.name}</div>
                <div className="meta-label text-[11px] text-[var(--text-secondary)] truncate">{hoveredNode.headline}</div>
              </div>
            </div>

            <div className="pt-2.5 space-y-1.5">
              <div className="meta-label text-[11px] text-[var(--violet-text)] font-bold">Interests</div>
              <div className="flex flex-wrap gap-1">
                {(hoveredNode.interests || []).slice(0, 3).map((item, i) => (
                  <span key={i} className="text-[11px] px-2 py-0.5 rounded-full bg-white/5 border border-white/15 text-[var(--text)]">
                    {item}
                  </span>
                ))}
              </div>
              {/* A preview only: the links are clickable in the profile */}
              <div className="pt-1 [&_*]:!pointer-events-none">
                <SocialBadges
                  linkedinUrl={hoveredNode.linkedin_url}
                  instagramUrl={hoveredNode.instagram_url}
                  size="sm"
                />
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-white/[0.08] flex items-center justify-between text-[11px] font-mono">
              <span className="text-[var(--text-secondary)]">Click to open the profile</span>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* Connection Notification Toast */}
      {!ambientOnly && activeToast && (
        <div aria-hidden="true" className="fixed bottom-4 right-4 left-4 sm:left-auto z-30 animate-fade-in pointer-events-none flex justify-center sm:justify-end">
          <div className="card-panel px-4 py-3 border border-[var(--violet)]/50 flex items-center gap-3 shadow-2xl bg-[var(--surface)]">
            <span className="w-2 h-2 rounded-full bg-[var(--violet)] animate-ping" />
            <div>
              <div className="text-xs text-[var(--violet-text)] font-semibold">From a saved date</div>
              <div className="text-xs text-[var(--text)] mt-0.5 font-medium">
                {activeToast.pA} <span className="text-[var(--text-secondary)]">×</span> {activeToast.pB}
              </div>
            </div>
            <div className="meta-label text-base font-bold text-[var(--magenta)] ml-2">
              {activeToast.score}%
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
