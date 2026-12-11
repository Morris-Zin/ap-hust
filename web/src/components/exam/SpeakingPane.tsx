"use client";

import { useEffect, useRef, useState } from "react";
import type { ExamPart, SpeakingResponse } from "@/lib/exam/types";
import { useStrings } from "@/lib/exam/strings";
import { Markdown } from "./Markdown";

type Rec = { start: () => void; stop: () => void };
type Phase = "ready" | "asking" | "prep" | "recording" | "done";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function say(text: string, onEnd: () => void) {
  if (!("speechSynthesis" in window)) return onEnd();
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-GB";
  u.rate = 0.96;
  u.onend = onEnd;
  u.onerror = onEnd;
  speechSynthesis.speak(u);
}

/** One question at a time: examiner voice → (prep) → record with live transcript. */
export function SpeakingPane({
  part,
  answers,
  onAnswer,
  onPartDone,
}: {
  part: ExamPart;
  answers: Record<string, unknown>;
  onAnswer: (id: string, v: SpeakingResponse) => void;
  onPartDone: () => void;
}) {
  const t = useStrings();
  const isLongTurn = !!part.passage;
  const [idx, setIdx] = useState(() => Math.max(0, part.questions.findIndex((q) => !answers[q.id])));
  const [phase, setPhase] = useState<Phase>("ready");
  const [secs, setSecs] = useState(0);
  const [live, setLive] = useState("");
  const [notes, setNotes] = useState("");
  const [clips, setClips] = useState<Record<string, string>>({});
  const [micError, setMicError] = useState(false);
  const rec = useRef<{ media?: MediaRecorder; sr?: Rec; started: number; text: string } | null>(null);
  const q = part.questions[Math.min(idx, part.questions.length - 1)];
  const limit = isLongTurn ? 120 : 45;

  useEffect(() => {
    setIdx(Math.max(0, part.questions.findIndex((q) => !answers[q.id])));
    setPhase("ready");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [part.id]);

  useEffect(() => {
    if (phase !== "prep" && phase !== "recording") return;
    const start = Date.now();
    const id = setInterval(() => {
      const s = (Date.now() - start) / 1000;
      setSecs(s);
      if (phase === "prep" && s >= 60) startRecording();
      if (phase === "recording" && s >= limit) stopRecording();
    }, 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useEffect(() => () => {
    rec.current?.media?.state === "recording" && rec.current.media.stop();
    rec.current?.sr?.stop();
    if (typeof window !== "undefined") speechSynthesis?.cancel();
  }, []);

  const ask = () => {
    setPhase("asking");
    setLive("");
    say(isLongTurn ? `${q.prompt} You have one minute to prepare.` : q.prompt, () => {
      if (isLongTurn) {
        setSecs(0);
        setPhase("prep");
      } else startRecording();
    });
  };

  async function startRecording() {
    setSecs(0);
    setLive("");
    const r: NonNullable<typeof rec.current> = { started: Date.now(), text: "" };
    rec.current = r;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const media = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      media.ondataavailable = (e) => chunks.push(e.data);
      const qid = q.id;
      media.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const url = URL.createObjectURL(new Blob(chunks, { type: media.mimeType }));
        setClips((c) => ({ ...c, [qid]: url }));
      };
      media.start();
      r.media = media;
      setMicError(false);
    } catch {
      setMicError(true);
    }
    const SR = (window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec }).SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRec }).webkitSpeechRecognition;
    if (SR) {
      const sr = new SR();
      sr.lang = "en-GB";
      sr.continuous = true;
      sr.interimResults = true;
      sr.onresult = (e) => {
        let finalText = "";
        let interim = "";
        for (let i = 0; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) finalText += res[0].transcript + " ";
          else interim += res[0].transcript;
        }
        r.text = finalText.trim();
        setLive((finalText + interim).trim());
      };
      try {
        sr.start();
        r.sr = sr;
      } catch {}
    }
    setPhase("recording");
  }

  function stopRecording() {
    const r = rec.current;
    if (!r) return;
    if (r.media?.state === "recording") r.media.stop();
    r.sr?.stop();
    const seconds = Math.round((Date.now() - r.started) / 1000);
    // Give the recogniser a moment to flush its final result.
    setTimeout(() => onAnswer(q.id, { transcript: r.text || live, seconds }), 300);
    setPhase("done");
  }

  const next = () => {
    if (idx < part.questions.length - 1) {
      setIdx(idx + 1);
      setPhase("ready");
      setLive("");
    } else onPartDone();
  };

  const answered = answers[q.id] as SpeakingResponse | undefined;

  return (
    <div className="mx-auto grid w-full max-w-2xl gap-6 px-5 py-10">
      <div>
        <p className="text-[13px] font-medium text-muted">{part.title} · {part.instructions}</p>
        {!isLongTurn && (
          <div className="mt-3 flex gap-1">
            {part.questions.map((qq, i) => (
              <span key={qq.id} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i < idx || answers[qq.id] ? "bg-ink" : i === idx ? "bg-muted" : "bg-paper-2"}`} />
            ))}
          </div>
        )}
      </div>

      <div key={q.id} className="animate-enter rounded-2xl bg-card p-7 shadow-[var(--shadow-hair)]">
        {isLongTurn ? (
          <Markdown src={part.passage!} className="text-[15px] leading-relaxed text-ink-2" />
        ) : (
          <p className="text-[22px] font-medium leading-snug tracking-tight text-ink">{q.prompt}</p>
        )}
      </div>

      {phase === "prep" && (
        <div className="animate-enter">
          <div className="mb-2 flex items-baseline justify-between text-[13px]">
            <span className="font-medium text-ink">{t.speaking.prepare}</span>
            <span className="tabular text-ink-2">{fmt(Math.max(0, 60 - secs))}</span>
          </div>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t.speaking.notes} className="h-32 w-full resize-none rounded-xl border border-line-strong bg-card p-3 text-[14px] outline-none focus:border-accent" />
          <button type="button" onClick={startRecording} className="press mt-3 h-10 rounded-full bg-ink px-5 text-[14px] font-medium text-paper">{t.speaking.startNow}</button>
        </div>
      )}

      {phase === "recording" && (
        <div className="animate-enter rounded-2xl bg-card p-5 shadow-[var(--shadow-hair)]">
          <div className="flex items-center gap-3">
            <span className="relative flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-danger opacity-60" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-danger" />
            </span>
            <span className="text-[14px] font-medium text-ink">{t.speaking.recording}</span>
            <span className="ml-auto tabular text-[14px] text-ink-2">{fmt(secs)} / {fmt(limit)}</span>
          </div>
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-paper-2">
            <div className="h-full origin-left bg-danger transition-transform duration-300 ease-linear" style={{ transform: `scaleX(${Math.min(1, secs / limit)})` }} />
          </div>
          <p className="mt-4 min-h-12 text-[15px] leading-relaxed text-ink-2">{live || <span className="text-muted">{t.speaking.transcriptHint}</span>}</p>
          {micError && <p className="mt-2 text-[13px] text-danger">{t.speaking.micError}</p>}
          <button type="button" onClick={stopRecording} className="press mt-4 h-10 rounded-full bg-ink px-5 text-[14px] font-medium text-paper">{t.speaking.stop}</button>
        </div>
      )}

      {(phase === "ready" || phase === "asking") && (
        <div className="flex items-center gap-3">
          <button type="button" onClick={ask} disabled={phase === "asking"} className="press h-11 rounded-full bg-ink px-6 text-[15px] font-medium text-paper disabled:opacity-60">
            {phase === "asking" ? t.speaking.examinerSpeaking : answered ? t.speaking.retry : t.speaking.begin}
          </button>
          {answered && <button type="button" onClick={next} className="press h-11 rounded-full px-5 text-[15px] font-medium text-ink shadow-[inset_0_0_0_1px_var(--color-line-strong)]">{t.exam.next}</button>}
        </div>
      )}

      {phase === "done" && (
        <div className="animate-enter grid gap-3">
          {clips[q.id] && <audio src={clips[q.id]} controls className="w-full" />}
          {live && <p className="rounded-xl bg-paper-2 p-4 text-[14px] leading-relaxed text-ink-2">{live}</p>}
          <div className="flex gap-3">
            <button type="button" onClick={next} className="press h-11 rounded-full bg-ink px-6 text-[15px] font-medium text-paper">
              {idx < part.questions.length - 1 ? t.speaking.nextQuestion : t.speaking.finishPart}
            </button>
            <button type="button" onClick={ask} className="press h-11 rounded-full px-5 text-[15px] font-medium text-ink shadow-[inset_0_0_0_1px_var(--color-line-strong)]">{t.speaking.retry}</button>
          </div>
        </div>
      )}
    </div>
  );
}

interface SpeechRec {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: (e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void;
  start: () => void;
  stop: () => void;
}
