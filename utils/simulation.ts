import { Layer, SimulationResult, SimulationPath, Connections, Machine, NegativeConstraint, ConnectionProperties } from '../types';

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

  // Start with a random machine in the first layer - first layer doesn't have incoming connection weights.
  // We can simulate this by assuming equal weight for all starting machines.
  const firstLayer = layers[0];
  const firstLayerWeights = firstLayer.machines.map(() => 1);
  let currentMachine = firstLayer.machines[chooseWeightedIndex(firstLayerWeights, prng)];

  path[currentMachine.layerId] = currentMachine.id;
  pathArray.push(currentMachine.id);
  if (prng() < currentMachine.scrapProbability) {
      isScrap = true;
      scrapReasons.push(currentMachine.id);
  }

  // Traverse the graph
  while (true) {
    const possibleNextConnections = connections[currentMachine.id];
    if (!possibleNextConnections || Object.keys(possibleNextConnections).length === 0) {
      break; // End of the path
    }

    // Apply constraints
    const forbiddenIdsForThisPath = new Set<string>();
    constraints.forEach(constraint => {
      if (pathArray.includes(constraint.sourceId)) {
        forbiddenIdsForThisPath.add(constraint.forbiddenId);
      }
    });
    
    const allowedNextEntries = Object.entries(possibleNextConnections)
        .filter(([toId, _]) => !forbiddenIdsForThisPath.has(toId));

    if (allowedNextEntries.length === 0) {
        break; // No valid path forward due to constraints or connections
    }
    
    const allowedNextTargets = allowedNextEntries.map(([toId, props]) => ({ toId, props }));
    const connectionWeights = allowedNextTargets.map(t => t.props.weight);
    
    const chosenIndex = chooseWeightedIndex(connectionWeights, prng);
    const chosenTarget = allowedNextTargets[chosenIndex];
    const nextMachine = findMachineById(chosenTarget.toId, layers);

    if (!nextMachine) {
        break; // Should not happen if data is consistent
    }

    // Check for scrap on the connection/path
    if (prng() < chosenTarget.props.scrapProbability) {
        isScrap = true;
        scrapReasons.push(`path:${currentMachine.id}>${chosenTarget.toId}`);
    }
    
    currentMachine = nextMachine;

    path[currentMachine.layerId] = currentMachine.id;
    pathArray.push(currentMachine.id);
    
    // Check for scrap at the machine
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
