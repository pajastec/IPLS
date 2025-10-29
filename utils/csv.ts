
import { SimulationResult, Layer, MachineStats } from '../types';

const downloadBlob = (content: string, filename: string) => {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const exportCountsToCsv = (machineStats: { [key: string]: MachineStats }, namesMap: Map<string, string>) => {
  if (Object.keys(machineStats).length === 0) return;

  const headers = ['machineName', 'allCount', 'scrapCount', 'scrapRate'];
  let csvContent = headers.join(',') + '\n';

  const sortedMachineIds = Object.keys(machineStats).sort((a, b) => {
    return machineStats[b].scrapRate - machineStats[a].scrapRate;
  });

  sortedMachineIds.forEach(machineId => {
    const stat = machineStats[machineId];
    const row = [
      namesMap.get(machineId) || machineId,
      stat.allCount,
      stat.scrapCount,
      stat.scrapRate.toFixed(6)
    ];
    csvContent += row.join(',') + '\n';
  });
  
  downloadBlob(csvContent, 'simulation_summary.csv');
};


export const exportRawDataToCsv = (results: SimulationResult[], layers: Layer[], namesMap: Map<string, string>) => {
  if (results.length === 0) return;

  const layerNames = layers.map(l => namesMap.get(l.id) || l.id);
  const allMachines = layers.flatMap(l => l.machines).sort((a,b) => a.id.localeCompare(b.id));

  const headers = [
    'productId',
    ...layerNames,
    'scrap',
    'scrap_reason_count',
    'scrap_reasons',
    'scrapclass',
    ...allMachines.map(m => `scrap${namesMap.get(m.id) || m.id}`)
  ];

  let csvContent = headers.join(',') + '\n';

  results.forEach(result => {
    const pathValues = layers.map(l => {
        const machineId = result.path[l.id];
        return machineId ? (namesMap.get(machineId) || machineId).replace(namesMap.get(l.id) || l.id, '') : '';
    });

    const scrapReasonsSet = new Set(result.scrapReasons);
    const scrapReasonsNames = result.scrapReasons.map(id => namesMap.get(id) || id);
    const scrapMachineValues = allMachines.map(m => 
        scrapReasonsSet.has(m.id) ? (namesMap.get(m.id) || m.id) : ''
    );

    const row = [
      result.productId,
      ...pathValues,
      result.isScrap ? 1 : 0,
      scrapReasonsNames.length,
      `"[${scrapReasonsNames.join(',')}]"`,
      `"${scrapReasonsNames.join(',')}"`,
      ...scrapMachineValues
    ];
    csvContent += row.join(',') + '\n';
  });
  
  downloadBlob(csvContent, 'simulation_raw_data.csv');
};