import { useRef, useState, type PointerEvent } from 'react';

interface VirtualJoystickProps {
  onMove: (x: number, y: number) => void;
}

const MAX_RADIUS = 44;

export function VirtualJoystick({ onMove }: VirtualJoystickProps) {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [state, setState] = useState<{
    active: boolean;
    originX: number;
    originY: number;
    knobX: number;
    knobY: number;
  }>({
    active: false,
    originX: 0,
    originY: 0,
    knobX: 0,
    knobY: 0,
  });

  const rafRef = useRef<number | null>(null);
  const pendingKnobRef = useRef<{ kx: number; ky: number } | null>(null);

  const flushKnob = () => {
    rafRef.current = null;
    const pending = pendingKnobRef.current;
    if (!pending) return;
    pendingKnobRef.current = null;
    setState((prev) => ({ ...prev, knobX: pending.kx, knobY: pending.ky }));
  };

  const updateVector = (clientX: number, clientY: number) => {
    const dx = clientX - originRef.current.x;
    const dy = clientY - originRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, MAX_RADIUS);
    const ang = Math.atan2(dy, dx);
    const kx = Math.cos(ang) * clamped;
    const ky = Math.sin(ang) * clamped;
    onMove(kx / MAX_RADIUS, ky / MAX_RADIUS);
    pendingKnobRef.current = { kx, ky };
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(flushKnob);
    }
  };

  const handleDown = (e: PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== null) return;
    const zone = zoneRef.current;
    if (!zone) return;
    e.stopPropagation();
    zone.setPointerCapture(e.pointerId);
    pointerIdRef.current = e.pointerId;
    const rect = zone.getBoundingClientRect();
    originRef.current = { x: e.clientX, y: e.clientY };
    setState({
      active: true,
      originX: e.clientX - rect.left,
      originY: e.clientY - rect.top,
      knobX: 0,
      knobY: 0,
    });
    onMove(0, 0);
  };

  const handleMove = (e: PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateVector(e.clientX, e.clientY);
  };

  const handleUp = (e: PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    pendingKnobRef.current = null;
    setState({ active: false, originX: 0, originY: 0, knobX: 0, knobY: 0 });
    onMove(0, 0);
  };

  const ringSize = 104;

  return (
    <div
      ref={zoneRef}
      data-testid="virtual-joystick"
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onLostPointerCapture={handleUp}
      onContextMenu={(e) => e.preventDefault()}
      aria-label="Floating movement joystick"
      className="pointer-events-auto relative touch-none select-none"
      style={{
        width: 'clamp(170px, 34vw, 320px)',
        height: 'clamp(135px, 44vh, 250px)',
      }}
    >
      {/* Resting faint anchor ring in bottom-left when idle */}
      {!state.active && (
        <div
          className="pointer-events-none absolute left-3 bottom-3 flex items-center justify-center rounded-full"
          style={{
            width: 'clamp(88px, 12vw, 106px)',
            height: 'clamp(88px, 12vw, 106px)',
            background: 'rgba(20, 24, 22, 0.3)',
            border: '2px solid rgba(218, 194, 152, 0.4)',
            boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.4)',
          }}
        >
          <span className="absolute top-1.5 w-1.5 h-1.5 rotate-45 bg-[#f4efe2]/40" />
          <span className="absolute bottom-1.5 w-1.5 h-1.5 rotate-45 bg-[#f4efe2]/40" />
          <span className="absolute left-1.5 w-1.5 h-1.5 rotate-45 bg-[#f4efe2]/40" />
          <span className="absolute right-1.5 w-1.5 h-1.5 rotate-45 bg-[#f4efe2]/40" />
          <div
            className="rounded-full"
            style={{
              width: '42%',
              height: '42%',
              background: 'radial-gradient(circle at 35% 30%, rgba(244,239,226,0.68), rgba(166,144,108,0.55) 75%)',
              border: '2px solid rgba(24, 18, 14, 0.7)',
            }}
          />
        </div>
      )}

      {/* Dynamic floating joystick anchored directly under player thumb */}
      {state.active && (
        <div
          className="pointer-events-none absolute flex items-center justify-center rounded-full"
          style={{
            width: ringSize,
            height: ringSize,
            left: state.originX - ringSize / 2,
            top: state.originY - ringSize / 2,
            background: 'rgba(20, 24, 22, 0.5)',
            border: '2px solid rgba(245, 193, 93, 0.88)',
            boxShadow: 'inset 0 2px 10px rgba(0,0,0,0.45)',
          }}
        >
          <span className="absolute top-1.5 w-1.5 h-1.5 rotate-45 bg-[#f5c15d]/80" />
          <span className="absolute bottom-1.5 w-1.5 h-1.5 rotate-45 bg-[#f5c15d]/80" />
          <span className="absolute left-1.5 w-1.5 h-1.5 rotate-45 bg-[#f5c15d]/80" />
          <span className="absolute right-1.5 w-1.5 h-1.5 rotate-45 bg-[#f5c15d]/80" />
          <div
            className="rounded-full"
            style={{
              width: 44,
              height: 44,
              transform: `translate3d(${state.knobX}px, ${state.knobY}px, 0)`,
              willChange: 'transform',
              background: 'radial-gradient(circle at 35% 30%, #fde68a, #d99126 70%, #7f4c12)',
              border: '2px solid rgba(24, 18, 14, 0.82)',
              boxShadow: '0 3px 8px rgba(0,0,0,0.55)',
            }}
          />
        </div>
      )}
    </div>
  );
}
