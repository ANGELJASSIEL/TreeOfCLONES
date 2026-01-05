import React, { useState } from 'react';
import { CloneNode, CloneTier } from '../types';
import { generateAvatar } from '../services/geminiService';

interface CloneSettingsProps {
  node: CloneNode;
  onUpdate: (updatedNode: CloneNode) => void;
}

const CloneSettings: React.FC<CloneSettingsProps> = ({ node, onUpdate }) => {
  const [instruction, setInstruction] = useState(node.systemInstruction);
  const [isGeneratingImg, setIsGeneratingImg] = useState(false);

  const handleSave = () => {
    onUpdate({ ...node, systemInstruction: instruction });
  };

  const handleGenerateAvatar = async () => {
    setIsGeneratingImg(true);
    const description = `Retrato profesional de un ${node.role}, futurista pero realista, iluminación de estudio.`;
    const avatarUrl = await generateAvatar(description);
    if (avatarUrl) {
        onUpdate({ ...node, avatarUrl });
    }
    setIsGeneratingImg(false);
  };

  return (
    <div className="bg-slate-800 rounded-lg p-4 h-full overflow-y-auto border border-slate-700">
      <h3 className="text-xl font-bold text-white mb-4 border-b border-slate-600 pb-2">Entrenamiento en Vivo y Configuración</h3>
      
      <div className="mb-6">
        <label className="block text-slate-400 text-sm mb-2">Avatar</label>
        <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-slate-700 rounded-lg overflow-hidden border border-slate-600">
                {node.avatarUrl ? (
                    <img src={node.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-500">?</div>
                )}
            </div>
            <button 
                onClick={handleGenerateAvatar}
                disabled={isGeneratingImg}
                className="text-sm bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 rounded"
            >
                {isGeneratingImg ? 'Generando...' : 'Generar Nuevo Avatar (Gemini Pro Imagen)'}
            </button>
        </div>
      </div>

      <div className="mb-6">
        <label className="block text-slate-400 text-sm mb-2">
            Instrucciones del Sistema (Entrenamiento)
            <span className="block text-xs text-slate-500 mt-1">
                Edita las instrucciones a continuación para "entrenar" a este clon en tiempo real. Los cambios afectan la próxima respuesta.
            </span>
        </label>
        <textarea
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            className="w-full h-64 bg-slate-900 border border-slate-600 text-slate-200 text-sm p-3 rounded focus:border-blue-500 focus:outline-none font-mono"
        />
      </div>

      <button 
        onClick={handleSave}
        className="w-full bg-green-600 hover:bg-green-700 text-white py-2 rounded font-medium"
      >
        Guardar Cambios
      </button>

      {node.tier !== CloneTier.ORIGINAL && (
          <div className="mt-6 p-3 bg-yellow-900/20 border border-yellow-700/50 rounded text-xs text-yellow-200">
              <strong>Nota:</strong> Este es un clon de nivel {node.tier}. Está optimizado para velocidad y costo, no para razonamiento profundo. Asegúrate de que las instrucciones sean explícitas y concisas.
          </div>
      )}
    </div>
  );
};

export default CloneSettings;