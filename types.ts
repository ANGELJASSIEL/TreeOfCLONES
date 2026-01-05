export enum CloneTier {
  ORIGINAL = 'ORIGINAL', // Human Original (Gemini 3 Pro + Thinking)
  ASSOCIATE = 'ASSOCIATE', // Mid-level (Gemini 3 Flash)
  ASSISTANT = 'ASSISTANT', // Low-level (Gemini Flash Lite)
}

export interface CloneNode {
  id: string;
  name: string;
  tier: CloneTier;
  role: string;
  rate: string;
  avatarUrl?: string;
  systemInstruction: string;
  parentId?: string;
  children?: CloneNode[];
}

export interface Message {
  role: 'user' | 'model';
  content: string;
  timestamp: number;
}

export interface ChatSession {
  id: string;
  nodeId: string;
  messages: Message[];
}

export interface AppState {
  nodes: CloneNode[];
  selectedNodeId: string | null;
  activeSession: ChatSession | null;
  isLiveMode: boolean;
}