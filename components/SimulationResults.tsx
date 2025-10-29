
import React, { useMemo } from 'react';
import { Layer, SimulationResult, MachineStats } from '../types';
import { exportCountsToCsv } from '../utils/csv';
import { FileDown } from 'lucide-react';

interface SimulationResultsProps {
  layers: Layer[];
  results: SimulationResult[];
  namesMap: Map<string, string>;
}

export const SimulationResults: React.FC<SimulationResultsProps> = ({ layers, results, namesMap }) => {

  const machineStats: { [key: string]: MachineStats } = useMemo(() => {
    const stats: { [key: string]: MachineStats } = {};
    const allMachines = layers.flatMap(l => l.machines);
    
    allMachines.forEach(machine => {
      stats[machine.id] = { allCount: 0, scrapCount: 0, scrapRate: 0 };
    });

    results.forEach(result => {
      const machineIdsInPath = Object.values(result.path);

      // Increment allCount for every machine in the product's path
      // Fix: Explicitly type `machineId` as a string to allow its use as an index key.
      machineIdsInPath.forEach((machineId: string) => {
        if (stats[machineId]) {
          stats[machineId].allCount++;
        }
      });

      // If the product is scrap, increment scrapCount for EVERY machine in its path
      if (result.isScrap) {
          // Fix: Explicitly type `machineId` as a string to allow its use as an index key.
          machineIdsInPath.forEach((machineId: string) => {
              if (stats[machineId]) {
                  stats[machineId].scrapCount++;
              }
          });
      }
    });

    Object.keys(stats).forEach(machineId => {
      const stat = stats[machineId];
      stat.scrapRate = stat.allCount > 0 ? stat.scrapCount / stat.allCount : 0;
    });

    return stats;
  }, [results, layers]);

  const sortedMachines = useMemo(() => {
    return Object.entries(machineStats)
      .sort(([, a], [, b]) => b.scrapRate - a.scrapRate)
      .map(([id]) => id);
  }, [machineStats]);
  
  const totalScrap = useMemo(() => results.filter(r => r.isScrap).length, [results]);

  return (
    <div className="h-full flex flex-col space-y-4">
      <div className="flex justify-between items-center flex-shrink-0">
        <div>
            <p>Total Products: <span className="font-mono text-cyan-400">{results.length}</span></p>
            <p>Total Scrap: <span className="font-mono text-red-400">{totalScrap} ({(results.length > 0 ? (totalScrap/results.length) * 100 : 0).toFixed(2)}%)</span></p>
        </div>
        <button onClick={() => exportCountsToCsv(machineStats, namesMap)}
          className="flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-colors">
          <FileDown className="mr-2" />
          Download Counts CSV
        </button>
      </div>

      <div className="flex-grow overflow-y-auto relative">
        <table className="min-w-full divide-y divide-gray-700">
          <thead className="bg-gray-800 sticky top-0 z-10">
            <tr>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Machine</th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Product Count</th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Scrap Count</th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Scrap Rate</th>
            </tr>
          </thead>
          <tbody className="bg-gray-900 divide-y divide-gray-700">
            {sortedMachines.map(machineId => {
              const stat = machineStats[machineId];
              return (
                <tr key={machineId} className="hover:bg-gray-700/50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-white">{namesMap.get(machineId) || machineId}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300 font-mono">{stat.allCount}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300 font-mono">{stat.scrapCount}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300 font-mono">
                    <span className={stat.scrapRate > 0 ? 'text-red-400' : ''}>
                        {(stat.scrapRate * 100).toFixed(2)}%
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};