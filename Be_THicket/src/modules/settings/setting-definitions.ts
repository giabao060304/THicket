import { isEmail } from 'class-validator';
import type { Prisma } from '../../generated/prisma/client';

type Definition = {
  validate(value: Prisma.JsonValue): boolean;
  defaultValue?: Prisma.JsonValue;
};

function integer(min: number, max: number) {
  return (value: Prisma.JsonValue) =>
    typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function text(maxLength: number) {
  return (value: Prisma.JsonValue) => typeof value === 'string' && value.length <= maxLength;
}

export const settingDefinitions: ReadonlyMap<string, Definition> = new Map<string, Definition>([
  ['system.name', { validate: text(120), defaultValue: 'THicket' }],
  ['club.contact_email', { validate: (value) => typeof value === 'string' && isEmail(value) }],
  ['club.contact_phone', { validate: (value) => typeof value === 'string' && /^\+?[0-9 ()-]{5,25}$/.test(value) }],
  ['ticket.max_per_order', { validate: integer(1, 6), defaultValue: 6 }],
  ['ticket.max_per_customer_per_match', { validate: integer(1, 100), defaultValue: 6 }],
  ['seat_hold.duration_seconds', { validate: integer(1, 86_400), defaultValue: 600 }],
  ['payment.duration_seconds', { validate: integer(1, 86_400) }],
  ['check_in.opens_before_seconds', { validate: integer(0, 86_400) }],
  ['check_in.closes_after_seconds', { validate: integer(0, 86_400) }],
  ['refund.fee_percent', { validate: integer(0, 100) }],
  ['cancellation.policy', { validate: text(16_384) }],
  ['refund.policy', { validate: text(16_384) }],
  ['promotion.policy', { validate: text(16_384) }],
  ['notifications.channels', {
    validate: (value) => Array.isArray(value) &&
      value.every((item) => item === 'EMAIL' || item === 'IN_APP') &&
      new Set(value).size === value.length,
  }],
  ['legal.terms', { validate: text(16_384) }],
  ['legal.privacy_policy', { validate: text(16_384) }],
  ['system.maintenance', { validate: (value) => typeof value === 'boolean', defaultValue: false }],
]);
