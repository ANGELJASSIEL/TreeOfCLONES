import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { CloneNode, CloneTier } from '../types';

interface TreeVisualizationProps {
  data: CloneNode[];
  onSelectNode: (node: CloneNode) => void;
  onUpdateNode: (node: CloneNode) => void;
  onDeleteNode: (node: CloneNode) => void;
  selectedNodeId: string | null;
}

const TreeVisualization: React.FC<TreeVisualizationProps> = ({ data, onSelectNode, onUpdateNode, onDeleteNode, selectedNodeId }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  // State for the "Quick Edit" Modal
  const [editingNode, setEditingNode] = useState<CloneNode | null>(null);
  const [editPrompt, setEditPrompt] = useState('');

  // Update logic for modal
  const handleSavePrompt = () => {
    if (editingNode) {
      onUpdateNode({ ...editingNode, systemInstruction: editPrompt });
      setEditingNode(null);
    }
  };

  useEffect(() => {
    if (!data || data.length === 0 || !svgRef.current || !containerRef.current) return;

    const renderTree = () => {
        if (!containerRef.current || !svgRef.current) return;
        
        const width = containerRef.current.clientWidth;
        const height = containerRef.current.clientHeight;

        if (width === 0 || height === 0) return;

        // Flatten hierarchy for Force Graph
        const root = d3.hierarchy(data[0]);
        const nodes = root.descendants() as any[];
        const links = root.links() as any[];

        // Clear previous
        d3.select(svgRef.current).selectAll("*").remove();

        const svg = d3.select(svgRef.current)
          .attr("width", width)
          .attr("height", height)
          .attr("viewBox", [0, 0, width, height]);

        // Force Simulation
        const simulation = d3.forceSimulation(nodes)
          .force("link", d3.forceLink(links).id((d: any) => d.data.id).distance(80).strength(1))
          .force("charge", d3.forceManyBody().strength(-800))
          .force("center", d3.forceCenter(width / 2, height / 2))
          .force("y", d3.forceY((d: any) => {
             // Vertical stratification by tier
             if (d.data.tier === CloneTier.ORIGINAL) return height * 0.2;
             if (d.data.tier === CloneTier.ASSOCIATE) return height * 0.5;
             return height * 0.8;
          }).strength(0.5));

        // Draw Links
        const link = svg.append("g")
          .attr("stroke", "#475569")
          .attr("stroke-opacity", 0.6)
          .selectAll("line")
          .data(links)
          .join("line")
          .attr("stroke-width", 2);

        // Draw Nodes Group
        const node = svg.append("g")
          .selectAll("g")
          .data(nodes)
          .join("g")
          .call(d3.drag<any, any>() // Add Drag behavior
              .on("start", dragstarted)
              .on("drag", dragged)
              .on("end", dragended));

        // 1. Background Circle (Color Fill)
        node.append("circle")
          .attr("r", 28)
          .attr("fill", (d) => {
            switch(d.data.tier) {
                case CloneTier.ORIGINAL: return "#ef4444"; // Red 500
                case CloneTier.ASSOCIATE: return "#f59e0b"; // Amber 500
                case CloneTier.ASSISTANT: return "#10b981"; // Emerald 500
                default: return "#94a3b8";
            }
          })
          .attr("stroke", "none");

        // 2. ClipPath for Avatar
        node.append("clipPath")
          .attr("id", (d) => `clip-${d.data.id}`)
          .append("circle")
          .attr("r", 28);

        // 3. Avatar Image
        node.append("image")
          .attr("href", (d) => d.data.avatarUrl || "")
          .attr("x", -28)
          .attr("y", -28)
          .attr("width", 56)
          .attr("height", 56)
          .attr("preserveAspectRatio", "xMidYMid slice")
          .attr("clip-path", (d) => `url(#clip-${d.data.id})`)
          .style("display", (d) => d.data.avatarUrl ? "block" : "none")
          .style("pointer-events", "none"); 

        // 4. Initials Text (Hidden if avatar exists)
        node.append("text")
          .attr("dy", ".35em")
          .attr("text-anchor", "middle")
          .text((d) => {
            const names = d.data.name.split(' ');
            return names.length > 1 ? names[0][0] + names[1][0] : names[0][0];
          })
          .attr("fill", "white")
          .attr("font-weight", "bold")
          .attr("pointer-events", "none")
          .style("font-size", "14px")
          .style("display", (d) => d.data.avatarUrl ? "none" : "block");

        // 5. Foreground Border Circle (Handles interaction and selection stroke)
        node.append("circle")
          .attr("r", 28)
          .attr("fill", "transparent")
          .attr("stroke", "#1e293b")
          .attr("stroke-width", 2)
          .attr("class", "node-border cursor-move shadow-lg")
          .on("click", (event, d) => {
             onSelectNode(d.data);
          });

        // Action Buttons Container (Edit Prompt + Delete)
        node.append("foreignObject")
          .attr("width", 54) 
          .attr("height", 24)
          .attr("x", 12)
          .attr("y", -35)
          .style("overflow", "visible")
          .html((d) => {
            const isOriginal = d.data.tier === CloneTier.ORIGINAL;
            return `
            <div class="flex gap-1 justify-end">
                <button id="btn-edit-${d.data.id}" class="bg-slate-700 hover:bg-blue-600 text-white rounded-full p-1 shadow-md border border-slate-500 transition-colors flex items-center justify-center w-6 h-6" title="Editar Prompt">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-3 h-3">
                    <path stroke-linecap="round" stroke-linejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Zm0 0L19.5 7.125" />
                </svg>
                </button>
                ${!isOriginal ? `
                <button id="btn-del-${d.data.id}" class="bg-slate-700 hover:bg-red-600 text-white rounded-full p-1 shadow-md border border-slate-500 transition-colors flex items-center justify-center w-6 h-6" title="Eliminar Clon">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-3 h-3">
                        <path stroke-linecap="round" stroke-linejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                    </svg>
                </button>
                ` : ''}
            </div>
          `;
          })
          .each(function(d: any) {
             const el = d3.select(this);
             el.select(`#btn-edit-${d.data.id}`).on("click", (event) => {
                event.stopPropagation();
                setEditPrompt(d.data.systemInstruction);
                setEditingNode(d.data);
             });

             if (d.data.tier !== CloneTier.ORIGINAL) {
                 el.select(`#btn-del-${d.data.id}`).on("click", (event) => {
                    event.stopPropagation();
                    onDeleteNode(d.data);
                 });
             }
          });

        // Labels
        node.append("text")
          .attr("dy", 45)
          .attr("text-anchor", "middle")
          .text((d) => d.data.role)
          .attr("fill", "#cbd5e1")
          .attr("font-size", "11px")
          .attr("pointer-events", "none")
          .style("text-shadow", "0px 1px 2px #000");

        // Simulation Tick
        simulation.on("tick", () => {
          link
            .attr("x1", (d: any) => d.source.x)
            .attr("y1", (d: any) => d.source.y)
            .attr("x2", (d: any) => d.target.x)
            .attr("y2", (d: any) => d.target.y);

          node
            .attr("transform", (d: any) => `translate(${d.x},${d.y})`);
        });
        
        // Drag Functions
        function dragstarted(event: any, d: any) {
          if (!event.active) simulation.alphaTarget(0.3).restart();
          d.fx = d.x;
          d.fy = d.y;
          onSelectNode(d.data);
        }

        function dragged(event: any, d: any) {
          d.fx = event.x;
          d.fy = event.y;
        }

        function dragended(event: any, d: any) {
          if (!event.active) simulation.alphaTarget(0);
          d.fx = null;
          d.fy = null;
        }
    };

    // Initial render
    renderTree();

    // Resize Observer to handle container resizing reliably
    const resizeObserver = new ResizeObserver(() => {
        renderTree();
    });
    
    if (containerRef.current) {
        resizeObserver.observe(containerRef.current);
    }

    return () => {
        resizeObserver.disconnect();
    };

  }, [data]); // Re-render when data structure changes

  // Effect to update selection styling
  useEffect(() => {
     if (!svgRef.current) return;
     const svg = d3.select(svgRef.current);
     svg.selectAll(".node-border").attr("stroke", "#1e293b").attr("stroke-width", 2);
     if (selectedNodeId) {
         svg.selectAll(".node-border")
            .filter((d: any) => d.data.id === selectedNodeId)
            .attr("stroke", "#3b82f6")
            .attr("stroke-width", 4);
     }
  }, [selectedNodeId]);

  return (
    <div ref={containerRef} className="w-full h-full bg-slate-800 rounded-lg overflow-hidden relative shadow-inner">
       <svg ref={svgRef} className="w-full h-full cursor-grab active:cursor-grabbing"></svg>
       
       {/* Legend */}
       <div className="absolute top-4 left-4 text-slate-400 text-sm pointer-events-none select-none bg-slate-900/50 p-2 rounded backdrop-blur-sm">
         <div className="flex items-center gap-2 mb-1"><div className="w-3 h-3 rounded-full bg-red-500"></div> Original (Pensamiento)</div>
         <div className="flex items-center gap-2 mb-1"><div className="w-3 h-3 rounded-full bg-amber-500"></div> Asociado</div>
         <div className="flex items-center gap-2 mb-1"><div className="w-3 h-3 rounded-full bg-emerald-500"></div> Asistente</div>
         <div className="mt-2 text-xs opacity-70">Arrastra para mover. Clic en lápiz para editar.</div>
       </div>

       {/* Quick Edit Modal */}
       {editingNode && (
         <div className="absolute inset-0 z-10 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-slate-800 border border-slate-600 rounded-lg shadow-2xl w-full max-w-lg flex flex-col max-h-[90%]">
                <div className="p-4 border-b border-slate-700 flex justify-between items-center bg-slate-900/50">
                    <h3 className="font-bold text-white">Edición Rápida: {editingNode.name}</h3>
                    <button onClick={() => setEditingNode(null)} className="text-slate-400 hover:text-white">
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>
                <div className="p-4 flex-1 overflow-y-auto">
                    <label className="block text-xs uppercase text-slate-500 font-bold mb-2">Instrucción del Sistema / Prompt</label>
                    <textarea 
                        value={editPrompt}
                        onChange={(e) => setEditPrompt(e.target.value)}
                        className="w-full h-64 bg-slate-900 border border-slate-600 text-slate-200 text-sm p-3 rounded focus:border-blue-500 focus:outline-none font-mono"
                        placeholder="Escribe las instrucciones aquí..."
                    ></textarea>
                </div>
                <div className="p-4 border-t border-slate-700 bg-slate-900/50 flex justify-end gap-2">
                    <button 
                        onClick={() => setEditingNode(null)}
                        className="px-4 py-2 rounded text-slate-300 hover:bg-slate-700 transition-colors"
                    >
                        Cancelar
                    </button>
                    <button 
                        onClick={handleSavePrompt}
                        className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 transition-colors font-medium shadow-lg"
                    >
                        Guardar Prompt
                    </button>
                </div>
            </div>
         </div>
       )}
    </div>
  );
};

export default TreeVisualization;