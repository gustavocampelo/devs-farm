import { z } from 'zod';

const integer = z.number().int().nonnegative().safe();
const position = z.object({ x: z.number().finite(), y: z.number().finite() });
export const appearanceSchema = z.object({
  body: integer.max(1),
  skin: integer.max(11),
  hair: integer.max(13),
  hairColor: integer.max(15),
  top: integer.max(9),
  bottom: integer.max(7),
  dress: integer.max(6),
  shoes: integer.max(5),
  hat: integer.max(8),
  accessory: integer.max(5),
  primary: integer.max(15),
  secondary: integer.max(15),
});
export const saveSchema = z
  .object({
    version: z.literal(1),
    userId: z.string().min(1),
    name: z.string().max(30),
    farmName: z.string().max(40),
    appearance: appearanceSchema,
    level: integer.min(1).max(100),
    levelCap: integer.min(1).max(100),
    maxLevel: integer.min(1).max(100),
    xp: integer,
    coins: integer,
    crystals: integer,
    energy: integer,
    energyUpdatedAt: integer,
    energyMax: integer.min(1),
    plots: z.array(
      position.extend({
        id: z.string(),
        quality: z.enum(['common', 'fertile', 'golden']),
        state: z.enum(['virgin', 'plowed', 'planted']),
        cropId: z.string().optional(),
        plantedAt: integer.optional(),
        seed: z.number().int(),
        cared: z.array(z.string()),
        updatedAt: integer,
      }),
    ),
    tasks: z.array(
      z.object({
        id: integer,
        plotId: z.string(),
        action: z.enum(['plow', 'plant', 'water', 'weed', 'spray', 'harvest']),
        cropId: z.string().optional(),
        reserved: integer,
        started: z.boolean(),
        impacted: z.boolean(),
      }),
    ),
    nextTask: integer,
    inventory: z.record(z.string(), integer),
    position,
    pet: z.string().optional(),
    petFedUntil: integer,
    tutorialDone: z.boolean(),
    updatedAt: integer,
    lastClock: integer,
    placed: z.array(position.extend({ itemId: z.string(), id: z.string() })),
    claimed: z.array(z.string()),
    counters: z.record(z.string(), integer),
  })
  .refine((save) => save.energy <= save.energyMax, {
    message: 'Energia acima do máximo.',
  });
export const commandSchema = z.object({
  id: z.uuid(),
  userId: z.string().min(1),
  deviceId: z.uuid(),
  deviceEpoch: integer,
  sequence: integer.min(1),
  baseRevision: integer,
  adminRevision: integer,
  protocolVersion: z.literal(1),
  contentVersion: integer,
  type: z.enum([
    'enqueue',
    'cancel',
    'complete',
    'buy',
    'sell',
    'equip',
    'place',
    'claim',
  ]),
  target: z.string(),
  args: z.record(z.string(), z.json()),
  dependencies: z.array(z.uuid()),
  occurredAt: integer,
});
export type Command = z.infer<typeof commandSchema>;
