"use client";

import { fmt } from "@/lib/exam/fmt";
import { useEffect, useRef, useState } from "react";
import { useStrings } from "@/lib/exam/strings";

/** Self-contained countdown: only this component re-renders each second. */
export function Timer({ deadline, onExpire }: { deadline: number; onExpire: () => void }) {
  const t = useStrings();
  const [left, setLeft] = useState(() => Math.max(0, deadline - Date.now()));
  const [hidden, setHidden] = useState(false);
  const fired = useRef(false);
  const expire = useRef(onExpire);
  useEffect(() => {
    expire.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    const tick = () => {
      const l = Math.max(0, deadline - Date.now());
      setLeft(l);
      if (l === 0 && !fired.current) {
        fired.current = true;
        expire.current();
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [deadline]);

  const s = Math.ceil(left / 1000);
  const tone = s <= 60 ? "text-danger bg-danger-soft" : s <= 300 ? "text-warning bg-warning/10" : "text-ink bg-paper-2";
  const label = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <button
      type="button"
      onClick={() => setHidden((h) => !h)}
      title={hidden ? t.exam.showTimer : t.exam.hideTimer}
      className={`press inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-[14px] font-medium tabular transition-colors duration-300 ${tone}`}
      aria-live={s <= 300 && s % 60 === 0 ? "polite" : "off"}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2 2M10 2h4" />
      </svg>
      {hidden ? t.exam.timerHidden : fmt(t.exam.minutesLeft, { l: label })}
    </button>
  );
}
