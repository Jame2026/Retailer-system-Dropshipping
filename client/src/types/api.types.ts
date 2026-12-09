export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
  details?: any;
}

export interface PaginatedData<T> {
  orders?: T[];
  items?: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  totalRevenue?: number;
  avgFulfillmentHours?: number;
  counts?: Record<string, number>;
  dailyOrderEvents?: Array<{ createdAt: string; totalPrice: number }>;
  countryStats?: Array<{ code: string; count: number; revenue: number }>;
}

