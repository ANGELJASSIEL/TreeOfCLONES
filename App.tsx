import React, { useState } from 'react';
import { INITIAL_NODES, CORE_CONTEXT } from './constants';
import { CloneNode, ChatSession, CloneTier } from './types';
import TreeVisualization from './components/TreeVisualization';
import ChatInterface from './components/ChatInterface';
import CloneSettings from './components/CloneSettings';
import LiveSession from './components/LiveSession';

function App() {
  const [nodes, setNodes] = useState<CloneNode[]>(INITIAL_NODES);
  const [selectedNode, setSelectedNode] = useState<CloneNode | null>(null);
  
  // Reverted to simple state without localStorage persistence to ensure stability
  const [chatSessions, setChatSessions] = useState<Record<string, ChatSession>>({});

  const [isLiveMode, setIsLiveMode] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'settings'>('chat');
  
  // UI States
  const [showAddModal, setShowAddModal] = useState(false);
  const [newNodeName, setNewNodeName] = useState('');
  const [newNodeRole, setNewNodeRole] = useState('');
  const [newNodeTier, setNewNodeTier] = useState<CloneTier>(CloneTier.ASSISTANT);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [nodeToDelete, setNodeToDelete] = useState<CloneNode | null>(null);

  // Helper to find node in tree
  const updateNodeInTree = (nodeId: string, updatedData: Partial<CloneNode>, list: CloneNode[]): CloneNode[] => {
    return list.map(node => {
      if (node.id === nodeId) {
        return { ...node, ...updatedData };
      }
      if (node.children) {
        return { ...node, children: updateNodeInTree(nodeId, updatedData, node.children) };
      }
      return node;
    });
  };

  // Helper to add node to tree
  const addNodeToTree = (parentId: string, newNode: CloneNode, list: CloneNode[]): CloneNode[] => {
    return list.map(node => {
      if (node.id === parentId) {
        return { ...node, children: [...(node.children || []), newNode] };
      }
      if (node.children) {
        return { ...node, children: addNodeToTree(parentId, newNode, node.children) };
      }
      return node;
    });
  };

  // Helper to delete node from tree
  const deleteNodeFromTree = (nodeId: string, list: CloneNode[]): CloneNode[] => {
    return list
      .filter(node => node.id !== nodeId) // Filter out if at this level
      .map(node => {
        if (node.children) {
          return { ...node, children: deleteNodeFromTree(nodeId, node.children) };
        }
        return node;
      });
  };

  const handleUpdateNode = (updatedNode: CloneNode) => {
    const newNodes = updateNodeInTree(updatedNode.id, updatedNode, nodes);
    setNodes(newNodes);
    if (selectedNode && selectedNode.id === updatedNode.id) {
        setSelectedNode(updatedNode);
    }
  };

  const handleSelectNode = (node: CloneNode) => {
    setSelectedNode(node);
    // On mobile, this will switch view, so we should ensure tab is chat
    setActiveTab('chat');
    
    if (!chatSessions[node.id]) {
        setChatSessions(prev => ({
            ...prev,
            [node.id]: {
                id: Date.now().toString(),
                nodeId: node.id,
                messages: [{ role: 'model', content: `Hola. Soy ${node.name}. ¿En qué puedo ayudarte hoy?`, timestamp: Date.now() }]
            }
        }));
    }
  };

  const handleAddNode = () => {
    if (!selectedNode || !newNodeName || !newNodeRole) return;

    const newId = `custom-${Date.now()}`;
    const rate = newNodeTier === CloneTier.ASSOCIATE ? '$100/hr' : '$15/hr';
    
    const newClone: CloneNode = {
      id: newId,
      name: newNodeName,
      tier: newNodeTier,
      role: newNodeRole,
      rate: rate,
      parentId: selectedNode.id,
      systemInstruction: `Eres ${newNodeName}, un ${newNodeRole}.
      ${CORE_CONTEXT}
      Tu supervisor es ${selectedNode.name}.
      Actúa acorde a tu nivel: ${newNodeTier}.
      Responde siempre en Español.`
    };

    const newNodes = addNodeToTree(selectedNode.id, newClone, nodes);
    setNodes(newNodes);
    setShowAddModal(false);
    setNewNodeName('');
    setNewNodeRole('');
  };

  const handleRequestDelete = (node: CloneNode) => {
    setNodeToDelete(node);
    setShowDeleteModal(true);
  };

  const handleConfirmDelete = () => {
    if (!nodeToDelete) return;

    if (selectedNode?.id === nodeToDelete.id) {
        setSelectedNode(null);
    }

    const newNodes = deleteNodeFromTree(nodeToDelete.id, nodes);
    setNodes(newNodes);
    
    // Cleanup session if needed
    const newSessions = { ...chatSessions };
    delete newSessions[nodeToDelete.id];
    setChatSessions(newSessions);

    setShowDeleteModal(false);
    setNodeToDelete(null);
  };

  const updateSessionMessages = (nodeId: string, messages: any[]) => {
      setChatSessions(prev => ({
          ...prev,
          [nodeId]: { ...prev[nodeId], messages }
      }));
  };

  // --- Logic for Hive Memory ---
  const findNodeById = (id: string, list: CloneNode[]): CloneNode | null => {
      for (const node of list) {
          if (node.id === id) return node;
          if (node.children) {
              const found = findNodeById(id, node.children);
              if (found) return found;
          }
      }
      return null;
  };

  const getHiveMemory = (currentNodeId: string): string => {
    let memoryLog = "";
    Object.values(chatSessions).forEach((session: ChatSession) => {
        if (session.nodeId === currentNodeId) return;
        if (session.messages.length <= 1) return;

        const node = findNodeById(session.nodeId, nodes);
        if (!node) return;

        const recentMessages = session.messages.slice(-2);
        memoryLog += `[MEMORIA DE: ${node.name} (${node.role})]\n`;
        recentMessages.forEach(msg => {
            memoryLog += `${msg.role === 'user' ? 'Humano' : 'Clon'}: "${msg.content.substring(0, 150)}${msg.content.length > 150 ? '...' : ''}"\n`;
        });
        memoryLog += "---\n";
    });
    return memoryLog;
  };

  return (
    <div className="flex flex-col md:flex-row h-screen w-screen bg-slate-950 text-slate-100 overflow-hidden font-sans">
      
      {/* Sidebar / Tree View */}
      {/* Mobile: Hide if node selected. Desktop: Always show (width controlled) */}
      <div className={`
        h-full p-4 border-b md:border-b-0 md:border-r border-slate-800 flex flex-col transition-all duration-300
        ${selectedNode ? 'hidden md:flex md:w-1/3 lg:w-1/4' : 'w-full md:w-1/3 lg:w-1/4'}
      `}>
        <header className="mb-4">
          <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-emerald-400 bg-clip-text text-transparent">
            Arquitecto de Clones
          </h1>
          <p className="text-slate-500 text-sm">Gestión de Gemelos Digitales</p>
        </header>
        <div className="flex-1 bg-slate-900 rounded-lg border border-slate-800 overflow-hidden relative">
            <TreeVisualization 
                data={nodes} 
                onSelectNode={handleSelectNode} 
                onUpdateNode={handleUpdateNode}
                onDeleteNode={handleRequestDelete}
                selectedNodeId={selectedNode?.id || null} 
            />
        </div>
        
        {/* Sidebar Actions */}
        <div className="mt-4 flex gap-2">
            <button
                onClick={() => setShowAddModal(true)}
                disabled={!selectedNode}
                className="flex-1 bg-slate-800 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white py-2 rounded text-sm font-medium transition-colors border border-slate-700"
            >
               {selectedNode ? `+ Agregar Subordinado` : 'Selecciona un Nodo'}
            </button>
        </div>

        <div className="mt-4 p-3 bg-slate-900 rounded border border-slate-800 text-xs text-slate-400 hidden sm:block">
            <p className="mb-1"><strong>Estado:</strong> En línea</p>
            <p className="mb-1"><strong>Gemini Live:</strong> Activo</p>
            <p><strong>Colmena:</strong> Conectada</p>
        </div>
      </div>

      {/* Main Content Area */}
      {/* Mobile: Hide if no node selected. Desktop: Always show (width controlled) */}
      <div className={`
        h-full p-4 relative flex-col
        ${selectedNode ? 'flex w-full md:flex-1' : 'hidden md:flex md:flex-1'}
      `}>
        {selectedNode ? (
          <div className="flex flex-col h-full gap-4">
            {/* Toolbar */}
            <div className="flex flex-wrap justify-between items-center bg-slate-900 p-2 rounded-lg border border-slate-800 gap-2">
                <div className="flex gap-2 items-center">
                    {/* Back Button (Mobile Only) */}
                    <button 
                        onClick={() => setSelectedNode(null)}
                        className="md:hidden p-2 text-slate-400 hover:text-white bg-slate-800 rounded-full border border-slate-700"
                    >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                    </button>

                    <button 
                        onClick={() => setActiveTab('chat')}
                        className={`px-3 py-2 rounded text-sm font-medium transition-colors ${activeTab === 'chat' ? 'bg-blue-600 text-white' : 'hover:bg-slate-800 text-slate-400'}`}
                    >
                        Chat
                    </button>
                    <button 
                        onClick={() => setActiveTab('settings')}
                        className={`px-3 py-2 rounded text-sm font-medium transition-colors ${activeTab === 'settings' ? 'bg-blue-600 text-white' : 'hover:bg-slate-800 text-slate-400'}`}
                    >
                        Config.
                    </button>
                </div>
                <button 
                    onClick={() => setIsLiveMode(true)}
                    className="flex items-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-bold rounded animate-pulse hover:animate-none transition-all ml-auto"
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
                    <span className="hidden sm:inline">Llamada</span> Live
                </button>
            </div>

            {/* Workspace */}
            <div className="flex-1 overflow-hidden relative">
                {activeTab === 'chat' && chatSessions[selectedNode.id] && (
                    <ChatInterface 
                        node={selectedNode}
                        messages={chatSessions[selectedNode.id].messages}
                        setMessages={(msgs) => {
                            if (typeof msgs === 'function') {
                                updateSessionMessages(selectedNode.id, msgs(chatSessions[selectedNode.id].messages));
                            } else {
                                updateSessionMessages(selectedNode.id, msgs);
                            }
                        }}
                        hiveMemory={getHiveMemory(selectedNode.id)}
                    />
                )}
                {activeTab === 'settings' && (
                    <CloneSettings node={selectedNode} onUpdate={handleUpdateNode} />
                )}
            </div>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-slate-600 p-8 text-center">
             <div className="w-24 h-24 mb-4 rounded-full border-4 border-slate-700 flex items-center justify-center bg-slate-800">
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
             </div>
             <p className="text-xl font-medium text-slate-500">Selecciona un clon del árbol para comenzar</p>
             <p className="text-sm text-slate-600 mt-2">En dispositivos móviles, usa la vista de árbol.</p>
          </div>
        )}

        {/* Live Overlay */}
        {isLiveMode && selectedNode && (
            <LiveSession node={selectedNode} onClose={() => setIsLiveMode(false)} />
        )}

        {/* Add Node Modal */}
        {showAddModal && (
            <div className="absolute inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
                <div className="bg-slate-800 border border-slate-600 rounded-lg shadow-2xl w-full max-w-md p-6">
                    <h2 className="text-xl font-bold text-white mb-4">Agregar Nuevo Clon</h2>
                    <p className="text-slate-400 text-sm mb-4">Agregando subordinado a: <strong className="text-white">{selectedNode?.name}</strong></p>
                    
                    <div className="space-y-4">
                        <div>
                            <label className="block text-xs uppercase text-slate-500 font-bold mb-1">Nombre</label>
                            <input 
                                type="text" 
                                value={newNodeName}
                                onChange={(e) => setNewNodeName(e.target.value)}
                                className="w-full bg-slate-900 border border-slate-600 text-white rounded px-3 py-2 focus:outline-none focus:border-blue-500"
                                placeholder="Ej. Clon Unidad 200"
                            />
                        </div>
                        <div>
                            <label className="block text-xs uppercase text-slate-500 font-bold mb-1">Rol</label>
                            <input 
                                type="text" 
                                value={newNodeRole}
                                onChange={(e) => setNewNodeRole(e.target.value)}
                                className="w-full bg-slate-900 border border-slate-600 text-white rounded px-3 py-2 focus:outline-none focus:border-blue-500"
                                placeholder="Ej. Especialista en Datos"
                            />
                        </div>
                        <div>
                            <label className="block text-xs uppercase text-slate-500 font-bold mb-1">Nivel (Tier)</label>
                            <select 
                                value={newNodeTier}
                                onChange={(e) => setNewNodeTier(e.target.value as CloneTier)}
                                className="w-full bg-slate-900 border border-slate-600 text-white rounded px-3 py-2 focus:outline-none focus:border-blue-500"
                            >
                                <option value={CloneTier.ASSOCIATE}>Asociado (Intermedio)</option>
                                <option value={CloneTier.ASSISTANT}>Asistente (Básico)</option>
                            </select>
                        </div>
                    </div>

                    <div className="mt-6 flex justify-end gap-2">
                        <button 
                            onClick={() => setShowAddModal(false)}
                            className="px-4 py-2 rounded text-slate-300 hover:bg-slate-700 transition-colors"
                        >
                            Cancelar
                        </button>
                        <button 
                            onClick={handleAddNode}
                            disabled={!newNodeName || !newNodeRole}
                            className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 transition-colors font-medium disabled:opacity-50"
                        >
                            Crear Clon
                        </button>
                    </div>
                </div>
            </div>
        )}

        {/* Delete Confirmation Modal */}
        {showDeleteModal && nodeToDelete && (
            <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
                <div className="bg-slate-900 border border-red-900/50 rounded-lg shadow-2xl w-full max-w-sm p-6 relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-1 bg-red-600"></div>
                    <h2 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                        <svg className="w-6 h-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                        Confirmar Eliminación
                    </h2>
                    <p className="text-slate-300 text-sm mb-4">
                        ¿Estás seguro de que deseas eliminar a <strong className="text-white">{nodeToDelete.name}</strong>?
                    </p>
                    <div className="bg-red-900/20 border border-red-900/50 rounded p-3 mb-6">
                        <p className="text-red-200 text-xs">
                            <strong>ADVERTENCIA:</strong> Esta acción es irreversible. Se eliminará este clon y <u>todos sus subordinados</u> del árbol jerárquico.
                        </p>
                    </div>
                    
                    <div className="flex justify-end gap-2">
                        <button 
                            onClick={() => setShowDeleteModal(false)}
                            className="px-4 py-2 rounded text-slate-300 hover:bg-slate-800 transition-colors text-sm"
                        >
                            Cancelar
                        </button>
                        <button 
                            onClick={handleConfirmDelete}
                            className="px-4 py-2 rounded bg-red-600 text-white hover:bg-red-700 transition-colors font-bold text-sm shadow-lg shadow-red-900/20"
                        >
                            Sí, Eliminar Clon
                        </button>
                    </div>
                </div>
            </div>
        )}

      </div>
    </div>
  );
}

export default App;