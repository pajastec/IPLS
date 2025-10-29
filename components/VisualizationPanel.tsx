import React, { useMemo, useState, useEffect, useRef } from 'react';
import { Layer, AnimatedPath, Connections, NegativeConstraint, ConnectionProperties } from '../types';
import { Link, Ban, X } from 'lucide-react';

type InteractionMode = 'connect' | 'forbid';

interface VisualizationPanelProps {
  layers: Layer[];
  animatedPath: AnimatedPath | null;
  connections: Connections;
  constraints: NegativeConstraint[];
  onConnectionToggle: (fromId: string, toId: string) => void;
  onConnectionUpdate: (fromId: string, toId: string, props: Partial<ConnectionProperties>) => void;
  onConstraintToggle: (sourceId: string, forbiddenId: string) => void;
}

interface NodeData {
  x: number;
  y: number;
  id: string;
  name: string;
  layerIndex: number;
}

const PADDING = 50;
const NODE_RADIUS = 15;
const LAYER_WIDTH = 150;


const ConnectionEditModal: React.FC<{
    connection: { from: string; to: string; props: ConnectionProperties };
    namesMap: Map<string, string>;
    position: { x: number; y: number };
    onUpdate: (props: Partial<ConnectionProperties>) => void;
    onClose: () => void;
}> = ({ connection, namesMap, position, onUpdate, onClose }) => {
    const [weight, setWeight] = useState(connection.props.weight);
    const [scrap, setScrap] = useState(connection.props.scrapProbability);
    const modalRef = useRef<HTMLDivElement>(null);

    const fromName = namesMap.get(connection.from) || connection.from;
    const toName = namesMap.get(connection.to) || connection.to;

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
                onClose();
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [onClose]);

    const handleWeightChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newWeight = parseFloat(e.target.value);
        if (!isNaN(newWeight) && newWeight >= 0) {
            setWeight(newWeight);
            onUpdate({ weight: newWeight });
        }
    }
    
    const handleScrapChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newScrap = parseFloat(e.target.value) / 100;
        if (!isNaN(newScrap) && newScrap >= 0 && newScrap <= 1) {
            setScrap(newScrap);
            onUpdate({ scrapProbability: newScrap });
        }
    }

    return (
        <div 
            ref={modalRef}
            className="absolute z-20 bg-gray-800 border border-cyan-500 rounded-lg shadow-xl p-4 space-y-3 text-sm"
            style={{ left: position.x, top: position.y, transform: 'translate(-50%, -50%)' }}
            onClick={e => e.stopPropagation()}
        >
            <div className="flex justify-between items-center">
                <h4 className="font-bold text-cyan-400">Edit Path: {fromName} → {toName}</h4>
                <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700"><X size={16} /></button>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Path Weight</label>
              <input 
                type="number"
                value={weight}
                onChange={handleWeightChange}
                min="0"
                step="0.1"
                className="w-full bg-gray-900 border border-gray-600 rounded-md py-1 px-2 text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Path Scrap Probability</label>
              <div className="relative">
                 <input 
                    type="number"
                    value={(scrap * 100).toFixed(1)}
                    onChange={handleScrapChange}
                    min="0"
                    max="100"
                    step="0.1"
                    className="w-full bg-gray-900 border border-gray-600 rounded-md py-1 px-2 text-white pr-6"
                  />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 text-sm">%</span>
              </div>
            </div>
        </div>
    );
};


