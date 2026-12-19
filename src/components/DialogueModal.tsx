import { useEffect, useState } from 'react';
import { ChevronRight, Sparkles } from 'lucide-react';
import type { StoryCutscene } from '../game/types';

interface DialogueModalProps {
  cutscene: StoryCutscene | null;
  onDismiss: () => void;
}

export function DialogueModal({ cutscene, onDismiss }: DialogueModalProps) {
  const [lineIdx, setLineIdx] = useState(0);

  useEffect(() => {
    setLineIdx(0);
  }, [cutscene?.id]);

  if (!cutscene) return null;
  const line = cutscene.lines[lineIdx] ?? cutscene.lines[0];
  const isLast = lineIdx >= cutscene.lines.length - 1;

  const handleNext = () => {
    if (isLast) onDismiss();
    else setLineIdx((i) => i + 1);
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-end justify-center p-3 sm:p-5 bg-black/45">
      <div
        role="dialog"
        aria-label={cutscene.title}
        className="pixel-panel w-full max-w-[600px] rounded-lg overflow-hidden border-2 border-[#f5c15d] bg-[#191410]/96 text-[#f4efe2] shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-[#241b13] border-b border-[#6e5639]">
          <div className="flex items-center gap-1.5 font-pixel text-[10px] sm:text-xs text-[#f5c15d] truncate">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{cutscene.title}</span>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="text-[11px] font-semibold text-[#cbbda0] hover:text-white whitespace-nowrap"
          >
            Skip
          </button>
        </div>

        <div className="p-3 sm:p-4 space-y-2">
          <div className="flex items-baseline gap-2">
            <span className="font-pixel text-xs font-bold" style={{ color: line.color }}>
              {line.speaker}
            </span>
            <span className="text-[10px] text-[#b9ab90]">{line.role}</span>
          </div>
          <p className="text-xs sm:text-sm leading-relaxed text-[#f7f2e7] min-h-[38px]">
            {line.text}
          </p>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[10px] text-[#a7987c] font-pixel tabular-nums">
              {lineIdx + 1} / {cutscene.lines.length}
              {isLast && cutscene.rewardGold ? ` · Reward: +${cutscene.rewardGold}G` : ''}
            </span>
            <button
              type="button"
              onClick={handleNext}
              className="pixel-btn px-3.5 py-1.5 rounded bg-[#d99126] text-[#181216] font-pixel text-[10px] font-bold border border-[#fff3c4] flex items-center gap-1"
            >
              <span>{isLast ? 'CONTINUE' : 'NEXT'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
