import { Layer, SimulationResult, SimulationPath, Connections, Machine, NegativeConstraint } from '../types';

/**
 * Creates a seeded pseudo-random number generator.
 */
export function mulberry32(a: number) {
    return function() {
      let t = a += 0x6D2B79F5;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    }
}

type PRNG = () => number;

const chooseWeightedIndex = (weights: number[], prng: PRNG): number => {
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  if (totalWeight <= 0) {
    // Fallback for zero weights: uniform random
    return Math.floor(prng() * weights.length);
  }
  let random = prng() * totalWeight;
  for (let i = 0; i < weights.length; i++) {
    if (random < weights[i]) return i;
    random -= weights[i];
  }
  return weights.length - 1; // Fallback
};

const findMachineById = (machineId: string, layers: Layer[]): Machine | undefined => {
    for (const layer of layers) {
        const machine = layer.machines.find(m => m.id === machineId);
        if (machine) return machine;
    }
    return undefined;
}

export const runSingleSimulation = (layers: Layer[], connections: Connections, constraints: NegativeConstraint[], productId: number, prng: PRNG): SimulationResult => {
  const path: SimulationPath = {};
  const pathArray: string[] = [];
  const scrapReasons: string[] = [];
  let isScrap = false;

  if (layers.length === 0 || layers[0].machines.length === 0) {
    return { productId, path, isScrap, scrapReasons };
  }

  // Start with a random machine in the first layer
  const firstLayer = layers[0];
  const firstLayerWeights = firstLayer.machines.map(m => m.selectionWeight);
  let currentMachine = firstLayer.machines[chooseWeightedIndex(firstLayerWeights, prng)];

  path[currentMachine.layerId] = currentMachine.id;
  pathArray.push(currentMachine.id);
  if (prng() < currentMachine.scrapProbability) {
      isScrap = true;
      scrapReasons.push(currentMachine.id);
  }

  // Traverse the graph
  while (true) {
    const possibleNextIds = connections[currentMachine.id];
    if (!possibleNextIds || possibleNextIds.length === 0) {
      break; // End of the path
    }

    // Apply constraints
    const forbiddenIdsForThisPath = new Set<string>();
    constraints.forEach(constraint => {
      if (pathArray.includes(constraint.sourceId)) {
        forbiddenIdsForThisPath.add(constraint.forbiddenId);
      }
    });
    
    const allowedNextIds = possibleNextIds.filter(id => !forbiddenIdsForThisPath.has(id));

    if (allowedNextIds.length === 0) {
        break; // No valid path forward due to constraints or connections
    }
    
    const possibleNextMachines = allowedNextIds
        .map(id => findMachineById(id, layers))
        .filter((m): m is Machine => m !== undefined);

    if (possibleNextMachines.length === 0) {
        break; // No valid next machines found
    }

    const nextMachineWeights = possibleNextMachines.map(m => m.selectionWeight);
    const chosenNextMachine = possibleNextMachines[chooseWeightedIndex(nextMachineWeights, prng)];
    
    currentMachine = chosenNextMachine;

    path[currentMachine.layerId] = currentMachine.id;
    pathArray.push(currentMachine.id);
    if (prng() < currentMachine.scrapProbability) {
      isScrap = true;
      scrapReasons.push(currentMachine.id);
    }
  }

  return { productId, path, isScrap, scrapReasons };
};

export const runBulkSimulation = (layers: Layer[], connections: Connections, constraints: NegativeConstraint[], productCount: number, seed: number): SimulationResult[] => {
  const results: SimulationResult[] = [];
  const prng = mulberry32(seed);
  for (let i = 1; i <= productCount; i++) {
    results.push(runSingleSimulation(layers, connections, constraints, i, prng));
  }
  return results;
};