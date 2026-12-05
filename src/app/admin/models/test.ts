export interface CreateTestRequest {
  title: string;
  description: string;
  subTestType: string; // e.g., "READING"
  totalTimeLimitMinutes: number;
  free: boolean; // open to applicants who have never bought a package
}

export interface TestResponse {
  timestamp: string;
  status: number;
  data: {
    id: number;
    title: string;
    description: string;
    subTestType: string;
    totalTimeLimitMinutes: number;
    published: boolean;
    free: boolean;
    createdByName: string;
    createdAt: string;
  };
  error: string;
}

export interface Pageable {
  page: number;
  size: number;
  sort?: string;
  search?: string;
  testType?: string;
}