export class PurchasedTicketResponseDto {
  static from(ticket: {
    id: string;
    code: string;
    status: string;
    createdAt: Date;
    orderItem: { unitPrice: bigint; order: { id: string; code: string; matchId: string } };
  }) {
    return {
      id: ticket.id, code: ticket.code, status: ticket.status, issuedAt: ticket.createdAt,
      unitPrice: ticket.orderItem.unitPrice.toString(), order: ticket.orderItem.order,
    };
  }
}
