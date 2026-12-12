/**
 * Audio & Voice Utilities for Ideamait Voice Intelligence
 * Supports Audio Transcription (gemini-3.5-transcribe),
 * Text-to-Speech (gemini-3.8-flash-lite-tts), and Live API (gemini-3.8-live)
 */

export interface AudioRecordingResult {
  blob: Blob;
  base64: string;
  mimeType: string;
  durationMs: number;
}

export interface VoicePlaybackState {
  isPlaying: boolean;
  stop: () => void;
}

// Convert Float32Array PCM samples to 16-bit PCM ArrayBuffer for Live API
export function float32To16BitPCM(float32Array: Float32Array): ArrayBuffer {
  const buffer = new ArrayBuffer(float32Array.length * 2);
  const view = new DataView(buffer);
  let offset = 0;
  for (let i = 0; i < float32Array.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, float32Array[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return buffer;
}

// Convert ArrayBuffer to Base64
export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

// Convert Blob to Base64 data URL
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      resolve(reader.result as string);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Transcribe an audio Blob using the server-side gemini-3.5-transcribe endpoint
 */
export async function transcribeAudio(audioBlob: Blob): Promise<string> {
  const base64Data = await blobToBase64(audioBlob);
  const response = await fetch('/api/gemini/transcribe-audio', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      audioData: base64Data,
      mimeType: audioBlob.type || 'audio/webm'
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to transcribe audio');
  }

  const data = await response.json();
  return data.text || '';
}

/**
 * Synthesize speech from text using gemini-3.8-flash-lite-tts and play it in the browser
 */
let currentAudioInstance: HTMLAudioElement | null = null;

export async function speakText(
  text: string, 
  voiceName: string = 'Zephyr',
  onStart?: () => void,
  onEnded?: () => void
): Promise<VoicePlaybackState> {
  if (currentAudioInstance) {
    currentAudioInstance.pause();
    currentAudioInstance.currentTime = 0;
    currentAudioInstance = null;
  }

  const cleanText = text
    .replace(/```[\s\S]*?```/g, '') // strip code blocks
    .replace(/[#*_~`]/g, '') // strip markdown
    .trim();

  if (!cleanText) {
    return { isPlaying: false, stop: () => {} };
  }

  const response = await fetch('/api/gemini/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: cleanText,
      voiceName,
      style: 'Confident, warm executive AI advisor'
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to synthesize speech');
  }

  const data = await response.json();
  if (!data.audioUrl) {
    throw new Error('No audio data received');
  }

  const audio = new Audio(data.audioUrl);
  currentAudioInstance = audio;

  audio.onplay = () => {
    onStart?.();
  };

  audio.onended = () => {
    if (currentAudioInstance === audio) {
      currentAudioInstance = null;
    }
    onEnded?.();
  };

  audio.onerror = (e) => {
    console.warn('Audio playback error:', e);
    if (currentAudioInstance === audio) {
      currentAudioInstance = null;
    }
    onEnded?.();
  };

  await audio.play();

  return {
    isPlaying: true,
    stop: () => {
      audio.pause();
      audio.currentTime = 0;
      if (currentAudioInstance === audio) {
        currentAudioInstance = null;
      }
      onEnded?.();
    }
  };
}

export function stopCurrentSpeech() {
  if (currentAudioInstance) {
    currentAudioInstance.pause();
    currentAudioInstance.currentTime = 0;
    currentAudioInstance = null;
  }
}
