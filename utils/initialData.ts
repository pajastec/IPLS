import { Layer, Machine, Connections } from '../types';

export const generateInitialLayers = (): Layer[] => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const layerCounts = [3, 4, 3]; // Corresponds to A, B, C
  
  const layers: Layer[] = [];

  for (let i = 0; i < layerCounts.length; i++) {
    const layerName = alphabet[i];
    const layerId = `layer_${i}`;
    const machines: Machine[] = [];
    for (let j = 0; j < layerCounts[i]; j++) {
      machines.push({
        id: `machine_${i}_${j}`,
        name: `${layerName}${j + 1}`,
        layerId: layerId,
        index: j,
        scrapProbability: 0,
      });
    }
    layers.push({
      id: layerId,
      name: layerName,
      machines: machines
    });
  }
  return layers;
};

export const generateInitialConnections = (layers: Layer[]): Connections => {
    const connections: Connections = {};
    if (layers.length < 2) return {};

    for (let i = 0; i < layers.length - 1; i++) {
        const currentLayer = layers[i];
        const nextLayer = layers[i+1];
        for (const fromMachine of currentLayer.machines) {
            const toConnections: { [toId: string]: { weight: number, scrapProbability: number } } = {};
            for (const toMachine of nextLayer.machines) {
                toConnections[toMachine.id] = { weight: 1, scrapProbability: 0 };
            }
            connections[fromMachine.id] = toConnections;
        }
    }

    return connections;
}
