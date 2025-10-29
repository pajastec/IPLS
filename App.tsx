import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { VisualizationPanel } from './components/VisualizationPanel';
import { SimulationResults } from './components/SimulationResults';
import { RawResultsTable } from './components/RawResultsTable';
import { Layer, SimulationResult, AnimatedPath, Connections, NegativeConstraint, ConnectionProperties } from './types';
import { runBulkSimulation } from './utils/simulation';
import { generateInitialLayers, generateInitialConnections } from './utils/initialData';
import { Save, FolderOpen } from 'lucide-react';
import { ResizeHandle } from './components/ResizeHandle';

const App: React.FC = () => {
  const [layers, setLayers] = useState<Layer[]>(generateInitialLayers());
  const [connections, setConnections] = useState<Connections>(() => generateInitialConnections(layers));
  const [constraints, setConstraints] = useState<NegativeConstraint[]>([]);
  const [simulationResults, setSimulationResults] = useState<SimulationResult[]>([]);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [animatedPath, setAnimatedPath] = useState<AnimatedPath | null>(null);
  const [activeTab, setActiveTab] = useState<'summary' | 'rawData'>('summary');
  
  // State for resizable panels and simulation settings
  const [panelSizes, setPanelSizes] = useState({ configWidth: 25, visHeight: 55 });
  const [productCount, setProductCount] = useState<number>(10000);
  const [seed, setSeed] = useState<number>(() => Math.floor(Math.random() * 1000000));
  const [boxHeights, setBoxHeights] = useState<{ [key: string]: number }>({});
  const [productIdToAnimate, setProductIdToAnimate] = useState<string>('1');


  useEffect(() => {
    if (!animatedPath) return;

    const pathArray = Object.values(animatedPath.path);
    if (animatedPath.step < pathArray.length - 1) {
      const timer = setTimeout(() => {
        setAnimatedPath(prev => (prev ? { ...prev, step: prev.step + 1 } : null));
      }, 500); // 500ms delay between animation steps

      return () => clearTimeout(timer);
    }
  }, [animatedPath]);

  const namesMap = useMemo(() => {
    const map = new Map<string, string>();
    layers.forEach(layer => {
      map.set(layer.id, layer.name);
      layer.machines.forEach(machine => {
        map.set(machine.id, machine.name);
      });
    });
    return map;
  }, [layers]);

  const handleRunSimulation = useCallback((runProductCount: number, runSeed: number) => {
    setIsSimulating(true);
    setAnimatedPath(null);
    setTimeout(() => {
      const results = runBulkSimulation(layers, connections, constraints, runProductCount, runSeed);
      setSimulationResults(results);
      setActiveTab('summary');
      setIsSimulating(false);
    }, 50);
  }, [layers, connections, constraints]);

  const handleAnimateProductById = useCallback((idToAnimate: string) => {
    const productId = parseInt(idToAnimate, 10);
    if (isNaN(productId)) {
        alert('Please enter a valid Product ID.');
        return;
    }
    if (simulationResults.length === 0) {
        return; // Should not happen as UI is hidden, but good practice
    }

    const result = simulationResults.find(r => r.productId === productId);
    if (result) {
        setAnimatedPath({ path: result.path, isScrap: result.isScrap, step: 0 });
    } else {
        alert(`Product with ID ${productId} not found in the current simulation results.`);
    }
  }, [simulationResults]);
  
  const handleLayersChange = useCallback((newLayers: Layer[]) => {
    setLayers(newLayers);
    
    const allMachineIds = new Set(newLayers.flatMap(l => l.machines.map(m => m.id)));

    setConnections(prevConnections => {
      const newConnections: Connections = {};
      // Filter connections FROM deleted machines
      for (const fromId in prevConnections) {
        if (allMachineIds.has(fromId)) {
          const validTos: { [toId: string]: ConnectionProperties } = {};
          // Filter connections TO deleted machines
          for (const toId in prevConnections[fromId]) {
            if (allMachineIds.has(toId)) {
              validTos[toId] = prevConnections[fromId][toId];
            }
          }
          if (Object.keys(validTos).length > 0) {
            newConnections[fromId] = validTos;
          }
        }
      }
      return newConnections;
    });

    setConstraints(prevConstraints => 
        prevConstraints.filter(c => allMachineIds.has(c.sourceId) && allMachineIds.has(c.forbiddenId))
    );

    setSimulationResults([]);
    setAnimatedPath(null);
  }, []);

  const handleConnectionToggle = useCallback((fromId: string, toId: string) => {
    setConnections(prev => {
        const newConnections = JSON.parse(JSON.stringify(prev));
        const fromConnections = newConnections[fromId] || {};

        if (fromConnections[toId]) {
            delete fromConnections[toId];
        } else {
            fromConnections[toId] = { weight: 1, scrapProbability: 0 };
        }

        if (Object.keys(fromConnections).length > 0) {
            newConnections[fromId] = fromConnections;
        } else {
            delete newConnections[fromId];
        }
        
        return newConnections;
    });
  }, []);
  
  const handleConnectionUpdate = useCallback((fromId: string, toId: string, props: Partial<ConnectionProperties>) => {
    setConnections(prev => {
        const newConnections = JSON.parse(JSON.stringify(prev));
        if (newConnections[fromId] && newConnections[fromId][toId]) {
            newConnections[fromId][toId] = { ...newConnections[fromId][toId], ...props };
        }
        return newConnections;
    });
  }, []);

  const handleConstraintToggle = useCallback((sourceId: string, forbiddenId: string) => {
    setConstraints(prev => {
        const existingIndex = prev.findIndex(c => c.sourceId === sourceId && c.forbiddenId === forbiddenId);
        if (existingIndex > -1) {
            return prev.filter((_, index) => index !== existingIndex);
        } else {
            return [...prev, { sourceId, forbiddenId, id: `const-${Date.now()}` }];
        }
    });
  }, []);

  const handleRename = useCallback((id: string, newName: string) => {
    setLayers(currentLayers => {
        const newLayers = JSON.parse(JSON.stringify(currentLayers));
        let itemFound = false;
        let oldLayerName = '';
        
        const allNames = newLayers.flatMap((l: Layer) => [l.name, ...l.machines.map(m => m.name)]);
        if(allNames.includes(newName)) {
            console.error("Name already exists:", newName);
            return currentLayers;
        }

        for (const layer of newLayers) {
            if (layer.id === id) {
                oldLayerName = layer.name;
                layer.name = newName;
                const namePattern = new RegExp(`^${oldLayerName}(\\d+)$`);
                layer.machines.forEach((machine: any) => {
                    const match = machine.name.match(namePattern);
                    if (match) {
                        machine.name = `${newName}${match[1]}`;
                    }
                });
                itemFound = true;
                break;
            }
            for (const machine of layer.machines) {
                if (machine.id === id) {
                    machine.name = newName;
                    itemFound = true;
                    break;
                }
            }
            if (itemFound) break;
        }
        return newLayers;
    });
  }, []);

  const handleSaveProject = useCallback(() => {
    const projectState = {
      layers,
      connections,
      constraints,
      panelSizes,
      productCount,
      seed,
      boxHeights
    };
    const blob = new Blob([JSON.stringify(projectState, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'production_line_project.json');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [layers, connections, constraints, panelSizes, productCount, seed, boxHeights]);

  const handleLoadProject = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = e => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = event => {
        try {
          const state = JSON.parse(event.target?.result as string);
          if (state.layers && state.connections && state.constraints) {
            setLayers(state.layers);
            setConnections(state.connections);
            setConstraints(state.constraints);
            // Load optional saved state
            if (state.panelSizes) setPanelSizes(state.panelSizes);
            if (state.productCount) setProductCount(state.productCount);
            if (state.seed) setSeed(state.seed);
            if (state.boxHeights) setBoxHeights(state.boxHeights);

            setSimulationResults([]);
            setAnimatedPath(null);
            setActiveTab('summary');
          } else {
            alert('Invalid project file format.');
          }
        } catch (error) {
          alert('Error loading project file. Make sure it is a valid JSON file.');
          console.error('Failed to parse project file:', error);
        }
      };
      reader.readAsText(file);
    };
    document.body.appendChild(input);
    input.click();
    document.body.removeChild(input);
  }, []);

    const handleVerticalResizeMouseDown = useCallback((e: React.MouseEvent) => {
        e.preventDefault();
        const startX = e.clientX;
        const startWidthPercent = panelSizes.configWidth;
        const totalContainerWidth = (e.currentTarget.parentElement as HTMLElement).offsetWidth;

        const handleMouseMove = (moveEvent: MouseEvent) => {
            const deltaX = moveEvent.clientX - startX;
            const deltaPercent = (deltaX / totalContainerWidth) * 100;
            const newWidth = startWidthPercent + deltaPercent;
            setPanelSizes(prev => ({ ...prev, configWidth: Math.max(15, Math.min(newWidth, 50)) }));
        };

        const handleMouseUp = () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
    }, [panelSizes.configWidth]);

    const handleHorizontalResizeMouseDown = useCallback((e: React.MouseEvent) => {
        e.preventDefault();
        const startY = e.clientY;
        const startHeightPercent = panelSizes.visHeight;
        const totalContainerHeight = (e.currentTarget.parentElement as HTMLElement).offsetHeight;
        
        const handleMouseMove = (moveEvent: MouseEvent) => {
            const deltaY = moveEvent.clientY - startY;
            const deltaPercent = (deltaY / totalContainerHeight) * 100;
            const newHeight = startHeightPercent + deltaPercent;
            setPanelSizes(prev => ({ ...prev, visHeight: Math.max(10, Math.min(newHeight, 90)) }));
        };

        const handleMouseUp = () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        document.body.style.cursor = 'row-resize';
        document.body.style.userSelect = 'none';
    }, [panelSizes.visHeight]);
  
  const handleBoxHeightChange = useCallback((layerId: string, newHeight: number) => {
    setBoxHeights(prev => ({ ...prev, [layerId]: newHeight }));
  }, []);

  const TabButton: React.FC<{
    label: string;
    isActive: boolean;
    onClick: () => void;
  }> = ({ label, isActive, onClick }) => (
    <button
      onClick={onClick}
      className={`px-4 py-2 text-sm font-medium transition-colors ${
        isActive
          ? 'border-b-2 border-cyan-400 text-cyan-300'
          : 'border-b-2 border-transparent text-gray-400 hover:text-white hover:border-gray-500'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="h-screen bg-gray-900 text-gray-100 flex flex-col font-sans">
      <header className="bg-gray-800 shadow-lg p-4 z-10 flex-shrink-0 flex justify-between items-center">
        <h1 className="text-2xl font-bold text-cyan-400 tracking-wider">
          Interactive Production Line Simulator
        </h1>
        <div className="flex items-center space-x-2">
            <button onClick={handleSaveProject} className="flex items-center text-sm px-3 py-1.5 bg-blue-600 hover:bg-blue-500 rounded-md text-white transition-colors">
                <Save size={16} className="mr-2" /> Save Project
            </button>
            <button onClick={handleLoadProject} className="flex items-center text-sm px-3 py-1.5 bg-gray-600 hover:bg-gray-500 rounded-md text-white transition-colors">
                <FolderOpen size={16} className="mr-2" /> Load Project
            </button>
        </div>
      </header>
      
      <main className="flex-grow flex flex-row p-4 gap-4 overflow-hidden">
        <div 
          className="flex-shrink-0 h-full"
          style={{ width: `${panelSizes.configWidth}%` }}
        >
           <ControlPanel
              layers={layers}
              onLayersChange={handleLayersChange}
              onRunSimulation={handleRunSimulation}
              isSimulating={isSimulating}
              setAnimatedPath={setAnimatedPath}
              connections={connections}
              constraints={constraints}
              onRemoveConstraint={id => setConstraints(p => p.filter(c => c.id !== id))}
              onRename={handleRename}
              namesMap={namesMap}
              productCount={productCount}
              onProductCountChange={setProductCount}
              seed={seed}
              onSeedChange={setSeed}
              boxHeights={boxHeights}
              onBoxHeightChange={handleBoxHeightChange}
              simulationResultsCount={simulationResults.length}
              productIdToAnimate={productIdToAnimate}
              onProductIdToAnimateChange={setProductIdToAnimate}
              onAnimateProductById={handleAnimateProductById}
            />
        </div>

        <ResizeHandle direction="vertical" onMouseDown={handleVerticalResizeMouseDown} />

        <div className="flex-grow flex flex-col gap-4 min-w-0 h-full">
          <div 
            className="bg-gray-800 rounded-lg shadow-inner p-4 relative flex flex-col"
            style={{ height: `${panelSizes.visHeight}%` }}
          >
            <h2 className="text-xl font-semibold mb-2 text-cyan-300 flex-shrink-0">Process Flow Visualization</h2>
            <VisualizationPanel 
              layers={layers} 
              animatedPath={animatedPath} 
              connections={connections}
              constraints={constraints}
              onConnectionToggle={handleConnectionToggle}
              onConnectionUpdate={handleConnectionUpdate}
              onConstraintToggle={handleConstraintToggle}
            />
          </div>

          <ResizeHandle direction="horizontal" onMouseDown={handleHorizontalResizeMouseDown} />

          {simulationResults.length > 0 && (
            <div className="bg-gray-800 rounded-lg shadow-inner p-4 flex-grow flex flex-col min-h-0">
              <h2 className="text-xl font-semibold mb-4 text-cyan-300 flex-shrink-0">Simulation Analysis</h2>
              <div className="flex border-b border-gray-700 mb-4 flex-shrink-0">
                <TabButton label="Summary" isActive={activeTab === 'summary'} onClick={() => setActiveTab('summary')} />
                <TabButton label="Raw Data" isActive={activeTab === 'rawData'} onClick={() => setActiveTab('rawData')} />
              </div>

              <div className="flex-grow overflow-hidden">
                  {activeTab === 'summary' && <SimulationResults layers={layers} results={simulationResults} namesMap={namesMap} />}
                  {activeTab === 'rawData' && <RawResultsTable layers={layers} results={simulationResults} namesMap={namesMap} />}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default App;
