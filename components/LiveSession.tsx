import React, { useEffect, useRef, useState } from 'react';
import { CloneNode, CloneTier } from '../types';
import { getLiveClient, createPcmBlob, decodeAudioData } from '../services/geminiService';
import { MODELS } from '../constants';
import { LiveServerMessage, Modality } from '@google/genai';

interface LiveSessionProps {
  node: CloneNode;
  onClose: () => void;
}

const LiveSession: React.FC<LiveSessionProps> = ({ node, onClose }) => {
  const [status, setStatus] = useState<'connecting' | 'connected' | 'error' | 'disconnected'>('connecting');
  const [visualizerData, setVisualizerData] = useState<number[]>(new Array(10).fill(10));
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);

  useEffect(() => {
    let isMounted = true;

    const startSession = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;

        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
        audioContextRef.current = audioCtx;
        
        // Output context (speaker)
        const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        
        const client = getLiveClient();
        
        // Choose voice based on tier
        let voiceName = 'Zephyr';
        if (node.tier === CloneTier.ORIGINAL) voiceName = 'Aoede'; 
        if (node.tier === CloneTier.ASSISTANT) voiceName = 'Charon';

        const sessionPromise = client.connect({
          model: MODELS.LIVE,
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName } },
            },
            systemInstruction: node.systemInstruction,
          },
          callbacks: {
            onopen: () => {
              if (isMounted) setStatus('connected');
              
              // Start Input Stream Processing
              const source = audioCtx.createMediaStreamSource(stream);
              sourceRef.current = source;
              
              const processor = audioCtx.createScriptProcessor(4096, 1, 1);
              processorRef.current = processor;
              
              processor.onaudioprocess = (e) => {
                 const inputData = e.inputBuffer.getChannelData(0);
                 
                 // Simple visualizer update
                 const vol = inputData.reduce((a, b) => a + Math.abs(b), 0) / inputData.length;
                 setVisualizerData(prev => {
                     const newData = [...prev.slice(1), vol * 500];
                     return newData;
                 });

                 const pcmBlob = createPcmBlob(inputData);
                 sessionPromise.then(session => {
                    session.sendRealtimeInput({ media: pcmBlob });
                 });
              };

              source.connect(processor);
              processor.connect(audioCtx.destination);
            },
            onmessage: async (message: LiveServerMessage) => {
               const audioData = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
               if (audioData) {
                   const buffer = await decodeAudioData(audioData, outputCtx);
                   const source = outputCtx.createBufferSource();
                   source.buffer = buffer;
                   source.connect(outputCtx.destination);
                   
                   const currentTime = outputCtx.currentTime;
                   const startTime = Math.max(nextStartTimeRef.current, currentTime);
                   source.start(startTime);
                   nextStartTimeRef.current = startTime + buffer.duration;
               }
            },
            onclose: () => {
                if (isMounted) setStatus('disconnected');
            },
            onerror: (err) => {
                console.error("Live API Error", err);
                if (isMounted) setStatus('error');
            }
          }
        });
        
        // Store session wrapper to call close later if needed
      } catch (err) {
        console.error("Failed to start live session", err);
        setStatus('error');
      }
    };

    startSession();

    return () => {
      isMounted = false;
      // Cleanup
      streamRef.current?.getTracks().forEach(track => track.stop());
      processorRef.current?.disconnect();
      sourceRef.current?.disconnect();
      audioContextRef.current?.close();
    };
  }, [node]);

  return (
    <div className="absolute inset-0 z-50 bg-slate-900/95 flex flex-col items-center justify-center p-8 backdrop-blur-sm">
      <div className="w-full max-w-md bg-slate-800 border border-slate-600 rounded-2xl p-6 shadow-2xl flex flex-col items-center">
        
        {/* Avatar/Visualizer */}
        <div className="relative mb-8">
            <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.5)]">
               {node.avatarUrl ? (
                   <img src={node.avatarUrl} alt={node.name} className="w-full h-full object-cover" />
               ) : (
                   <div className="w-full h-full bg-slate-700 flex items-center justify-center text-4xl">
                       {node.name[0]}
                   </div>
               )}
            </div>
            {status === 'connected' && (
                <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 flex gap-1 h-8 items-end">
                    {visualizerData.map((h, i) => (
                        <div key={i} 
                             className="w-2 bg-blue-400 rounded-t transition-all duration-75"
                             style={{ height: `${Math.min(Math.max(h, 4), 32)}px` }}
                        ></div>
                    ))}
                </div>
            )}
        </div>

        <h2 className="text-2xl font-bold text-white mb-2">{node.name}</h2>
        <p className="text-blue-300 mb-6 font-mono text-sm">{node.role}</p>

        <div className="mb-8 flex flex-col items-center gap-2">
            {status === 'connecting' && <span className="text-yellow-400 animate-pulse">Conectando a Enlace Neural...</span>}
            {status === 'connected' && <span className="text-green-400 flex items-center gap-2"><div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div> Audio en Vivo Activo</span>}
            {status === 'error' && <span className="text-red-400">Conexión Fallida</span>}
            {status === 'disconnected' && <span className="text-slate-400">Sesión Finalizada</span>}
        </div>

        <button 
          onClick={onClose}
          className="bg-red-600 hover:bg-red-700 text-white px-8 py-3 rounded-full font-bold shadow-lg transition-transform transform hover:scale-105"
        >
          Terminar Llamada
        </button>
      </div>
    </div>
  );
};

export default LiveSession;