export const VisualizationPanel: React.FC<VisualizationPanelProps> = ({ 
    layers, animatedPath, connections, constraints, onConnectionToggle, onConnectionUpdate, onConstraintToggle 
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [multiConnectSourceId, setMultiConnectSourceId] = useState<string | null>(null);
  const [mode, setMode] = useState<InteractionMode>('connect');
  const [editingConnection, setEditingConnection] = useState<{ from: string, to: string } | null>(null);


  const { nodes, width, height, namesMap } = useMemo<{
    nodes: { [key: string]: NodeData };
    width: number;
    height: number;
    namesMap: Map<string, string>;
  }>(() => {
    const calculatedNodes: { [key: string]: NodeData } = {};
    const map = new Map<string, string>();
    if (layers.length === 0) return { nodes: {}, width: PADDING * 2, height: PADDING * 2, namesMap: map };

    const w = PADDING * 2 + Math.max(0, (layers.length - 1)) * LAYER_WIDTH;
    const maxMachines = Math.max(1, ...layers.map(l => l.machines.length));
    const h = PADDING * 2 + Math.max(0, (maxMachines - 1) * 60);

    layers.forEach((layer, i) => {
      const x = PADDING + i * LAYER_WIDTH;
      const layerHeightArea = h - PADDING * 2;
      const verticalCenter = PADDING + layerHeightArea / 2;

      layer.machines.forEach((machine, j) => {
        const y = layer.machines.length === 1 
          ? verticalCenter
          : PADDING + (j * (layerHeightArea / (layer.machines.length - 1)));
        calculatedNodes[machine.id] = { x, y, id: machine.id, name: machine.name, layerIndex: i };
        map.set(machine.id, machine.name);
      });
    });
    return { nodes: calculatedNodes, width: w, height: h, namesMap: map };
  }, [layers]);
  
  const activeLinks = useMemo(() => {
    const links: { source: string; target: string; }[] = [];
    for (const sourceId in connections) {
        if (connections[sourceId]) {
            Object.keys(connections[sourceId]).forEach(targetId => {
                if(nodes[sourceId] && nodes[targetId]) {
                    links.push({ source: sourceId, target: targetId });
                }
            });
        }
    }
    return links;
  }, [connections, nodes]);
  
  const pathArray: string[] = useMemo(() => {
    if (!animatedPath) return [];
    const layerOrder = layers.map(l => l.id);
    return Object.entries(animatedPath.path)
        .sort(([layerA], [layerB]) => layerOrder.indexOf(layerA) - layerOrder.indexOf(layerB))
        .map(([, machineId]) => machineId);
  }, [animatedPath, layers]);


  const animatedElements = useMemo(() => {
    if (!animatedPath || pathArray.length === 0) return { pathLinks: new Set<string>(), pathNodes: new Set<string>() };
    const pathLinks = new Set<string>();
    const pathNodes = new Set<string>();
    if (pathArray.length > 0) {
        pathNodes.add(pathArray[0]);
    }
    for(let i = 0; i < animatedPath.step && i < pathArray.length - 1; i++){
        pathLinks.add(`${pathArray[i]}-${pathArray[i+1]}`);
        pathNodes.add(pathArray[i+1]);
    }
    return { pathLinks, pathNodes };
  }, [animatedPath, pathArray]);

  const handleNodeClick = (nodeId: string) => {
    setEditingConnection(null); // Close modal if open
    const clickedNode = nodes[nodeId];

    if (multiConnectSourceId) {
        if (multiConnectSourceId === nodeId) {
            setMultiConnectSourceId(null); // Deactivate multi-connect
            return;
        }
        const sourceNode = nodes[multiConnectSourceId];
        if (sourceNode.layerIndex < clickedNode.layerIndex) {
            if (mode === 'connect') {
                onConnectionToggle(multiConnectSourceId, nodeId);
            } else {
                onConstraintToggle(multiConnectSourceId, nodeId);
            }
        }
        return; // Keep multi-connect active
    }
    
    if (selectedNodeId === nodeId) {
      setSelectedNodeId(null);
      return;
    }
    
    if (!selectedNodeId) {
      setSelectedNodeId(nodeId);
    } else {
      const sourceNode = nodes[selectedNodeId];
      if (sourceNode.layerIndex < clickedNode.layerIndex) {
        if (mode === 'connect') {
          onConnectionToggle(selectedNodeId, nodeId);
        } else {
          onConstraintToggle(selectedNodeId, nodeId);
        }
      }
      setSelectedNodeId(null);
    }
  };

  const handleNodeDoubleClick = (nodeId: string) => {
    setEditingConnection(null);
    setSelectedNodeId(null);
    setMultiConnectSourceId(nodeId);
  };
  
  const handleBackgroundClick = () => {
    setSelectedNodeId(null);
    setMultiConnectSourceId(null);
    setEditingConnection(null);
  };

  const instructionText = useMemo(() => {
    if (editingConnection) {
        return `Editing path properties. Click outside the modal to close.`
    }
    const multiSourceName = multiConnectSourceId ? namesMap.get(multiConnectSourceId) : '';
    if (multiConnectSourceId && multiSourceName) {
        return `Multi-connect from ${multiSourceName}. Click target nodes to toggle paths. Click ${multiSourceName} or background to exit.`;
    }
    const selectedName = selectedNodeId ? namesMap.get(selectedNodeId) : '';
    if (selectedNodeId && selectedName) {
        return `Selected ${selectedName}. Click another node to ${mode === 'connect' ? 'connect/disconnect' : 'forbid/unforbid'} the path.`;
    }
    return `Click a node to select. Click a path to edit it. Double-click a node to multi-connect.`;
  }, [selectedNodeId, mode, multiConnectSourceId, namesMap, editingConnection]);


  return (
    <div className="w-full h-full overflow-auto relative">
        {editingConnection && connections[editingConnection.from]?.[editingConnection.to] && (
            <ConnectionEditModal
                connection={{ 
                    from: editingConnection.from, 
                    to: editingConnection.to, 
                    props: connections[editingConnection.from][editingConnection.to] 
                }}
                namesMap={namesMap}
                position={{
                    x: (nodes[editingConnection.from].x + nodes[editingConnection.to].x) / 2,
                    y: (nodes[editingConnection.from].y + nodes[editingConnection.to].y) / 2,
                }}
                onUpdate={(props) => onConnectionUpdate(editingConnection.from, editingConnection.to, props)}
                onClose={() => setEditingConnection(null)}
            />
        )}
        <div className="absolute top-0 right-0 z-10 p-1 bg-gray-900/50 rounded-bl-lg flex gap-1">
            <button onClick={() => setMode('connect')} className={`p-2 rounded-md transition-colors ${mode === 'connect' ? 'bg-cyan-600 text-white' : 'bg-gray-700 hover:bg-gray-600'}`}>
                <Link size={16} />
            </button>
            <button onClick={() => setMode('forbid')} className={`p-2 rounded-md transition-colors ${mode === 'forbid' ? 'bg-red-600 text-white' : 'bg-gray-700 hover:bg-gray-600'}`}>
                <Ban size={16} />
            </button>
        </div>
        <svg width={width} height={height} className="min-w-full min-h-full">
            <rect width="100%" height="100%" fill="transparent" onClick={handleBackgroundClick} />
            
            <text x={width/2} y={height - 10} textAnchor="middle" className="fill-gray-500 text-sm font-sans pointer-events-none">
                {instructionText}
            </text>

            {/* Render Constraints */}
            {constraints.map(({ sourceId, forbiddenId, id }) => {
                const sourceNode = nodes[sourceId];
                const targetNode = nodes[forbiddenId];
                if (!sourceNode || !targetNode) return null;
                return (
                     <line
                        key={id}
                        x1={sourceNode.x}
                        y1={sourceNode.y}
                        x2={targetNode.x}
                        y2={targetNode.y}
                        className="stroke-current text-red-500 stroke-1 pointer-events-none"
                        strokeDasharray="5 5"
                    />
                );
            })}

            {/* Render Active Links */}
            {activeLinks.map(({ source, target }) => {
                const sourceNode = nodes[source];
                const targetNode = nodes[target];
                const isAnimated = animatedElements.pathLinks.has(`${source}-${target}`);
                const isEditing = editingConnection?.from === source && editingConnection?.to === target;
                
                return (
                    <g key={`${source}-${target}`} onClick={(e) => { e.stopPropagation(); setEditingConnection({ from: source, to: target }); }} className="cursor-pointer">
                        <line
                            x1={sourceNode.x} y1={sourceNode.y}
                            x2={targetNode.x} y2={targetNode.y}
                            className={`stroke-current transition-all duration-300 ${
                                isAnimated ? (animatedPath?.isScrap ? 'text-red-400 stroke-2' : 'text-green-400 stroke-2') :
                                isEditing ? 'text-yellow-400 stroke-2' :
                                'text-gray-500 stroke-1'
                            }`}
                        />
                         <line // Invisible line for easier clicking
                            x1={sourceNode.x} y1={sourceNode.y}
                            x2={targetNode.x} y2={targetNode.y}
                            className="stroke-transparent"
                            strokeWidth="10"
                        />
                    </g>
                );
            })}

            {/* Render Nodes */}
            {/* Fix: Explicitly type `node` as `NodeData` to help TypeScript infer its properties correctly. */}
            {Object.values(nodes).map((node: NodeData) => {
            const isAnimated = animatedElements.pathNodes.has(node.id);
            const isSelected = node.id === selectedNodeId;
            const isMultiConnectSource = node.id === multiConnectSourceId;
            const sourceOfSelection = nodes[selectedNodeId] || nodes[multiConnectSourceId];
            const isPotentialTarget = sourceOfSelection && sourceOfSelection.layerIndex < node.layerIndex;

            return (
                <g 
                    key={node.id} 
                    transform={`translate(${node.x},${node.y})`}
                    onClick={(e) => { e.stopPropagation(); handleNodeClick(node.id); }}
                    onDoubleClick={(e) => {e.stopPropagation(); handleNodeDoubleClick(node.id); }}
                    className="cursor-pointer group"
                >
                <circle
                    cx="0"
                    cy="0"
                    r={NODE_RADIUS}
                    className={`stroke-2 transition-all duration-300 group-hover:stroke-cyan-400
                        ${isAnimated 
                            ? (animatedPath?.isScrap ? 'fill-red-500/30 stroke-red-400' : 'fill-cyan-500/30 stroke-cyan-400')
                            : 'fill-gray-700 stroke-gray-500'
                        }
                        ${isSelected ? '!stroke-yellow-400' : ''}
                        ${isMultiConnectSource ? 'stroke-orange-400 animate-pulse' : ''}
                        ${isPotentialTarget ? 'stroke-cyan-400' : ''}
                    `}
                />
                {(isSelected || isMultiConnectSource) && <circle cx="0" cy="0" r={NODE_RADIUS + 4} className={`fill-none stroke-2 ${isSelected ? 'stroke-yellow-400' : ''} ${isMultiConnectSource ? 'stroke-orange-400' : ''}`} />}
                <text
                    textAnchor="middle"
                    dy=".3em"
                    className={`fill-current text-xs font-mono transition-colors duration-300 pointer-events-none ${isAnimated || isSelected || isMultiConnectSource ? 'text-white' : 'text-gray-400'}`}
                >
                    {node.name}
                </text>
                </g>
            );
            })}
        </svg>
    </div>
  );
};