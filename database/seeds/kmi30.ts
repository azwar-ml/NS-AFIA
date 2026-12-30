/**
 * KMI-30 members and full names, read from the PSX index page on the date below.
 * The index is reviewed twice a year, so check the date before relying on this list.
 *
 * The page does not show sectors. The sector names here follow PSX's own sector list and were
 * filled in by hand, so confirm them against PSX before publishing them.
 */
export const KMI30_AS_OF = '2026-12-30';
export const KMI30_SOURCE = 'https://dps.psx.com.pk/indices/KMI30';

export const KMI30_COMPANIES: { symbol: string; name: string; sector: string }[] = [
  { symbol: 'AIRLINK', name: 'Air Link Communication Limited', sector: 'Technology & Communication' },
  { symbol: 'ATRL', name: 'Attock Refinery Limited', sector: 'Refinery' },
  { symbol: 'CNERGY', name: 'Cnergyico PK Limited', sector: 'Refinery' },
  { symbol: 'DGKC', name: 'D.G. Khan Cement Company Limited', sector: 'Cement' },
  { symbol: 'EFERT', name: 'Engro Fertilizers Limited', sector: 'Fertilizer' },
  { symbol: 'ENGROH', name: 'Engro Holdings Limited', sector: 'Investment Companies' },
  { symbol: 'FATIMA', name: 'Fatima Fertilizer Company Limited', sector: 'Fertilizer' },
  { symbol: 'FCCL', name: 'Fauji Cement Company Limited', sector: 'Cement' },
  { symbol: 'FFC', name: 'Fauji Fertilizer Company Limited', sector: 'Fertilizer' },
  { symbol: 'FFL', name: 'Fauji Foods Limited', sector: 'Food & Personal Care Products' },
  { symbol: 'GHNI', name: 'Ghandhara Industries Limited', sector: 'Automobile Assembler' },
  { symbol: 'HUBC', name: 'The Hub Power Company Limited', sector: 'Power Generation & Distribution' },
  { symbol: 'LUCK', name: 'Lucky Cement Limited', sector: 'Cement' },
  { symbol: 'MARI', name: 'Mari Energies Limited', sector: 'Oil & Gas Exploration Companies' },
  { symbol: 'MEBL', name: 'Meezan Bank Limited', sector: 'Commercial Banks' },
  { symbol: 'MLCF', name: 'Maple Leaf Cement Factory Limited', sector: 'Cement' },
  { symbol: 'MTL', name: 'Millat Tractors Limited', sector: 'Automobile Assembler' },
  { symbol: 'NCPL', name: 'Nishat Chunian Power Limited', sector: 'Power Generation & Distribution' },
  { symbol: 'NML', name: 'Nishat Mills Limited', sector: 'Textile Composite' },
  { symbol: 'NRL', name: 'National Refinery Limited', sector: 'Refinery' },
  { symbol: 'OGDC', name: 'Oil & Gas Development Company Limited', sector: 'Oil & Gas Exploration Companies' },
  { symbol: 'PAEL', name: 'Pak Elektron Limited', sector: 'Cable & Electrical Goods' },
  // PSX shows this name without "Limited".
  { symbol: 'PIBTL', name: 'Pakistan International Bulk Terminal', sector: 'Transport' },
  { symbol: 'PPL', name: 'Pakistan Petroleum Limited', sector: 'Oil & Gas Exploration Companies' },
  { symbol: 'PRL', name: 'Pakistan Refinery Limited', sector: 'Refinery' },
  { symbol: 'PSO', name: 'Pakistan State Oil Company Limited', sector: 'Oil & Gas Marketing Companies' },
  { symbol: 'SAZEW', name: 'Sazgar Engineering Works Limited', sector: 'Automobile Assembler' },
  { symbol: 'SEARL', name: 'The Searle Company Limited', sector: 'Pharmaceuticals' },
  { symbol: 'SNGP', name: 'Sui Northern Gas Pipelines Limited', sector: 'Oil & Gas Marketing Companies' },
  { symbol: 'SYS', name: 'Systems Limited', sector: 'Technology & Communication' },
];

/** The index table needs a weight. This equal share is a placeholder, not the PSX weight. */
export const PLACEHOLDER_WEIGHT = 100 / KMI30_COMPANIES.length;
