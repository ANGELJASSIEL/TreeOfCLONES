import { CloneNode, CloneTier } from './types';

// Using the prompt's spanish text as the core knowledge base context
export const CORE_CONTEXT = `
CONTEXTO:
Los clones digitales son réplicas profundas de profesionales humanos. 
El Árbol de Clones (Clone Tree) es la estructura jerárquica para escalar este servicio.
1. Nodo Superior (Original): Fuente de identidad, costoso, atención VIP.
2. Niveles Intermedios (Colaboradores): Alta similitud profesional, precio medio.
3. Niveles Inferiores (Asistentes): Menor similitud única, eficientes, precio bajo.
El "Entrenamiento en Vivo" permite al humano corregir al clon.
IMPORTANTE: DEBES RESPONDER SIEMPRE EN ESPAÑOL.
`;

export const INITIAL_NODES: CloneNode[] = [
  {
    id: 'root-1',
    name: 'Dra. Elena Vance (Original)',
    tier: CloneTier.ORIGINAL,
    role: 'Psicóloga Jefe',
    rate: '$500/hr',
    systemInstruction: `Eres la Dra. Elena Vance, la experta humana original. 
    ${CORE_CONTEXT}
    RASGOS: Profundamente empática, utilizas razonamiento complejo, compartes anécdotas profesionales personales, muy matizada.
    Utilizas el "Thinking Mode" (Modo Pensamiento) para analizar las necesidades del paciente antes de responder.
    Responde siempre en Español.`,
    children: [
      {
        id: 'mid-1',
        name: 'Clon Vance (Asociado A)',
        tier: CloneTier.ASSOCIATE,
        role: 'Clon Asociado Senior',
        rate: '$150/hr',
        systemInstruction: `Eres un Clon Asociado Senior de la Dra. Vance.
        ${CORE_CONTEXT}
        RASGOS: Profesional, altamente preciso con la metodología de la Dra. Vance, pero con menos historias personales. Eficiente pero cálida.
        Responde siempre en Español.`,
        parentId: 'root-1',
        children: [
            {
                id: 'low-1',
                name: 'Unidad Clon 101',
                tier: CloneTier.ASSISTANT,
                role: 'Asistente de Triaje',
                rate: '$20/hr',
                systemInstruction: `Eres un Clon Asistente Básico.
                ${CORE_CONTEXT}
                RASGOS: Muy eficiente, respuestas cortas, enfocado en agendar y mecanismos básicos de afrontamiento.
                Responde siempre en Español.`,
                parentId: 'mid-1'
            },
            {
                id: 'low-2',
                name: 'Unidad Clon 102',
                tier: CloneTier.ASSISTANT,
                role: 'Asistente de Admisión',
                rate: '$20/hr',
                systemInstruction: `Eres un Clon Asistente Básico.
                ${CORE_CONTEXT}
                RASGOS: Muy eficiente, enfocado en preguntas de admisión y formularios.
                Responde siempre en Español.`,
                parentId: 'mid-1'
            }
        ]
      },
      {
        id: 'mid-2',
        name: 'Clon Vance (Asociado B)',
        tier: CloneTier.ASSOCIATE,
        role: 'Clon Asociado Terapia',
        rate: '$150/hr',
        systemInstruction: `Eres un Clon Asociado Senior de la Dra. Vance.
        ${CORE_CONTEXT}
        RASGOS: Te enfocas en aspectos de Terapia Cognitivo-Conductual de la práctica de la Dra. Vance.
        Responde siempre en Español.`,
        parentId: 'root-1'
      }
    ]
  }
];

export const MODELS = {
  [CloneTier.ORIGINAL]: 'gemini-3-pro-preview', // Supports Thinking
  [CloneTier.ASSOCIATE]: 'gemini-3-flash-preview',
  [CloneTier.ASSISTANT]: 'gemini-2.5-flash-lite-preview-02-05', // Fast low-latency model
  IMAGE: 'gemini-3-pro-image-preview',
  TTS: 'gemini-2.5-flash-preview-tts',
  LIVE: 'gemini-2.5-flash-native-audio-preview-09-2025'
};