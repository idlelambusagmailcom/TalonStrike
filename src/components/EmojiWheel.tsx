import React from 'react';

export type EmoteKind = 'wave' | 'heart' | 'flame' | 'dance' | 'gg' | 'roar';

export interface EmoteOption {
  id: EmoteKind;
  emoji: string;
  label: string;
  color: string;
}

export const EMOTE_WHEEL_OPTIONS: EmoteOption[] = [
  { id: 'wave', emoji: '👋', label: 'Wave', color: '#38BDF8' },
  { id: 'heart', emoji: '❤️', label: 'Love', color: '#F472B6' },
  { id: 'flame', emoji: '🔥', label: 'Flame', color: '#F97316' },
  { id: 'dance', emoji: '💃', label: 'Dance', color: '#A78BFA' },
  { id: 'gg', emoji: 'GG!', label: 'GG!', color: '#34D399' },
  { id: 'roar', emoji: '⚡', label: 'Roar', color: '#FDE047' },
];

export function getEmoteFromCursorOffset(dx: number, dy: number): EmoteKind | null {
  const dist = Math.hypot(dx, dy);
  if (dist < 28) return null;
  // Angle starting at top (-PI/2), clockwise across 6 equal 60deg wedges
  let angle = Math.atan2(dy, dx) + Math.PI / 2 + Math.PI / 6;
  while (angle < 0) angle += Math.PI * 2;
  while (angle >= Math.PI * 2) angle -= Math.PI * 2;
  const idx = Math.floor((angle / (Math.PI * 2)) * EMOTE_WHEEL_OPTIONS.length) % EMOTE_WHEEL_OPTIONS.length;
  return EMOTE_WHEEL_OPTIONS[idx]?.id ?? null;
}

interface EmojiWheelProps {
  open: boolean;
  hoveredEmote: EmoteKind | null;
  onSelectEmote: (kind: EmoteKind) => void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleRad: number) {
  return {
    x: cx + Math.cos(angleRad) * r,
    y: cy + Math.sin(angleRad) * r,
  };
}

function describeWedge(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number
): string {
  const p1 = polarToCartesian(cx, cy, outerR, startAngle);
  const p2 = polarToCartesian(cx, cy, outerR, endAngle);
  const p3 = polarToCartesian(cx, cy, innerR, endAngle);
  const p4 = polarToCartesian(cx, cy, innerR, startAngle);
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 0 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export const EmojiWheel: React.FC<EmojiWheelProps> = ({
  open,
  hoveredEmote,
  onSelectEmote,
}) => {
  if (!open) return null;

  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const innerR = 42;
  const outerR = 128;
  const step = (Math.PI * 2) / EMOTE_WHEEL_OPTIONS.length;
  const activeOption = EMOTE_WHEEL_OPTIONS.find((opt) => opt.id === hoveredEmote) || null;

  return (
    <div className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center">
      <div className="relative w-[280px] h-[280px] pointer-events-auto select-none drop-shadow-[0_14px_32px_rgba(2,6,23,0.75)]">
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full overflow-visible">
          {EMOTE_WHEEL_OPTIONS.map((opt, idx) => {
            const centerAngle = -Math.PI / 2 + idx * step;
            const startAngle = centerAngle - step / 2 + 0.03;
            const endAngle = centerAngle + step / 2 - 0.03;
            const isHovered = hoveredEmote === opt.id;
            const rOuter = isHovered ? outerR + 7 : outerR;
            const d = describeWedge(cx, cy, innerR, rOuter, startAngle, endAngle);
            const iconPos = polarToCartesian(cx, cy, (innerR + rOuter) / 2, centerAngle);

            return (
              <g
                key={opt.id}
                onClick={() => onSelectEmote(opt.id)}
                className="cursor-pointer transition-transform duration-100"
              >
                <path
                  d={d}
                  fill={isHovered ? 'rgba(30, 41, 59, 0.96)' : 'rgba(15, 23, 42, 0.88)'}
                  stroke={isHovered ? opt.color : 'rgba(100, 116, 139, 0.55)'}
                  strokeWidth={isHovered ? 2.5 : 1.2}
                />
                <text
                  x={iconPos.x}
                  y={iconPos.y - 6}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={opt.id === 'gg' ? '15' : '22'}
                  fontWeight="700"
                  fill={opt.id === 'gg' ? opt.color : '#FFFFFF'}
                  style={{ pointerEvents: 'none' }}
                >
                  {opt.emoji}
                </text>
                <text
                  x={iconPos.x}
                  y={iconPos.y + 15}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="10.5"
                  fontWeight="600"
                  fill={isHovered ? '#F8FAFC' : '#94A3B8'}
                  style={{ pointerEvents: 'none' }}
                >
                  {opt.label}
                </text>
              </g>
            );
          })}

          {/* Center Cancel / Active Preview Hub */}
          <circle
            cx={cx}
            cy={cy}
            r={innerR - 4}
            fill="rgba(15, 23, 42, 0.94)"
            stroke={activeOption ? activeOption.color : 'rgba(148, 163, 184, 0.5)'}
            strokeWidth="2"
          />
          <text
            x={cx}
            y={cy - 4}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="11"
            fontWeight="700"
            fill={activeOption ? activeOption.color : '#CBD5E1'}
          >
            {activeOption ? activeOption.label : 'Cancel'}
          </text>
          <text
            x={cx}
            y={cy + 11}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="8.5"
            fontWeight="500"
            fill="#64748B"
          >
            Release E
          </text>
        </svg>
      </div>
    </div>
  );
};
