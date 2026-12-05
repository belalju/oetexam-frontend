/** Which OET modules a package unlocks; matches PackageModules on the backend. */
export type PackageModules = 'READING' | 'LISTENING' | 'BOTH';

export interface PricingPackage {
  id: string;
  name: string;
  originalPrice: number;
  price: number;
  currency: string;
  description: string;
  /** Human-readable test-set allowance, e.g. "20 reading tests only". */
  testSets: string;
  modules: PackageModules;
  accessDays: number;
  costPerTest: number;
  popular?: boolean;
}

// Prices must match PricingPackage on the backend, which rejects checkout on any mismatch.
export const PACKAGES: PricingPackage[] = [
  {
    id: 'basic-1',
    name: 'Basic-1',
    originalPrice: 19.99,
    price: 14.99,
    currency: 'USD',
    description: 'Focus on OET Reading with a dedicated set of timed practice tests.',
    testSets: '20 reading tests only',
    modules: 'READING',
    accessDays: 30,
    costPerTest: 0.75,
  },
  {
    id: 'basic-2',
    name: 'Basic-2',
    originalPrice: 19.99,
    price: 14.99,
    currency: 'USD',
    description: 'Focus on OET Listening with a dedicated set of timed practice tests.',
    testSets: '20 listening tests only',
    modules: 'LISTENING',
    accessDays: 30,
    costPerTest: 0.75,
  },
  {
    id: 'silver',
    name: 'Silver',
    originalPrice: 29.99,
    price: 19.99,
    currency: 'USD',
    description: 'Our most popular package, covering both Reading and Listening with extra time to practise.',
    testSets: '15 reading + listening tests',
    modules: 'BOTH',
    accessDays: 45,
    costPerTest: 0.67,
    popular: true,
  },
  {
    id: 'gold',
    name: 'Gold',
    originalPrice: 49.99,
    price: 29.99,
    currency: 'USD',
    description: 'Our best value: the most Reading and Listening tests and the longest access window.',
    testSets: '25 reading + listening tests',
    modules: 'BOTH',
    accessDays: 60,
    costPerTest: 0.6,
  },
];

export function findPackage(id: string | null): PricingPackage | undefined {
  return PACKAGES.find((p) => p.id === id);
}
