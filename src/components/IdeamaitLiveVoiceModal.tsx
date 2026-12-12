import React, { useState, useEffect, useRef } from 'react';
import {
  Mic, Volume2, VolumeX, X, Sparkles, PhoneOff,
  RotateCcw, Target, Zap, Building2, User, Bot,
  Loader2, Square, MessageSquare, CheckCircle2, Copy
} from 'lucide-react';
import { useCompany } from '../lib/companyContext';
import { useWorkspaceMode } from '../lib/workspaceModeContext';
import { blobToBase64 } from '../lib/audioUtils';

interface IdeamaitLiveVoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialScenario?: 'vc_drilldown' | 'icp_buyer' | 'elevator_pitch' | 'advisory';
}

interface TranscriptTurn {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
}

export default function IdeamaitLiveVoiceModal({
  isOpen,
  onClose,
  initialScenario = 'advisory'
}: IdeamaitLiveVoiceModalProps) {
  const { activeCompany } = useCompany();
  const { isCustomerMode } = useWorkspaceMode();

  const [scenario, setScenario] = useState<'vc_drilldown' | 'icp_buyer' | 'elevator_pitch' | 'advisory'>(initialScenario);
  const [selectedVoice, setSelectedVoice] = useState<string>('Zephyr');
  const [isCalling, setIsCalling] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isAISpeaking, setIsAISpeaking] = useState(false);
  const [isHandsFree, setIsHandsFree] = useState(true);
  
  const [transcripts, setTranscripts] = useState<TranscriptTurn[]>([]);
  const [statusText, setStatusText] = useState('Ready to connect');
  const [liveVolume, setLiveVolume] = useState(0);
  const [copiedTranscript, setCopiedTranscript] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const currentAudioElementRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  const companyName = activeCompany?.name || 'Your Company';

  // Scenario Descriptions
  const SCENARIOS = [
    {
      id: 'vc_drilldown',
      title: 'VC Diligence Drill-Down',
      badge: 'Capital Mode',
      icon: Target,
      color: 'bg-amber-950/40 border-amber-500/30 text-amber-300',
      description: 'Simulates a Tier-1 VC partner grilling you on ARR retention, unit economics, defensibility, and market timing.'
    },
    {
      id: 'icp_buyer',
      title: 'Enterprise Buyer Persona Call',
      badge: 'Customer GTM',
      icon: Building2,
      color: 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300',
      description: 'Practice sales pitches with your target CISO / VP of Engineering buyer persona to sharpen objection handling.'
    },
    {
      id: 'elevator_pitch',
      title: '60-Second Elevator Pitch Drill',
      badge: 'Pitch Coach',
      icon: Zap,
      color: 'bg-purple-950/40 border-purple-500/30 text-purple-300',
      description: 'Deliver your 60-second elevator pitch and receive immediate verbal critique on hook, clarity, and pacing.'
    },
    {
      id: 'advisory',
      title: 'Open Strategic Voice Advisory',
      badge: 'Advisor Mode',
      icon: Sparkles,
      color: 'bg-blue-950/40 border-blue-500/30 text-blue-300',
      description: 'Conversational brainstorming on fundraising rounds, pipeline acceleration, pitch deck narratives, and investor targeting.'
    }
  ];

  // Auto-scroll transcript
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcripts]);

  // Start voice call
  const startCall = async () => {
    setIsCalling(true);
    setStatusText('Connecting to RainMaker Voice...');

    // Add initial greeting from RainMaker
    let greeting = `Hello! I am RainMaker, synced with ${companyName}.`;
    if (scenario === 'vc_drilldown') {
      greeting = `Welcome. I am looking over your ${activeCompany?.stage || 'Seed'} round metrics. Walk me through your unit economics and why a competitor can't replicate your moat in the next six months.`;
    } else if (scenario === 'icp_buyer') {
      greeting = `Hello. I am the VP of Engineering evaluating your platform. We already have existing tooling in place. What is the single biggest architectural pain point you eliminate?`;
    } else if (scenario === 'elevator_pitch') {
      greeting = `Ready whenever you are. Deliver your 60-second pitch, and I will evaluate your clarity, value hook, and delivery.`;
    } else {
      greeting = `Hello! I am ready to advise on your ${isCustomerMode ? 'GTM sales pipeline' : 'fundraising round'} for ${companyName}. What strategic topic would you like to explore?`;
    }

    const initialTurn: TranscriptTurn = {
      id: `turn-init-${Date.now()}`,
      role: 'model',
      text: greeting,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setTranscripts([initialTurn]);

    // Speak initial greeting
    await speakAIResponse(greeting);
    setStatusText('Listening... (speak naturally into your microphone)');

    if (isHandsFree) {
      startRecording();
    }
  };

  // End voice call
  const endCall = () => {
    stopRecording();
    stopAISpeech();
    setIsCalling(false);
    setStatusText('Call ended');
    setLiveVolume(0);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
  };

  // Start microphone recording
  const startRecording = async () => {
    try {
      stopAISpeech();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Audio visualizer setup
      try {
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        audioContextRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        analyserRef.current = analyser;
        startVisualizerAnimation();
      } catch (e) {
        console.warn('AudioContext visualizer warning:', e);
      }

      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        if (audioBlob.size > 2000) {
          await processVoiceTurn(audioBlob);
        }
      };

      mediaRecorder.start(250);
      setIsRecording(true);
      setStatusText('Listening to you...');
    } catch (err: any) {
      console.error('Microphone access error:', err);
      setStatusText('Microphone permission denied or unavailable');
    }
  };

  // Stop microphone recording and process
  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
  };

  // Process voice turn
  const processVoiceTurn = async (audioBlob: Blob) => {
    setIsProcessing(true);
    setStatusText('Transcribing and synthesizing response...');

    try {
      const base64Audio = await blobToBase64(audioBlob);

      const payload = {
        audioData: base64Audio,
        scenario,
        voiceName: selectedVoice,
        history: transcripts.map(t => ({
          role: t.role,
          parts: [{ text: t.text }]
        })),
        companyContext: {
          name: activeCompany?.name,
          stage: activeCompany?.stage,
          sectors: activeCompany?.sectors,
          capitalRaised: activeCompany?.capitalRaised,
          currentRoundTarget: activeCompany?.currentRoundTarget,
          headquarters: activeCompany?.headquarters,
          oneLineDescription: activeCompany?.oneLineDescription,
          icp: activeCompany?.icp
        }
      };

      const response = await fetch('/api/gemini/voice-turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error('Failed to process voice turn');
      }

      const data = await response.json();
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      // Append user turn
      if (data.userTranscript) {
        setTranscripts(prev => [
          ...prev,
          {
            id: `turn-user-${Date.now()}`,
            role: 'user',
            text: data.userTranscript,
            timestamp: timeStr
          }
        ]);
      }

      // Append AI response turn
      if (data.responseText) {
        setTranscripts(prev => [
          ...prev,
          {
            id: `turn-ai-${Date.now()}`,
            role: 'model',
            text: data.responseText,
            timestamp: timeStr
          }
        ]);

        if (data.audioUrl) {
          await playAudioFromUrl(data.audioUrl);
        } else {
          await speakAIResponse(data.responseText);
        }
      }

      setStatusText('Listening... (speak whenever you are ready)');
      if (isHandsFree && isCalling) {
        startRecording();
      }
    } catch (err: any) {
      console.error('Voice turn processing error:', err);
      setStatusText('Voice turn error. Click mic to retry.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Play audio from WAV URL
  const playAudioFromUrl = (audioUrl: string): Promise<void> => {
    return new Promise((resolve) => {
      stopAISpeech();
      const audio = new Audio(audioUrl);
      currentAudioElementRef.current = audio;
      setIsAISpeaking(true);
      setStatusText('RainMaker is speaking...');

      audio.onended = () => {
        setIsAISpeaking(false);
        currentAudioElementRef.current = null;
        resolve();
      };
      audio.onerror = () => {
        setIsAISpeaking(false);
        currentAudioElementRef.current = null;
        resolve();
      };
      audio.play().catch(() => {
        setIsAISpeaking(false);
        resolve();
      });
    });
  };

  // Fallback TTS synthesis
  const speakAIResponse = async (text: string) => {
    try {
      setIsAISpeaking(true);
      setStatusText('RainMaker is speaking...');
      const response = await fetch('/api/gemini/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          voiceName: selectedVoice
        })
      });
      const data = await response.json();
      if (data.audioUrl) {
        await playAudioFromUrl(data.audioUrl);
      }
    } catch (e) {
      console.warn('TTS fallback error:', e);
    } finally {
      setIsAISpeaking(false);
    }
  };

  const stopAISpeech = () => {
    if (currentAudioElementRef.current) {
      currentAudioElementRef.current.pause();
      currentAudioElementRef.current.currentTime = 0;
      currentAudioElementRef.current = null;
    }
    setIsAISpeaking(false);
  };

  // Dynamic Audio Visualizer Animation Loop
  const startVisualizerAnimation = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bufferLength = analyserRef.current?.frequencyBinCount || 32;
    const dataArray = new Uint8Array(bufferLength);

    const render = () => {
      animationFrameRef.current = requestAnimationFrame(render);
      if (analyserRef.current) {
        analyserRef.current.getByteFrequencyData(dataArray);
      }

      let sum = 0;
      for (let i = 0; i < bufferLength; i++) {
        sum += dataArray[i];
      }
      const avg = sum / bufferLength;
      setLiveVolume(avg);

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const barWidth = (canvas.width / bufferLength) * 1.5;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        const barHeight = (dataArray[i] / 255) * canvas.height * 0.8;

        if (isAISpeaking) {
          ctx.fillStyle = '#0f172a';
        } else if (isRecording) {
          ctx.fillStyle = '#047857';
        } else {
          ctx.fillStyle = '#94a3b8';
        }

        ctx.fillRect(x, canvas.height - barHeight, barWidth - 2, barHeight);
        x += barWidth;
      }
    };

    render();
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        endCall();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopyTranscript = async () => {
    const text = transcripts
      .map(t => `${t.role === 'user' ? 'Founder' : 'RainMaker'} [${t.timestamp}]:\n${t.text}\n`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTranscript(true);
      setTimeout(() => setCopiedTranscript(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="RainMaker Live Voice Room"
      onClick={() => {
        if (!isCalling) {
          endCall();
          onClose();
        }
      }}
      className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-slate-200 text-slate-900 w-full max-w-4xl rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header Bar */}
        <div className="px-6 py-4 bg-white border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
              <Mic className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-semibold text-slate-900 tracking-tight">
                  RainMaker Live Voice Room
                </h3>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className={`text-xs font-medium ${isCalling ? 'text-emerald-700' : 'text-slate-500'}`}>
                  {isCalling ? 'Live call active' : 'Standby'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                Real-time spoken practice synced with {companyName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Voice Select */}
            <div className="hidden sm:flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs">
              <Volume2 className="w-3.5 h-3.5 text-slate-500" />
              <select
                value={selectedVoice}
                onChange={(e) => setSelectedVoice(e.target.value)}
                aria-label="Select advisor voice"
                className="bg-transparent text-slate-800 text-xs font-medium focus:outline-none cursor-pointer"
              >
                <option value="Zephyr">Zephyr (Executive Advisor)</option>
                <option value="Kore">Kore (Venture Partner)</option>
                <option value="Fenrir">Fenrir (Authoritative Pitch)</option>
                <option value="Puck">Puck (Growth Strategist)</option>
                <option value="Charon">Charon (Analytical Diligence)</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                endCall();
                onClose();
              }}
              aria-label="Close Live Voice Room"
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-hidden min-h-[460px]">
          {/* Left Panel: Scenarios & Visualizer */}
          <div className="lg:col-span-5 p-5 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col justify-between space-y-4 bg-slate-50/70 overflow-y-auto">
            {/* Scenario Selection */}
            <div className="space-y-2.5">
              <label className="text-xs font-semibold text-slate-900 block">
                Practice scenario
              </label>
              <div className="grid grid-cols-1 gap-2">
                {SCENARIOS.map((sc) => {
                  const Icon = sc.icon;
                  const isSelected = scenario === sc.id;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      disabled={isCalling}
                      onClick={() => setScenario(sc.id as any)}
                      className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-white border-slate-900 ring-1 ring-slate-900/10'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      } ${isCalling ? 'opacity-65 cursor-not-allowed' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-slate-900' : 'text-slate-500'}`} />
                          <span className="text-xs font-semibold text-slate-900 truncate">{sc.title}</span>
                        </div>
                        <span className="text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                          {sc.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                        {sc.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Voice Monitor */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col items-center justify-center">
              <div className="flex flex-col items-center">
                <div
                  className={`w-16 h-16 rounded-full flex items-center justify-center transition-transform duration-150 border ${
                    isAISpeaking
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : isRecording
                      ? 'bg-emerald-700 border-emerald-700 text-white'
                      : isProcessing
                      ? 'bg-slate-100 border-slate-300 text-slate-700'
                      : 'bg-slate-100 border-slate-200 text-slate-600'
                  }`}
                  style={{
                    transform: `scale(${1 + (liveVolume / 255) * 0.22})`
                  }}
                >
                  {isProcessing ? (
                    <Loader2 className="w-6 h-6 animate-spin" />
                  ) : isAISpeaking ? (
                    <Volume2 className="w-6 h-6" />
                  ) : isRecording ? (
                    <Mic className="w-6 h-6" />
                  ) : (
                    <Mic className="w-6 h-6" />
                  )}
                </div>

                <div className="mt-3 text-center">
                  <div className="text-xs font-semibold text-slate-900">{statusText}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {companyName} · Voice: {selectedVoice}
                  </div>
                </div>
              </div>

              {/* Frequency Spectrum Canvas */}
              <canvas
                ref={canvasRef}
                width={260}
                height={32}
                className="w-full max-w-[260px] h-[32px] mt-3 rounded"
              />
            </div>

            {/* Bottom Call Trigger Actions */}
            <div className="pt-1">
              {!isCalling ? (
                <button
                  type="button"
                  onClick={startCall}
                  className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Mic className="w-4 h-4" />
                  <span>Start Live Voice Call</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={isRecording ? stopRecording : startRecording}
                    className={`flex-1 py-2.5 rounded-lg font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                      isRecording
                        ? 'bg-rose-600 hover:bg-rose-700 text-white'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                  >
                    {isRecording ? (
                      <>
                        <Square className="w-3.5 h-3.5 fill-white" />
                        <span>Done Speaking (Send)</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4" />
                        <span>Push to Speak</span>
                      </>
                    )}
                  </button>

                  {isAISpeaking && (
                    <button
                      type="button"
                      onClick={stopAISpeech}
                      className="px-3 py-2.5 bg-white hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-300"
                      title="Interrupt speaking"
                    >
                      <VolumeX className="w-3.5 h-3.5 text-slate-600" />
                      <span>Interrupt</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={endCall}
                    className="p-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg transition-colors cursor-pointer"
                    title="End Call"
                    aria-label="End Call"
                  >
                    <PhoneOff className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Panel: Live Transcript & Practice Insights */}
          <div className="lg:col-span-7 p-5 flex flex-col justify-between bg-white overflow-hidden">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-2 text-xs">
                <MessageSquare className="w-4 h-4 text-slate-500" />
                <h4 className="font-semibold text-slate-900">Live voice transcript</h4>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="text-slate-500 tabular-nums">
                  {transcripts.length} {transcripts.length === 1 ? 'turn' : 'turns'}
                </span>
              </div>

              <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isHandsFree}
                  onChange={(e) => setIsHandsFree(e.target.checked)}
                  className="rounded border-slate-300 text-slate-900 accent-slate-900 focus:ring-slate-900/20 cursor-pointer"
                />
                <span>Hands-free auto-turn</span>
              </label>
            </div>

            {/* Transcript Messages Feed */}
            <div className="flex-1 overflow-y-auto space-y-3.5 my-4 pr-1">
              {transcripts.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-500 space-y-2">
                  <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center mb-1">
                    <Mic className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-semibold text-slate-800">
                    Click &quot;Start Live Voice Call&quot; to begin spoken practice with RainMaker.
                  </p>
                  <p className="text-xs text-slate-500 max-w-sm leading-relaxed">
                    Speak naturally. RainMaker evaluates your arguments, challenges assumptions, and provides actionable vocal coaching.
                  </p>
                </div>
              ) : (
                transcripts.map((t) => (
                  <div
                    key={t.id}
                    className={`flex gap-2.5 text-xs leading-relaxed ${
                      t.role === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {t.role === 'model' && (
                      <div className="w-7 h-7 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0 mt-0.5">
                        <Bot className="w-3.5 h-3.5" />
                      </div>
                    )}

                    <div
                      className={`p-3 rounded-xl max-w-[85%] space-y-1 ${
                        t.role === 'user'
                          ? 'bg-slate-900 text-white rounded-tr-xs'
                          : 'bg-slate-50 border border-slate-200 text-slate-800 rounded-tl-xs'
                      }`}
                    >
                      <div
                        className={`flex items-center justify-between gap-4 text-[10px] font-mono tabular-nums ${
                          t.role === 'user' ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        <span className="font-semibold">
                          {t.role === 'user' ? 'You (Spoken)' : 'RainMaker Voice'}
                        </span>
                        <span>{t.timestamp}</span>
                      </div>
                      <p className="whitespace-pre-wrap">{t.text.replace(/[*#]/g, '').trim()}</p>
                    </div>

                    {t.role === 'user' && (
                      <div className="w-7 h-7 rounded-lg bg-slate-900 flex items-center justify-center text-white shrink-0 mt-0.5">
                        <User className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </div>
                ))
              )}
              <div ref={transcriptEndRef} />
            </div>

            {/* Bottom Transcript Tools */}
            {transcripts.length > 0 && (
              <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyTranscript}
                  className="hover:text-slate-900 flex items-center gap-1.5 transition-colors cursor-pointer font-medium"
                >
                  {copiedTranscript ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Copied transcript</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy session transcript</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setTranscripts([])}
                  className="hover:text-rose-700 flex items-center gap-1.5 transition-colors cursor-pointer font-medium"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset conversation</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
