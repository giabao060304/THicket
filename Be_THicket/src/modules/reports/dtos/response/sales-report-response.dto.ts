export interface FinanceTotalsDto {
  collected: string;
  refunded: string;
  net: string;
}

export interface ReportMetricsDto {
  totals: FinanceTotalsDto;
  counts: {
    confirmedOrders: number; expiredOrders: number; cancelledOrders: number; soldTickets: number;
    uniqueBuyers: number; registeredCustomers: number; admissions: number; inventorySeats: number; occupiedSeats: number;
  };
  series: (FinanceTotalsDto & { periodStart: string })[];
  channels: (FinanceTotalsDto & { channel: string; provider: string })[];
}
