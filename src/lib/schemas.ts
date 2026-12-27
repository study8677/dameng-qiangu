import { z } from 'zod'
import { figures } from '../data/figures.js'
import type { FigureId } from '../types.js'
import { validateDreamGraph } from './game.js'

const covers = figures.map((figure) => figure.cover)
export const coverSchema = z.enum(covers)
export const figureIdSchema = z
  .string()
  .max(80)
  .refine((id): id is FigureId => figures.some((f) => f.id === id) || /^custom-[a-z0-9-]+$/.test(id))

const id = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/)
  .refine((value) => !['__proto__', 'prototype', 'constructor'].includes(value))
const text = (max: number) => z.string().trim().min(1).max(max)
const stat = z.int().min(0).max(100)
const delta = z.int().min(-20).max(20)
export const statBlockSchema = z.strictObject({
  wisdom: stat,
  courage: stat,
  sanity: stat,
  reputation: stat,
  fate: stat,
})
const effects = z.strictObject({
  wisdom: delta,
  courage: delta,
  sanity: delta,
  reputation: delta,
  fate: delta,
})
export const choiceSchema = z.strictObject({
  id,
  label: text(40),
  intent: text(80),
  targetId: id,
  preview: text(90),
  result: text(180),
  effects: effects.partial(),
})
export const dreamNodeSchema = z.strictObject({
  id,
  title: text(40),
  body: text(520),
  choices: z.array(choiceSchema).min(2).max(4),
})
export const dreamEndingSchema = z.strictObject({
  id,
  title: text(40),
  body: text(360),
  tone: z.enum(['bright', 'tragic', 'quiet', 'warning']),
})
export const dreamLevelSchema = z.strictObject({
  schemaVersion: z.literal('dream-level-v1'),
  id,
  source: z.enum(['official', 'ai', 'local', 'shared']),
  title: text(50),
  summary: text(180),
  figureId: figureIdSchema,
  figureName: text(24),
  era: text(20),
  cover: coverSchema,
  tags: z.array(text(12)).min(1).max(6),
  initialStats: statBlockSchema,
  startNodeId: id,
  nodes: z.array(dreamNodeSchema).min(3).max(12),
  endings: z.array(dreamEndingSchema).min(3).max(6),
})

// Structured Outputs requires every object property (including every effect).
export const narrativeSchema = dreamLevelSchema
  .pick({
    title: true,
    summary: true,
    tags: true,
    initialStats: true,
    startNodeId: true,
    endings: true,
  })
  .extend({
    nodes: z
      .array(
        dreamNodeSchema.extend({
          choices: z.array(choiceSchema.extend({ effects })).min(2).max(4),
        }),
      )
      .min(3)
      .max(12),
  })

export const playableDreamSchema = dreamLevelSchema.refine((dream) => validateDreamGraph(dream).ok)
export const savedDreamSchema = z
  .strictObject({
    id,
    createdAt: z.iso.datetime(),
    dream: playableDreamSchema,
  })
  .refine((item) => item.id === item.dream.id)
