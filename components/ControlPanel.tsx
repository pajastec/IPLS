import React, { useState, useCallback, KeyboardEvent } from 'react';
import { Layer, Machine, AnimatedPath, Connections, NegativeConstraint } from '../types';
import { runSingleSimulation, mulberry32 } from '../utils/simulation';
import { Sliders, Play, Bot, Plus, Minus, Trash2, Layers, Ban, RefreshCw } from 'lucide-react';
import { ResizableBox } from './ResizableBox';

interface EditableNameProps {
    id: string;
    initialName: string;
    onRename: (id: string, newName: string) => void;
    className?: string;
}

const EditableName: React.FC<EditableNameProps> = ({ id, initialName, onRename, className }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [name, setName] = useState(initialName);

    const handleBlur = () => {
        if (name.trim() && name !== initialName) {
            onRename(id, name.trim());
        } else {
            setName(initialName);
        }
        setIsEditing(false);
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            e.currentTarget.blur();
        } else if (e.key === 'Escape') {
            setName(initialName);
            setIsEditing(false);
        }
    };
    
    // Sync with external changes
    React.useEffect(() => {
      setName(initialName);
    }, [initialName]);
    
    if (isEditing) {
        return (
            <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={handleBlur}
                onKeyDown={handleKeyDown}
                autoFocus
                className={`bg-gray-900 border border-cyan-500 rounded-md py-0 px-1 text-white w-full ${className}`}
            />
        );
    }

    return (
        <span onClick={() => setIsEditing(true)} className={`cursor-pointer hover:bg-gray-600 rounded-md px-1 ${className}`}>
            {initialName}
        </span>
    );
};


