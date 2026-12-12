import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';

export const VenueLayoutExceptions = {
  allocatedCapacity: () => new ConflictException('Sức chứa mới nhỏ hơn số vé đã cấp cho một trận đang hoạt động.'),
  stadiumNotFound: () => new NotFoundException('Stadium not found.'),
  gateNotFound: () => new NotFoundException('Gate not found in this stadium.'),
  standNotFound: () => new NotFoundException('Stand not found.'),
  sectionNotFound: () => new NotFoundException('Section not found.'),
  rowNotFound: () => new NotFoundException('Seat row not found.'),
  seatNotFound: () => new NotFoundException('Seat not found.'),
  inactiveParent: () => new ConflictException('New layout records require active parent locations.'),
  invalidGate: () => new BadRequestException('The gate must be active and belong to the same stadium.'),
  duplicateCode: () => new ConflictException('This code already exists in the parent location.'),
  duplicateSeat: () => new ConflictException('A requested seat number already exists in this row.'),
  seatInUse: () => new ConflictException('A seat referenced by a match cannot be deleted.'),
  historicalRowCode: () => new ConflictException('A row referenced by a match cannot be renamed.'),
  historicalSeatNumber: () => new ConflictException('A seat referenced by a match cannot be renumbered.'),
  stadiumCapacityExceeded: () => new ConflictException('The layout exceeds the stadium capacity.'),
  standCapacityExceeded: () => new ConflictException('A stand exceeds its capacity.'),
  sectionCapacityExceeded: () => new ConflictException('A section exceeds its capacity.'),
};
