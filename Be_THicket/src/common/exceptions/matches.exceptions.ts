import { BadRequestException, ConflictException, ServiceUnavailableException } from '@nestjs/common';

export const MatchExceptions = {
  invalidFixture: () => new BadRequestException('Choose two active teams, an active stadium and a valid season and sales window.'),
  conflictingFixture: () => new ConflictException('A team or stadium has a conflicting match.'),
  invalidTransition: () => new ConflictException('This match or sale status transition is not allowed.'),
  salesInventoryMissing: () => new ConflictException('Set up match inventory and prices before opening sales.'),
  invalidSections: () => new BadRequestException('All sections must be active and belong to this stadium.'),
  priceLocked: () => new ConflictException('The price is locked because it has already been used in an order.'),
  nonDraft: () => new ConflictException('The teams, season and stadium can only be edited in a draft.'),
  homeFixtureOnly: () => new BadRequestException('THicket chỉ bán vé trận Thanh Hóa FC đá trên sân nhà.'),
  homeVenueUnavailable: () => new ServiceUnavailableException('Chưa cấu hình đội chủ nhà và sân Thanh Hóa.'),
  zoneInventoryMissing: () => new ConflictException('Cần ít nhất một khu khán giả chủ nhà có sức chứa, cổng vào và giá vé.'),
};
