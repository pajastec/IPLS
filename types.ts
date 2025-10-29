export interface ConnectionProperties {
  weight: number;
  scrapProbability: number;
}

export interface Machine {
  id: string; // Stable, unique identifier, e.g., "machine_0_0"
  name: string; // User-editable display name, e.g., "A1"
  layerId: string; // Stable layer id, e.g., "layer_0"
  index: number; // e.g., 0 for A1, 2 for A3
  scrapProbability: number;
}

export interface Layer {
  id: string; // Stable, unique identifier, e.g., "layer_0"
  name: string; // User-editable display name, e.g., "A"
  machines: Machine[];
}

export interface SimulationPath {
  [layerId: string]: string; // { layer_0: "machine_0_1", ... }
}

export interface SimulationResult {
  productId: number;
  path: SimulationPath;
  isScrap: boolean;
  scrapReasons: string[]; // array of machine IDs or connection IDs, e.g., ["machine_1_2", "path:machine_0_0>machine_1_2"]
}

export interface AnimatedPath {
  path: SimulationPath;
  isScrap: boolean;
  step: number;
}

export interface MachineStats {
  allCount: number;
  scrapCount: number;
  scrapRate: number;
}

export interface Connections {
  [fromMachineId: string]: {
    [toMachineId: string]: ConnectionProperties;
  };
}

export interface NegativeConstraint {
  id: string;
  sourceId: string;
  forbiddenId: string;
}
