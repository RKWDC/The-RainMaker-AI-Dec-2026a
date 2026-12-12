import React, { useState, useEffect, useRef } from 'react';
import { 
  Phone, Mic, Volume2, Play, Pause, Square, Download, 
  Sparkles, Clock, CheckCircle2, AlertCircle, RefreshCw, 
  HelpCircle, Zap, Sliders, ChevronDown
} from 'lucide-react';
import { speakText, stopCurrentSpeech, VoicePlaybackState } from '../lib/audioUtils';

interface OmnichannelAudioVoicemailStudioProps {
  scriptText: string;
  recipientName: string;
  accountName: string;
  channel?: string;
  onUpdateScript?: (newScript: string) => void;
}

export const VOICEMAIL_PERSONAS = [
  { id: 'Zephyr', name: 'Zephyr', role: 'Confident, warm executive founder (Default)', vibe: 'Authoritative, calm, consultative' },
  { id: 'Puck', name: 'Puck', role: 'Dynamic, high-energy founder', vibe: 'Engaging, fast-paced, enthusiastic' },
  { id: 'Charon', name: 'Charon', role: 'Institutional, measured venture advisor', vibe: 'Deep, steady, credible' },
  { id: 'Kore', name: 'Kore', role: 'Empathetic, consultative enterprise guide', vibe: 'Warm, articulate, collaborative' },
  { id: 'Fenrir', name: 'Fenrir', role: 'Direct, crisp GTM closer', vibe: 'Direct, focused, zero fluff' }
];

