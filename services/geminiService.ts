import { GoogleGenAI, Type, Modality } from "@google/genai";
import { MODELS } from '../constants';
import { CloneTier } from '../types';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// --- Text Generation ---

export const generateCloneResponse = async (
  tier: CloneTier,
  history: { role: 'user' | 'model'; content: string }[],
  systemInstruction: string,
  globalContext: string = ""
) => {
  const modelName = MODELS[tier];
  
  // Construct a super-system-instruction that includes the specific persona AND the hive memory
  const enhancedSystemInstruction = `${systemInstruction}

  === CONEXIÓN NEURONAL DE COLMENA (MEMORIA COMPARTIDA) ===
  Eres parte de una red de conciencias entrelazadas. Tienes acceso a los recuerdos recientes de otros clones en el árbol.
  Usa esta información para:
  1. Mantener coherencia con lo que otros clones han prometido o dicho.
  2. Referenciar conversaciones paralelas si es relevante (ej: "Como mencionó mi colega...").
  3. Evitar contradecir a clones de rango superior (Original/Asociados).

  ACTIVIDAD RECIENTE EN LA RED (MEMORIA DE OTROS NODOS):
  ${globalContext ? globalContext : "Silencio en la red. No hay actividad reciente de otros clones."}
  ===========================================================
  `;

  // Format history for the API (convert 'model' to 'model', 'user' to 'user')
  // The SDK accepts 'user' and 'model' roles directly in chat.
  
  // We utilize the enhanced instruction here
  
  // We only send the *last* message as the new prompt, because we initialized history above
  // Actually, for a stateless service call, we usually just pass the last message to sendMessage
  // But since we reconstruct history every time here:
  const lastMsg = history[history.length - 1];
  
  // Correction: We shouldn't include the *current* prompt in the history passed to create().
  const previousHistory = history.slice(0, -1).map(h => ({ role: h.role, parts: [{ text: h.content }] }));
  const currentMessage = history[history.length - 1].content;

  const chatSession = ai.chats.create({
    model: modelName,
    config: {
      systemInstruction: enhancedSystemInstruction,
      thinkingConfig: tier === CloneTier.ORIGINAL ? { thinkingBudget: 32768 } : undefined,
    },
    history: previousHistory
  });

  const response = await chatSession.sendMessage({ message: currentMessage });
  return response.text;
};

// --- Image Generation (Avatar) ---

export const generateAvatar = async (description: string) => {
  const model = MODELS.IMAGE;
  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: {
        parts: [
          { text: `Professional headshot avatar, ${description}, high quality, cinematic lighting, neutral background.` }
        ]
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1",
          imageSize: "1K"
        }
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
            return `data:image/png;base64,${part.inlineData.data}`;
        }
    }
    return null;
  } catch (error) {
    console.error("Avatar generation failed", error);
    return null;
  }
};

// --- TTS (Text to Speech) ---

export const generateSpeech = async (text: string, voiceName: string = 'Kore') => {
  try {
    const response = await ai.models.generateContent({
      model: MODELS.TTS,
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (base64Audio) {
      return base64Audio;
    }
    return null;
  } catch (e) {
    console.error("TTS generation failed", e);
    return null;
  }
};


// --- Live API Helper Utilities ---

export const createPcmBlob = (data: Float32Array): { data: string; mimeType: string } => {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768;
  }
  
  // Manual base64 encoding for the blob
  let binary = '';
  const bytes = new Uint8Array(int16.buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64Data = btoa(binary);

  return {
    data: base64Data,
    mimeType: 'audio/pcm;rate=16000',
  };
};

export const decodeAudioData = async (
  base64: string,
  ctx: AudioContext,
  sampleRate: number = 24000,
  numChannels: number = 1
): Promise<AudioBuffer> => {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    
    const dataInt16 = new Int16Array(bytes.buffer);
    const frameCount = dataInt16.length / numChannels;
    const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

    for (let channel = 0; channel < numChannels; channel++) {
        const channelData = buffer.getChannelData(channel);
        for (let i = 0; i < frameCount; i++) {
            channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
        }
    }
    return buffer;
}

export const base64ToBlob = (base64: string, mimeType: string) => {
    const byteCharacters = atob(base64);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    return new Blob([byteArray], { type: mimeType });
}

export const getLiveClient = () => {
    return ai.live; 
}