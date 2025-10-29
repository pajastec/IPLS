import React, { useState, useMemo } from 'react';
import { Layer, SimulationResult } from '../types';
import { exportRawDataToCsv } from '../utils/csv';
import { FileDown, ChevronLeft, ChevronRight } from 'lucide-react';

interface RawResultsTableProps {
  layers: Layer[];
  results: SimulationResult[];
  namesMap: Map<string, string>;
}

const ITEMS_PER_PAGE = 50;

export const RawResultsTable: React.FC<RawResultsTableProps> = ({ layers, results, namesMap }) => {
  const [currentPage, setCurrentPage] = useState(1);

  const { headers, allMachines, paginatedData, totalPages } = useMemo(() => {
    const layerNames = layers.map(l => namesMap.get(l.id) || l.id);
    const allMachines = layers.flatMap(l => l.machines).sort((a,b) => a.id.localeCompare(b.id));

    const h = [
      'productId', ...layerNames, 'scrap', 'scrap_reason_count', 'scrap_reasons', 'scrapclass', 
      ...allMachines.map(m => `scrap${namesMap.get(m.id) || m.id}`)
    ];

    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    const paginated = results.slice(startIndex, endIndex);
    const pages = Math.ceil(results.length / ITEMS_PER_PAGE);

    return { headers: h, allMachines, paginatedData: paginated, totalPages: pages };
  }, [layers, results, currentPage, namesMap]);

  const handlePrevPage = () => {
    setCurrentPage(p => Math.max(1, p - 1));
  };

  const handleNextPage = () => {
    setCurrentPage(p => Math.min(totalPages, p + 1));
  };

  return (
    <div className="h-full flex flex-col space-y-4">
        <div className="flex justify-between items-center flex-shrink-0">
            <p>Showing <span className="font-mono text-cyan-400">{paginatedData.length}</span> of <span className="font-mono text-cyan-400">{results.length}</span> results</p>
            <button onClick={() => exportRawDataToCsv(results, layers, namesMap)}
            className="flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-colors">
            <FileDown className="mr-2" />
            Download Raw Data CSV
            </button>
        </div>

        <div className="flex-grow overflow-auto relative">
            <table className="min-w-full divide-y divide-gray-700 text-xs">
            <thead className="bg-gray-800 sticky top-0 z-10">
                <tr>
                    {headers.map(header => (
                        <th key={header} scope="col" className="px-4 py-3 text-left font-medium text-gray-300 uppercase tracking-wider whitespace-nowrap">
                            {header.startsWith('scrap') && header.length > 5 ? header.substring(5) : header}
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody className="bg-gray-900 divide-y divide-gray-700">
                {paginatedData.map(result => (
                    <tr key={result.productId} className="hover:bg-gray-700/50">
                        <td className="px-4 py-2 font-mono text-gray-400">{result.productId}</td>
                        {layers.map(layer => {
                            const machineId = result.path[layer.id];
                            const machineName = machineId ? namesMap.get(machineId) : '-';
                            const layerName = namesMap.get(layer.id) || '';
                            return (
                                <td key={layer.id} className="px-4 py-2 font-mono text-white">
                                    {machineName ? machineName.replace(layerName, '') : '-'}
                                </td>
                            )
                        })}
                        <td className={`px-4 py-2 font-mono ${result.isScrap ? 'text-red-400' : 'text-gray-300'}`}>{result.isScrap ? 1 : 0}</td>
                        <td className="px-4 py-2 font-mono text-gray-300">{result.scrapReasons.length}</td>
                        <td className="px-4 py-2 font-mono text-gray-300 truncate max-w-xs">{`[${result.scrapReasons.map(id => namesMap.get(id)||id).join(',')}]`}</td>
                        <td className="px-4 py-2 font-mono text-gray-300 truncate max-w-xs">{result.scrapReasons.map(id => namesMap.get(id)||id).join(',')}</td>
                        {allMachines.map(machine => (
                            <td key={machine.id} className="px-4 py-2 font-mono text-red-400">
                                {result.scrapReasons.includes(machine.id) ? (namesMap.get(machine.id) || machine.id) : ''}
                            </td>
                        ))}
                    </tr>
                ))}
            </tbody>
            </table>
        </div>

        <div className="flex justify-center items-center space-x-4 pt-2 flex-shrink-0">
            <button onClick={handlePrevPage} disabled={currentPage === 1} className="p-2 rounded-md bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed">
                <ChevronLeft size={16} />
            </button>
            <span className="font-mono text-sm">Page {currentPage} of {totalPages}</span>
            <button onClick={handleNextPage} disabled={currentPage === totalPages} className="p-2 rounded-md bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed">
                <ChevronRight size={16} />
            </button>
        </div>
    </div>
  );
};