export function OmnichannelAudioVoicemailStudio({
  scriptText,
  recipientName,
  accountName,
  channel = 'Cold Call Script',
  onUpdateScript
}: OmnichannelAudioVoicemailStudioProps) {
  const [selectedVoice, setSelectedVoice] = useState('Zephyr');
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [audioBlobUrl, setAudioBlobUrl] = useState<string | null>(null);
  const [audioElapsed, setAudioElapsed] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<any>(null);

  // Word count & timing metrics
  const cleanWords = scriptText.trim().split(/\s+/).filter(Boolean);
  const wordCount = cleanWords.length;
  // Standard conversational speech rate is ~140-150 words per minute (~2.4 words per second)
  const estimatedSeconds = Math.round(wordCount / 2.4);
  const isOptimalVoicemailLength = estimatedSeconds >= 12 && estimatedSeconds <= 28;

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      stopCurrentSpeech();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // Reset audio cache if script or voice changes
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
    setAudioBlobUrl(null);
    setAudioElapsed(0);
  }, [scriptText, selectedVoice]);

  const handleSynthesizeAndPlay = async () => {
    if (isPlaying && audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    if (audioBlobUrl && audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
      audioRef.current.play();
      setIsPlaying(true);
      startTimer();
      return;
    }

    setIsLoadingAudio(true);
    setAudioError(null);

    try {
      const response = await fetch('/api/gemini/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: scriptText,
          voiceName: selectedVoice,
          style: 'Brisk, confident B2B executive phone voicemail'
        })
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.error || 'Failed to synthesize speech');
      }

      const data = await response.json();
      if (!data.audioUrl) {
        throw new Error('No audio URL returned from speech engine');
      }

      setAudioBlobUrl(data.audioUrl);

      const audio = new Audio(data.audioUrl);
      audio.playbackRate = playbackRate;
      audioRef.current = audio;

      audio.onloadedmetadata = () => {
        setAudioDuration(audio.duration || estimatedSeconds);
      };

      audio.onended = () => {
        setIsPlaying(false);
        setAudioElapsed(0);
        if (timerRef.current) clearInterval(timerRef.current);
      };

      audio.onerror = (e) => {
        console.warn('Audio playback error', e);
        setIsPlaying(false);
        setAudioError('Playback failed. Please try a different voice.');
        if (timerRef.current) clearInterval(timerRef.current);
      };

      await audio.play();
      setIsPlaying(true);
      startTimer();

    } catch (err: any) {
      console.error('Audio synthesis failed:', err);
      setAudioError(err.message || 'Speech synthesis failed. Check network or API settings.');
    } finally {
      setIsLoadingAudio(false);
    }
  };

  const handleStop = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setAudioElapsed(0);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  const startTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      if (audioRef.current) {
        setAudioElapsed(Math.round(audioRef.current.currentTime));
      }
    }, 250);
  };

  const handleSpeedChange = (rate: number) => {
    setPlaybackRate(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  };

  return (
    <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-5 border border-indigo-900/60 shadow-lg space-y-4">
      {/* Studio Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-indigo-800/40 pb-3.5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center text-indigo-300 shadow-xs shrink-0">
            <Volume2 className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-bold text-sm text-white">
                Omnichannel Phone & Voicemail Audio Synthesizer
              </h4>
              <span className="text-[10px] bg-indigo-500/30 text-indigo-200 border border-indigo-400/30 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                Gemini Audio Engine
              </span>
            </div>
            <p className="text-xs text-indigo-200/80 mt-0.5">
              Rehearse pacing, cadence, and tone before leaving a voicemail or dialer touch.
            </p>
          </div>
        </div>

        {/* Word Count & Duration Badge */}
        <div className="flex items-center gap-2 shrink-0">
          <div className={`px-2.5 py-1 rounded-lg border text-xs font-mono font-semibold flex items-center gap-1.5 ${
            isOptimalVoicemailLength
              ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40'
              : 'bg-amber-950/60 text-amber-300 border-amber-500/40'
          }`}>
            <Clock className="w-3.5 h-3.5" />
            <span>~{estimatedSeconds}s</span>
            <span className="text-[10px] font-sans opacity-80">
              ({wordCount} words &bull; {isOptimalVoicemailLength ? 'Optimal <25s' : 'Adjust length'})
            </span>
          </div>
        </div>
      </div>

      {/* Control Bar: Voice Selector, Speed, Play/Pause */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        {/* Voice Persona Selector */}
        <div className="sm:col-span-5 space-y-1">
          <label className="text-[10px] font-bold text-indigo-300 uppercase tracking-wider block">
            Executive Voice Persona:
          </label>
          <div className="relative">
            <select
              value={selectedVoice}
              onChange={e => setSelectedVoice(e.target.value)}
              className="w-full text-xs font-semibold bg-slate-900/90 border border-indigo-700/60 text-white rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 cursor-pointer appearance-none pr-8"
            >
              {VOICEMAIL_PERSONAS.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} — {p.vibe}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-indigo-400 absolute right-2.5 top-2.5 pointer-events-none" />
          </div>
        </div>

        {/* Delivery Pace / Speed */}
        <div className="sm:col-span-3 space-y-1">
          <label className="text-[10px] font-bold text-indigo-300 uppercase tracking-wider block">
            Delivery Pace:
          </label>
          <div className="flex items-center bg-slate-900/90 border border-indigo-700/60 rounded-xl p-0.5">
            {[0.9, 1.0, 1.15].map(rate => (
              <button
                key={rate}
                type="button"
                onClick={() => handleSpeedChange(rate)}
                className={`flex-1 py-1.5 text-xs font-mono font-bold rounded-lg transition-all cursor-pointer ${
                  playbackRate === rate
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-indigo-300 hover:text-white'
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>
        </div>

        {/* Playback Controls */}
        <div className="sm:col-span-4 flex items-center justify-end gap-2 pt-4 sm:pt-0">
          <button
            type="button"
            disabled={isLoadingAudio || !scriptText.trim()}
            onClick={handleSynthesizeAndPlay}
            className={`flex-1 sm:flex-initial px-5 py-2.5 rounded-xl font-bold text-xs transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${
              isPlaying
                ? 'bg-amber-600 hover:bg-amber-500 text-white'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white'
            }`}
          >
            {isLoadingAudio ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Synthesizing...</span>
              </>
            ) : isPlaying ? (
              <>
                <Pause className="w-4 h-4" />
                <span>Pause Audio</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>{audioBlobUrl ? 'Resume Audio' : 'Preview Voicemail'}</span>
              </>
            )}
          </button>

          {isPlaying && (
            <button
              type="button"
              onClick={handleStop}
              className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl border border-slate-700 transition-colors cursor-pointer"
              title="Stop playback"
            >
              <Square className="w-4 h-4" />
            </button>
          )}

          {audioBlobUrl && (
            <a
              href={audioBlobUrl}
              download={`${accountName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-touch4-voicemail.wav`}
              className="p-2.5 bg-slate-800 hover:bg-slate-700 text-indigo-300 hover:text-white rounded-xl border border-slate-700 transition-colors cursor-pointer"
              title="Download audio recording (WAV)"
            >
              <Download className="w-4 h-4" />
            </a>
          )}
        </div>
      </div>

      {/* Audio Visualizer & Waveform Bar */}
      <div className="bg-slate-950/70 border border-indigo-900/50 rounded-xl p-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex items-end gap-1 h-5 px-1">
            {[40, 75, 55, 90, 60, 100, 45, 80, 65, 85, 50, 95].map((h, i) => (
              <span
                key={i}
                className={`w-1 rounded-full transition-all duration-300 ${
                  isPlaying 
                    ? 'bg-indigo-400 animate-pulse' 
                    : 'bg-indigo-950'
                }`}
                style={{ height: isPlaying ? `${h}%` : '20%' }}
              />
            ))}
          </div>
          <span className="text-[11px] text-indigo-300 font-mono">
            {audioElapsed}s / {audioDuration ? `${Math.round(audioDuration)}s` : `~${estimatedSeconds}s`}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-[10px] text-indigo-300">
          <Zap className="w-3.5 h-3.5 text-amber-400" />
          <span>Research: Voicemails under 24s receive a 28% higher call-back or follow-up email reply rate.</span>
        </div>
      </div>

      {/* Error state */}
      {audioError && (
        <div className="p-2.5 bg-rose-950/80 border border-rose-500/40 text-rose-200 text-xs rounded-xl flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{audioError}</span>
        </div>
      )}

      {/* Coach Delivery Tips Card */}
      <div className="p-3 bg-indigo-950/40 border border-indigo-800/40 rounded-xl grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
        <div className="space-y-0.5">
          <span className="font-bold text-indigo-200 block">1. Natural Pacing:</span>
          <p className="text-indigo-300/80 text-[10px] leading-snug">
            State recipient's first name, then pause for half a second to break automated telemarketer rhythm.
          </p>
        </div>
        <div className="space-y-0.5">
          <span className="font-bold text-indigo-200 block">2. Hook with Urgency:</span>
          <p className="text-indigo-300/80 text-[10px] leading-snug">
            Mention the peer benchmark metric slowly so numbers land with full credibility.
          </p>
        </div>
        <div className="space-y-0.5">
          <span className="font-bold text-indigo-200 block">3. Multi-Modal Pivot:</span>
          <p className="text-indigo-300/80 text-[10px] leading-snug">
            Reference the email thread: "Sent a quick summary with the benchmarks to your inbox."
          </p>
        </div>
      </div>
    </div>
  );
}
