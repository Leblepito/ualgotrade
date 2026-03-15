import { describe, it, expect, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useInterval } from '../hooks/useInterval'

describe('useInterval', () => {
  it('calls callback at specified interval', async () => {
    vi.useFakeTimers()
    const callback = vi.fn()
    renderHook(() => useInterval(callback, 500))
    expect(callback).not.toHaveBeenCalled()
    vi.advanceTimersByTime(500)
    expect(callback).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(500)
    expect(callback).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
  })

  it('does not call when delay is null', () => {
    vi.useFakeTimers()
    const callback = vi.fn()
    renderHook(() => useInterval(callback, null))
    vi.advanceTimersByTime(5000)
    expect(callback).not.toHaveBeenCalled()
    vi.useRealTimers()
  })
})
