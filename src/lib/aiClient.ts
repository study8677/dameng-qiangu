import { z } from 'zod'
import type { GenerateDreamRequest } from '../types'
import { creationSchema } from './creation'
import { HttpError, postJson } from './http'
import { playableDreamSchema } from './schemas'

export class GenerationError extends Error {}

export async function generateDream(
  request: GenerateDreamRequest,
  options: {
    signal?: AbortSignal
    token?: string
  } = {},
) {
  const { id, name, era, tags, summary, cover } = request.figure
  const input = creationSchema.safeParse({ ...request, figure: { id, name, era, tags, summary, cover } })
  if (!input.success) throw new GenerationError('请检查人物与创作设定。')
  try {
    const endpoint = import.meta.env.VITE_AI_PROXY_URL || '/api/generate-dream'
    const payload = await postJson(endpoint, input.data, {
      ...options,
      timeout: 35_000,
      maxBytes: 128 * 1024,
    })
    options.signal?.throwIfAborted()
    return z.strictObject({ dream: playableDreamSchema }).parse(payload).dream
  } catch (error) {
    if (options.signal?.aborted) throw new GenerationError('已取消生成。')
    if (error instanceof HttpError) {
      if (error.status === 504) throw new GenerationError('生成超时，请稍后重试。')
      if (error.status === 429) throw new GenerationError('生成请求过于频繁，请稍后重试。')
      if (error.status === 401) throw new GenerationError('请检查代理访问令牌。')
    }
    throw new GenerationError('AI 生成失败，请检查代理配置或保存本地样例。')
  }
}
