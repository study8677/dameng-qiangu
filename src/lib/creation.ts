import { z } from 'zod'
import { coverSchema, figureIdSchema } from './schemas.js'

export const styles = ['庄严', '诗意', '悬疑', '温情', '史诗'] as const
export const lengths = ['短篇', '中篇', '长篇'] as const
export const defaultCover = 'covers/zhugeliang.svg'

export function isPostQingEra(input: string) {
  const value = input.normalize('NFKC').replace(/\s+/g, '')
  return /^清$|清初|清末|晚清|清朝|清代|大清|满清|满洲|民国|近代|现代|当代|共和国|新中国|康熙|乾隆|雍正|慈禧|溥仪|孙中山|毛泽东|qing|manchu|modern|maozedong|sunyatsen|kangxi|qianlong|164[4-9]|16[5-9]\d|1[789]\d\d|20\d\d/i.test(
    value,
  )
}

function field(max: number, min = 1) {
  return z
    .string()
    .max(max)
    .transform((value) => value.replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim())
    .pipe(
      z
        .string()
        .min(min)
        .refine((value) => !isPostQingEra(value), '仅支持清朝以前的历史人物与设定。'),
    )
}

export const creationSchema = z.strictObject({
  figure: z.strictObject({
    id: figureIdSchema,
    name: field(24),
    era: field(20),
    tags: z.array(field(12)).min(1).max(6),
    summary: field(160, 0),
    cover: coverSchema,
  }),
  theme: field(40),
  notes: field(300, 0),
  style: z.enum(styles),
  length: z.enum(lengths),
})
export type Creation = z.infer<typeof creationSchema>
