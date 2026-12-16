import { z } from 'zod';
import { appearanceSchema } from '../persistence/schemas';
const int = z.number().int().nonnegative().safe();
export const pointSchema = z.object({ x: int.max(1539), y: int.max(1539) });
export const tileSchema = pointSchema.extend({
  rotation: int.max(1).optional(),
  id: z.string(),
  state: z.enum(['virgin', 'plowed', 'planted']),
  cropId: z.string().optional(),
  plantedAt: int.optional(),
  readyAt: int.optional(),
  watered: z.boolean(),
});
export const taskSchema = z.object({
  id: z.string(),
  sequence: int,
  action: z.enum(['plow', 'plant', 'water', 'harvest', 'produce', 'collect']),
  target: z.string(),
  cropId: z.string().optional(),
  cost: int,
  status: z.enum(['pending', 'waiting', 'walking', 'executing']),
  reserved: z.boolean(),
  dependencies: z.array(z.string()),
  queuedAt: int,
  startedAt: int.optional(),
});
export const objectSchema = pointSchema.extend({
  id: z.string(),
  itemId: z.string(),
  tier: int.optional(),
  due: int.optional(),
  stock: int.optional(),
  male: int.optional(),
  female: int.optional(),
  fed: int.optional(),
  birth: int.optional(),
  rotation: int.max(1),
  readyAt: int.optional(),
});
const arrangement = z.record(
  z.string(),
  z.tuple([int.max(5), int.max(4), int.max(3)]),
);
const colors = z.array(int.max(9)).length(4);
export const stateSchema = z
  .object({
    version: z.literal(2),
    contentVersion: z.literal(2),
    userId: z.string(),
    name: z.string().max(30),
    farmName: z.string().max(40),
    appearance: appearanceSchema,
    level: int.min(1).max(100),
    xp: int,
    coins: int,
    crystals: int,
    rewarded: z.array(int),
    energy: int,
    energyMax: int.min(1),
    energyUpdatedAt: int,
    lastClock: int,
    tiles: z.array(tileSchema),
    tasks: z.array(taskSchema),
    inventory: z.record(z.string(), int),
    position: pointSchema,
    rooms: z
      .object({ house: arrangement.optional(), barn: arrangement.optional() })
      .optional(),
    riding: z.boolean().optional(),
    tack: colors.optional(),
    restUntil: int.optional(),
    pet: z.string(),
    petName: z.string().max(30),
    objects: z.array(objectSchema),
    stored: z.array(objectSchema).default([]),
    claimed: z.array(z.string()),
    counters: z.record(z.string(), int),
    daily: z.record(z.string(), int),
    expansion: int.max(10),
    size: int.min(20).max(1540),
    paused: z.boolean(),
    tutorial: int,
    house: int.default(0),
    rain: int.default(0),
    weather: int.default(0),
    fish: z.record(z.string(), int).default({}),
    luck: int.default(17),
    revision: int,
    adminRevision: int,
    deviceEpoch: int,
    sequence: int,
  })
  .refine((s) => s.energy <= s.energyMax, 'Energia inválida');
export type State = z.infer<typeof stateSchema>;
export type Tile = z.infer<typeof tileSchema>;
export type Task = z.infer<typeof taskSchema>;
export const payloadSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ride'), mounted: z.boolean(), colors }),
  z.object({
    type: z.literal('furnish'),
    room: z.enum(['house', 'barn']),
    layout: arrangement,
  }),
  z.object({ type: z.literal('rest') }),
  z.object({ type: z.literal('cook'), crop: z.string() }),
  z.object({
    type: z.literal('enqueue'),
    id: z.string(),
    action: taskSchema.shape.action,
    target: z.string(),
    cropId: z.string().optional(),
  }),
  z.object({ type: z.literal('cancel'), id: z.string() }),
  z.object({ type: z.literal('pause'), paused: z.boolean() }),
  z.object({ type: z.literal('begin'), id: z.string(), position: pointSchema }),
  z.object({ type: z.literal('complete'), id: z.string() }),
  z.object({
    type: z.literal('buy'),
    id: z.string(),
    quantity: int.min(1).max(99),
  }),
  z.object({
    type: z.literal('sell'),
    id: z.string(),
    quantity: int.min(1).max(9999),
  }),
  z.object({
    type: z.literal('avatar'),
    name: z.string().min(1).max(30),
    farmName: z.string().min(1).max(40),
    appearance: appearanceSchema,
  }),
  z.object({
    type: z.literal('pet'),
    id: z.string(),
    name: z.string().max(30),
  }),
  z.object({
    type: z.literal('place'),
    id: z.string(),
    itemId: z.string(),
    x: int.max(1539),
    y: int.max(1539),
    rotation: int.max(1),
  }),
  z.object({ type: z.literal('store'), id: z.string() }),
  z.object({ type: z.literal('expand') }),
  z.object({ type: z.literal('claim'), id: z.string() }),
  z.object({ type: z.literal('position'), position: pointSchema }),
  z.object({
    type: z.literal('manage'),
    id: z.string(),
    action: z.enum([
      'house',
      'upgrade',
      'premium',
      'shake',
      'fish',
      'breed',
      'male',
      'female',
      'feed',
      'care',
      'rain',
      'dig',
      'movePlot',
      'turnPlot',
      'remove',
    ]),
    x: int.optional(),
    y: int.optional(),
  }),
  z.object({ type: z.literal('tutorial'), step: int.max(10) }),
]);
export type Payload = z.infer<typeof payloadSchema>;
export const envelopeSchema = z.object({
  id: z.uuid(),
  deviceId: z.uuid(),
  epoch: int,
  sequence: int.min(1),
  revision: int,
  adminRevision: int,
  contentVersion: z.literal(2),
  protocolVersion: z.literal(1),
  at: int,
  payload: payloadSchema,
});
export type Envelope = z.infer<typeof envelopeSchema>;
