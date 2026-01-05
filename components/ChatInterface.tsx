import React, { useState, useRef, useEffect } from 'react';
import { CloneNode, Message, CloneTier } from '../types';
import { generateCloneResponse, generateSpeech } from '../services/geminiService';

interface ChatInterfaceProps {
  node: CloneNode;
  messages: Message[];
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  hiveMemory: string;
}

const ChatInterface: React.FC<ChatInterfaceProps> = ({ node, messages, setMessages, hiveMemory }) => {
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg: Message = { role: 'user', content: input, timestamp: Date.now() };
    const updatedMessages = [...messages, userMsg];
    
    setMessages(updatedMessages);
    setInput('');
    setIsLoading(true);

    try {
      const responseText = await generateCloneResponse(
        node.tier,
        updatedMessages.map(m => ({ role: m.role, content: m.content })),
        node.systemInstruction,
        hiveMemory
      );

      if (responseText) {
        setMessages(prev => [...prev, { role: 'model', content: responseText, timestamp: Date.now() }]);
      }
    } catch (error) {
      console.error("Chat error", error);
      setMessages(prev => [...prev, { role: 'model', content: "Error: Fallo en la conexión con la Matriz de Clones.", timestamp: Date.now() }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSpeak = async (text: string) => {
    if (isPlayingAudio) return;
    setIsPlayingAudio(true);
    
    // Different voices for tiers
    let voice = 'Kore';
    if (node.tier === CloneTier.ASSOCIATE) voice = 'Fenrir';
    if (node.tier === CloneTier.ASSISTANT) voice = 'Puck';

    const audioBase64 = await generateSpeech(text, voice);
    
    if (audioBase64) {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const binaryString = atob(audioBase64);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = binaryString.charCodeAt(i);
      
      const buffer = await audioCtx.decodeAudioData(bytes.buffer);
      const source = audioCtx.createBufferSource();
      source.buffer = buffer;
      source.connect(audioCtx.destination);
      source.onended = () => setIsPlayingAudio(false);
      source.start(0);
    } else {
        setIsPlayingAudio(false);
    }
  };

  const renderAvatar = () => (
    <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 bg-slate-800 border border-slate-600 flex items-center justify-center mt-1">
        {node.avatarUrl ? (
            <img src={node.avatarUrl} alt={node.name} className="w-full h-full object-cover" />
        ) : (
            <span className="text-xs font-bold text-slate-400">{node.name[0]}</span>
        )}
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-slate-900 border border-slate-700 rounded-lg shadow-xl overflow-hidden">
      {/* Header */}
      <div className="p-4 bg-slate-800 border-b border-slate-700 flex justify-between items-center">
        <div>
          <h3 className="font-bold text-lg text-slate-100">{node.name}</h3>
          <p className="text-xs text-slate-400">{node.role} • {node.rate}</p>
        </div>
        <div className={`px-2 py-1 rounded text-xs font-mono 
            ${node.tier === CloneTier.ORIGINAL ? 'bg-red-900 text-red-200' : 
              node.tier === CloneTier.ASSOCIATE ? 'bg-amber-900 text-amber-200' : 'bg-emerald-900 text-emerald-200'}`}>
          {node.tier === CloneTier.ORIGINAL ? 'MODELO PENSAMIENTO' : node.tier}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-900/50">
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start items-start gap-3'}`}>
            
            {msg.role === 'model' && renderAvatar()}

            <div className={`max-w-[80%] rounded-lg p-3 ${
              msg.role === 'user' 
                ? 'bg-blue-600 text-white rounded-br-none' 
                : 'bg-slate-700 text-slate-200 rounded-tl-none border border-slate-600'
            }`}>
              <div className="whitespace-pre-wrap text-sm">{msg.content}</div>
              {msg.role === 'model' && (
                <button 
                    onClick={() => handleSpeak(msg.content)}
                    disabled={isPlayingAudio}
                    className="mt-2 text-xs text-slate-400 hover:text-white flex items-center gap-1"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                    </svg>
                    {isPlayingAudio ? 'Reproduciendo...' : 'Escuchar'}
                </button>
              )}
            </div>
          </div>
        ))}
        {isLoading && (
            <div className="flex justify-start items-start gap-3">
                {renderAvatar()}
                <div className="bg-slate-700 rounded-lg p-3 rounded-tl-none border border-slate-600 flex gap-1">
                    <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce delay-100"></div>
                    <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce delay-200"></div>
                </div>
            </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 bg-slate-800 border-t border-slate-700">
        <div className="flex gap-2">
          <input 
            type="text" 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Mensaje para ${node.name}...`}
            className="flex-1 bg-slate-900 border border-slate-600 text-white rounded px-4 py-2 focus:outline-none focus:border-blue-500"
          />
          <button 
            onClick={handleSend}
            disabled={isLoading || !input.trim()}
            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 py-2 rounded font-medium transition-colors"
          >
            Enviar
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChatInterface;