import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App'
import { officialDreams } from '../../src/data/dreams'
import { saveGeneratedDream } from '../../src/lib/storage'

function openMyDreams() {
  window.history.replaceState(null, '', '/#/mine')
  saveGeneratedDream(officialDreams[0])
  render(<App />)
  return screen.getByRole('button', { name: '分享链接' })
}

afterEach(() => {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(document, 'execCommand')
  window.localStorage.clear()
  window.history.replaceState(null, '', '/')
})

describe('sharing a saved dream', () => {
  it('replaces stale success with a retry after clipboard rejection', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const share = openMyDreams()

    fireEvent.click(share)
    await screen.findByText('已复制')
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('/#dream='))

    writeText.mockRejectedValueOnce(new Error('denied'))
    fireEvent.click(share)
    await screen.findByText('复制失败，重试')
    expect(screen.queryByText('已复制')).not.toBeInTheDocument()

    fireEvent.click(share)
    await screen.findByText('已复制')
  })

  it('keeps the latest result when an earlier write finishes late', async () => {
    const first = Promise.withResolvers<void>()
    const writeText = vi.fn().mockReturnValueOnce(first.promise).mockRejectedValueOnce(new Error('denied'))
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const share = openMyDreams()

    fireEvent.click(share)
    expect(share).toHaveAccessibleName('复制中…')
    fireEvent.click(share)
    await screen.findByText('复制失败，重试')
    await act(async () => first.resolve())
    expect(share).toHaveAccessibleName('复制失败，重试')
  })

  it.each(['returns false', 'throws'])('allows a retry when the fallback %s', async (failure) => {
    vi.stubGlobal('navigator', {})
    const copy = vi.fn().mockReturnValue(true).mockImplementationOnce(() => {
      if (failure === 'throws') throw new Error('copy unavailable')
      return false
    })
    Object.defineProperty(document, 'execCommand', { configurable: true, value: copy })
    const share = openMyDreams()
    share.focus()

    fireEvent.click(share)
    await screen.findByText('复制失败，重试')
    expect(copy).toHaveBeenCalledWith('copy')
    expect(document.querySelector('textarea')).toBeNull()
    expect(share).toHaveFocus()

    fireEvent.click(share)
    await screen.findByText('已复制')
    expect(document.querySelector('textarea')).toBeNull()
    expect(share).toHaveFocus()
  })
})
