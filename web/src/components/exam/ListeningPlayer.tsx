"use client";

import { fmt } from "@/lib/exam/fmt";
import { useEffect, useRef, useState } from "react";
import { useStrings } from "@/lib/exam/strings";

interface Props {
  partId: string;
  audioUrl: string | null | undefined;
  transcript: string | null | undefined;
}

/** Plays real audio when the core provides it; otherwise voices the transcript
 *  with the browser's speech engine (zero bytes downloaded). */
export function ListeningPlayer({ partId, audioUrl, transcript }: Props) {
  const t = useStrings();
  const [state, setState] = useState<"idle" | "playing" | "paused" | "done">("idle");
  const [line, setLine] = useState(0);
  const [plays, setPlays] = useState(0);
  const audio = useRef<HTMLAudioElement>(null);
  const lines = (transcript ?? "")
    .split("\n")
    .map((l) => l.match(/^([A-Z][A-Z ]+):\s*(.*)$/))
    .filter(Boolean)
    .map((m) => ({ speaker: m![1], text: m![2] }));
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    setState("idle");
    setLine(0);
    setPlays(0);
    return () => {
      if (typeof window !== "undefined") speechSynthesis?.cancel();
    };
  }, [partId]);

  const speakFrom = (start: number) => {
    const synth = speechSynthesis;
    synth.cancel();
    const voices = synth.getVoices().filter((v) => v.lang.startsWith("en"));
    const speakers = [...new Set(lines.map((l) => l.speaker))];
    const voiceFor = (s: string) => voices.length ? voices[(speakers.indexOf(s) * 3) % voices.length] : undefined;
    lines.slice(start).forEach((l, i) => {
      const u = new SpeechSynthesisUtterance(l.text);
      u.voice = voiceFor(l.speaker) ?? null;
      u.lang = "en-GB";
      u.rate = 0.98;
      u.pitch = speakers.indexOf(l.speaker) % 2 ? 0.92 : 1.05;
      u.onstart = () => setLine(start + i);
      if (start + i === lines.length - 1) u.onend = () => setState("done");
      synth.speak(u);
    });
  };

  const toggle = () => {
    if (audioUrl && audio.current) {
      if (audio.current.paused) {
        if (state !== "paused") setPlays((p) => p + 1);
        audio.current.play();
        setState("playing");
      } else {
        audio.current.pause();
        setState("paused");
      }
      return;
    }
    if (!supported) return;
    if (state === "playing") {
      speechSynthesis.pause();
      setState("paused");
    } else if (state === "paused") {
      speechSynthesis.resume();
      setState("playing");
    } else {
      setPlays((p) => p + 1);
      setLine(0);
      speakFrom(0);
      setState("playing");
    }
  };

  const progress = audioUrl ? null : lines.length ? (state === "done" ? 1 : line / lines.length) : 0;
  const playing = state === "playing";

  return (
    <div className="flex items-center gap-4 rounded-2xl bg-card p-3 pr-5 shadow-[var(--shadow-hair)]">
      <button
        type="button"
        onClick={toggle}
        disabled={!audioUrl && !supported}
        aria-label={playing ? t.exam.pause : t.exam.play}
        className="press grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink text-paper disabled:opacity-40"
      >
        {playing ? (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden><rect x="3" y="2" width="3.5" height="12" rx="1" /><rect x="9.5" y="2" width="3.5" height="12" rx="1" /></svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden><path d="M4 2.5v11a1 1 0 0 0 1.5.86l9-5.5a1 1 0 0 0 0-1.72l-9-5.5A1 1 0 0 0 4 2.5Z" /></svg>
        )}
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3 text-[13px]">
          <span className="font-medium text-ink">
            {state === "idle" ? t.exam.pressPlay : state === "done" ? t.exam.audioFinished : playing ? t.exam.playing : t.exam.paused}
          </span>
          <span className="text-muted tabular">{plays > 0 && fmt(t.exam.plays, { n: plays })}</span>
        </div>
        {audioUrl ? (
          <audio ref={audio} src={audioUrl} preload="none" onEnded={() => setState("done")} className="mt-2 w-full" controls={false} />
        ) : (
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-paper-2">
            <div className="h-full origin-left rounded-full bg-accent transition-transform duration-500 ease-out" style={{ transform: `scaleX(${progress})` }} />
          </div>
        )}
        {!audioUrl && !supported && <p className="mt-1 text-[12px] text-danger">{t.exam.noSpeech}</p>}
      </div>
    </div>
  );
}