interface ControlPanelProps {
  layers: Layer[];
  onLayersChange: (layers: Layer[]) => void;
  onRunSimulation: (productCount: number, seed: number) => void;
  isSimulating: boolean;
  setAnimatedPath: React.Dispatch<React.SetStateAction<AnimatedPath | null>>;
  connections: Connections;
  constraints: NegativeConstraint[];
  onRemoveConstraint: (constraintId: string) => void;
  onRename: (id: string, newName: string) => void;
  namesMap: Map<string, string>;
  productCount: number;
  onProductCountChange: (count: number) => void;
  seed: number;
  onSeedChange: (seed: number) => void;
  boxHeights: { [key: string]: number };
  onBoxHeightChange: (layerId: string, newHeight: number) => void;
  simulationResultsCount: number;
  productIdToAnimate: string;
  onProductIdToAnimateChange: (id: string) => void;
  onAnimateProductById: (id: string) => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({ 
  layers, 
  onLayersChange, 
  onRunSimulation, 
  isSimulating, 
  setAnimatedPath, 
  connections, 
  constraints,
  onRemoveConstraint,
  onRename,
  namesMap,
  productCount,
  onProductCountChange,
  seed,
  onSeedChange,
  boxHeights,
  onBoxHeightChange,
  simulationResultsCount,
  productIdToAnimate,
  onProductIdToAnimateChange,
  onAnimateProductById
}) => {

  const handleMachineCountChange = useCallback((layerIndex: number, newCount: number) => {
    const newLayers = JSON.parse(JSON.stringify(layers));
    const layer = newLayers[layerIndex];
    const currentCount = layer.machines.length;
    
    if (newCount > currentCount) {
      for (let i = currentCount; i < newCount; i++) {
        layer.machines.push({
          id: `machine_${layerIndex}_${i}`,
          name: `${layer.name}${i + 1}`,
          layerId: layer.id,
          index: i,
          scrapProbability: 0
        });
      }
    } else {
      layer.machines.splice(newCount);
    }
    
    onLayersChange(newLayers);
  }, [layers, onLayersChange]);

  const handleMachinePropChange = useCallback((layerIndex: number, machineIndex: number, prop: keyof Machine, value: number) => {
    const newLayers = JSON.parse(JSON.stringify(layers));
    if (!isNaN(value)) {
        (newLayers[layerIndex].machines[machineIndex] as any)[prop] = value;
        onLayersChange(newLayers);
    }
  }, [layers, onLayersChange]);

  const runAnimatedSimulation = useCallback(() => {
    const prng = mulberry32(seed);
    const result = runSingleSimulation(layers, connections, constraints, 1, prng);
    setAnimatedPath({ path: result.path, isScrap: result.isScrap, step: 0 });
  }, [layers, connections, constraints, setAnimatedPath, seed]);

  const addLayer = useCallback(() => {
    const newLayers = JSON.parse(JSON.stringify(layers));
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const newLayerIndex = newLayers.length;
    const newLayerName = alphabet.split('').find(letter => !layers.some(l => l.name === letter)) || `Layer${newLayerIndex + 1}`;
    const newLayerId = `layer_${Date.now()}`;
    
    newLayers.push({
      id: newLayerId,
      name: newLayerName,
      machines: [{
        id: `machine_${newLayerIndex}_0`,
        name: `${newLayerName}1`,
        layerId: newLayerId,
        index: 0,
        scrapProbability: 0,
      }]
    });
    onLayersChange(newLayers);
  }, [layers, onLayersChange]);

  const removeLayer = useCallback((layerIndex: number) => {
    const newLayers = layers.filter((_, index) => index !== layerIndex);
    onLayersChange(newLayers);
  }, [layers, onLayersChange]);

  const handleRandomizeSeed = () => {
    onSeedChange(Math.floor(Math.random() * 1000000));
  };


  return (
    <div className="bg-gray-800 rounded-lg shadow-inner p-4 h-full flex flex-col space-y-6">
      <div className="flex-grow overflow-y-auto pr-2 space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-xl font-semibold text-cyan-300 flex items-center"><Sliders className="mr-2" />Configuration</h2>
          <button onClick={addLayer} className="flex items-center text-sm px-2 py-1 bg-green-600 hover:bg-green-500 rounded-md text-white transition-colors">
            <Layers size={16} className="mr-1" /> Add Layer
          </button>
        </div>
        
        {layers.map((layer, layerIndex) => (
          <div key={layer.id} className="bg-gray-700/50 p-3 rounded-md">
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-bold text-lg text-cyan-400">
                <EditableName id={layer.id} initialName={layer.name} onRename={onRename} />
              </h3>
              <div className="flex items-center space-x-2">
                 <button onClick={() => handleMachineCountChange(layerIndex, Math.max(1, layer.machines.length - 1))} className="p-1 rounded-full bg-orange-500 hover:bg-orange-400 text-white"><Minus size={16}/></button>
                 <span className="font-mono w-8 text-center">{layer.machines.length}</span>
                 <button onClick={() => handleMachineCountChange(layerIndex, layer.machines.length + 1)} className="p-1 rounded-full bg-blue-500 hover:bg-blue-400 text-white"><Plus size={16}/></button>
                 <button onClick={() => removeLayer(layerIndex)} className="p-1 rounded-full bg-red-600 hover:bg-red-500 text-white"><Trash2 size={16}/></button>
              </div>
            </div>
            
            <ResizableBox 
                height={boxHeights[layer.id] || 150} 
                onHeightChange={(newHeight) => onBoxHeightChange(layer.id, newHeight)}
                minHeight={80}
            >
                <div className="space-y-3 overflow-y-auto pr-1 h-full">
                  {layer.machines.map((machine, machineIndex) => (
                    <div key={machine.id} className="text-sm space-y-1">
                      <div className="font-semibold">
                        <EditableName id={machine.id} initialName={machine.name} onRename={onRename} />
                      </div>
                      <div>
                        <label className="text-xs text-gray-400">Scrap Probability</label>
                        <div className="flex items-center gap-2">
                          <input type="range" min="0" max="1" step="0.001" value={machine.scrapProbability}
                            onChange={(e) => handleMachinePropChange(layerIndex, machineIndex, 'scrapProbability', parseFloat(e.target.value))}
                            className="flex-shrink h-1 bg-gray-600 rounded-lg appearance-none cursor-pointer accent-red-500" />
                          <div className="relative w-24">
                            <input type="number" min="0" max="100" step="0.1" 
                              value={(machine.scrapProbability * 100).toFixed(1)}
                              onChange={(e) => handleMachinePropChange(layerIndex, machineIndex, 'scrapProbability', parseFloat(e.target.value) / 100)}
                              className="w-full bg-gray-900 border border-gray-600 rounded-md py-1 px-2 text-white text-sm pr-6" />
                            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 text-sm">%</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
            </ResizableBox>
          </div>
        ))}
      </div>
      
      <div className="flex-shrink-0 border-t border-gray-700 pt-4 space-y-4">
        <h2 className="text-xl font-semibold text-cyan-300 flex items-center"><Ban className="mr-2" />Path Constraints</h2>
          <div className="space-y-2 max-h-32 overflow-y-auto pr-1">
            {constraints.length === 0 && <p className="text-sm text-gray-400">No constraints defined. Use the visualization panel to add them.</p>}
            {constraints.map(c => (
              <div key={c.id} className="flex items-center justify-between bg-gray-700/50 p-2 rounded-md text-sm">
                <span>If <b className="text-cyan-400">{namesMap.get(c.sourceId) || c.sourceId}</b>, then no <b className="text-red-400">{namesMap.get(c.forbiddenId) || c.forbiddenId}</b></span>
                <button onClick={() => onRemoveConstraint(c.id)} className="p-1 rounded-full bg-red-600 hover:bg-red-500 text-white"><Trash2 size={14}/></button>
              </div>
            ))}
          </div>
      </div>

      <div className="flex-shrink-0 border-t border-gray-700 pt-4 space-y-4">
        <h2 className="text-xl font-semibold text-cyan-300 flex items-center"><Bot className="mr-2" />Simulation</h2>
        
        <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="productCount" className="block text-sm font-medium text-gray-300">Number of Products</label>
              <input
                type="number"
                id="productCount"
                value={productCount}
                onChange={(e) => onProductCountChange(parseInt(e.target.value, 10) || 0)}
                className="mt-1 block w-full bg-gray-900 border border-gray-600 rounded-md shadow-sm py-2 px-3 text-white focus:outline-none focus:ring-cyan-500 focus:border-cyan-500 sm:text-sm"
              />
            </div>
            <div>
              <label htmlFor="seed" className="block text-sm font-medium text-gray-300">Seed</label>
               <div className="mt-1 flex rounded-md shadow-sm">
                 <input
                    type="number"
                    id="seed"
                    value={seed}
                    onChange={(e) => onSeedChange(parseInt(e.target.value, 10) || 0)}
                    className="block w-full bg-gray-900 border border-gray-600 rounded-l-md py-2 px-3 text-white focus:outline-none focus:ring-cyan-500 focus:border-cyan-500 sm:text-sm"
                  />
                  <button onClick={handleRandomizeSeed} className="px-3 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded-r-md">
                    <RefreshCw size={16} />
                  </button>
               </div>
            </div>
        </div>


        <div className="flex flex-col space-y-2">
            <button onClick={() => onRunSimulation(productCount, seed)} disabled={isSimulating}
              className="w-full flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-cyan-600 hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-cyan-500 disabled:bg-gray-500 disabled:cursor-not-allowed transition-colors">
              <Play className="mr-2" />
              {isSimulating ? 'Simulating...' : `Run Bulk Simulation`}
            </button>
            <button onClick={runAnimatedSimulation} disabled={isSimulating}
              className="w-full flex items-center justify-center px-4 py-2 border border-cyan-500 text-sm font-medium rounded-md text-cyan-400 hover:bg-cyan-500 hover:text-white focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-cyan-500 disabled:opacity-50 transition-colors">
              Animate Random Product
            </button>
            {simulationResultsCount > 0 && (
              <div className="flex items-end gap-2 pt-2 border-t border-gray-700/50">
                <div className="flex-grow">
                  <label htmlFor="productIdAnimate" className="block text-sm font-medium text-gray-300">Product ID</label>
                  <input
                    type="number"
                    id="productIdAnimate"
                    value={productIdToAnimate}
                    onChange={(e) => onProductIdToAnimateChange(e.target.value)}
                    min="1"
                    max={productCount}
                    className="mt-1 block w-full bg-gray-900 border border-gray-600 rounded-md shadow-sm py-2 px-3 text-white focus:outline-none focus:ring-cyan-500 focus:border-cyan-500 sm:text-sm"
                  />
                </div>
                <button
                  onClick={() => onAnimateProductById(productIdToAnimate)}
                  disabled={isSimulating || !productIdToAnimate}
                  className="px-4 py-2 border border-cyan-500 text-sm font-medium rounded-md text-cyan-400 hover:bg-cyan-500 hover:text-white focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-cyan-500 disabled:opacity-50 transition-colors h-[42px]">
                  Animate
                </button>
              </div>
            )}
        </div>
      </div>
    </div>
  );
};
