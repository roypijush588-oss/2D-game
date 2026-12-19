import { useRef, useState, type PointerEvent } from 'react';

interface VirtualJoystickProps {
  onMove: (x: number, y: number) => void;
}

const RADIUS = 44;

export function VirtualJoystick({ onMove }: VirtualJoystickProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const centerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const updateFromClient = (clientX: number, clientY: number) => {
    const dx = clientX - centerRef.current.x;
    const dy = clientY - centerRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, RADIUS);
    const ang = Math.atan2(dy, dx);
    const kx = Math.cos(ang) * clamped;
    const ky = Math.sin(ang) * clamped;
    setKnob({ x: kx, y: ky, active: true });
    onMove(kx / RADIUS, ky / RADIUS);
  };

  const handleDown = (e: PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== null) return;
    const el = padRef.current;
    if (!el) return;
    e.stopPropagation();
    el.setPointerCapture(e.pointerId);
    pointerIdRef.current = e.pointerId;
    const rect = el.getBoundingClientRect();
    centerRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateFromClient(e.clientX, e.clientY);
  };

  const handleMove = (e: PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromClient(e.clientX, e.clientY);
  };

  const handleUp = (e: PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onMove(0, 0);
  };

  return (
    <div
      ref={padRef}
      data-testid="virtual-joystick"
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onLostPointerCapture={handleUp}
      aria-label="Movement joystick"
      className="pointer-events-auto relative flex items-center justify-center rounded-full touch-none"
      style={{
        width: 'clamp(94px, 14vw, 118px)',
        height: 'clamp(94px, 14vw, 118px)',
        background: knob.active ? 'rgba(20, 24, 22, 0.5)' : 'rgba(20, 24, 22, 0.34)',
        border: `2px solid ${knob.active ? 'rgba(245, 193, 93, 0.85)' : 'rgba(218, 194, 152, 0.45)'}`,
        boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.45)',
      }}
    >
      {/* Subtle compass ticks */}
      <span className="absolute top-1.5 w-1.5 h-1.5 rotate-45 bg-[#f4efe2]/45" />
      <span className="absolute bottom-1.5 w-1.5 h-1.5 rotate-45 bg-[#f4efe2]/45" />
      <span className="absolute left-1.5 w-1.5 h-1.5 rotate-45 bg-[#f4efe2]/45" />
      <span className="absolute right-1.5 w-1.5 h-1.5 rotate-45 bg-[#f4efe2]/45" />

      {/* Draggable thumb cap */}
      <div
        className="rounded-full pointer-events-none"
        style={{
          width: '44%',
          height: '44%',
          transform: `translate(${knob.x}px, ${knob.y}px)`,
          transition: knob.active ? 'none' : 'transform 120ms cubic-bezier(0.16, 1, 0.3, 1)',
          background: knob.active
            ? 'radial-gradient(circle at 35% 30%, #fde68a, #d99126 70%, #7f4c12)'
            : 'radial-gradient(circle at 35% 30%, rgba(244,239,226,0.75), rgba(166,144,108,0.62) 75%)',
          border: '2px solid rgba(24, 18, 14, 0.78)',
          boxShadow: '0 3px 8px rgba(0,0,0,0.5)',
        }}
      />
    </div>
  );
}
