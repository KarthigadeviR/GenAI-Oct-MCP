// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

describe('Summary field', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ cases: [], promptTokens: 0, completionTokens: 0 })
    }))
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('appears between Story Title and Description and is optional', () => {
    const { container } = render(<App />)
    const form = container.querySelector('form')
    const fieldOrder = Array.from(form!.querySelectorAll('label')).map(label => label.htmlFor)

    expect(fieldOrder).toContain('storyTitle')
    expect(fieldOrder.indexOf('summary')).toBe(fieldOrder.indexOf('storyTitle') + 1)
    expect(fieldOrder.indexOf('description')).toBe(fieldOrder.indexOf('summary') + 1)
    expect(screen.getByPlaceholderText('Short summary of the story (optional)...').hasAttribute('required')).toBe(false)
    expect(screen.getByLabelText(/Story Title/).hasAttribute('required')).toBe(true)
    expect(screen.getByLabelText(/Acceptance Criteria/).hasAttribute('required')).toBe(true)
  })

  it('clears the summary when a different Jira story is fetched', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        storyId: 'GAO2-11',
        storyTitle: 'Add a Summary field',
        description: '',
        acceptanceCriteria: 'Summary is optional.',
        additionalInfo: ''
      })
    } as Response)

    render(<App />)
    fireEvent.change(screen.getByLabelText('Summary'), { target: { value: 'Previous story summary' } })
    fireEvent.change(screen.getByLabelText('Story ID'), { target: { value: 'GAO2-11' } })
    fireEvent.click(screen.getByRole('button', { name: 'Fetch' }))

    await waitFor(() => expect(screen.getByLabelText('Summary')).toHaveProperty('value', ''))
  })

  it('submits existing requests without an empty summary', async () => {
    const { container } = render(<App />)
    fireEvent.change(screen.getByLabelText(/Story Title/), { target: { value: 'Password reset' } })
    fireEvent.change(screen.getByLabelText(/Acceptance Criteria/), { target: { value: 'A reset link is sent.' } })
    fireEvent.submit(container.querySelector('form')!)

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1))

    const [, options] = vi.mocked(fetch).mock.calls[0]
    const request = JSON.parse(String(options?.body))
    expect(request).not.toHaveProperty('summary')
    expect(request.storyTitle).toBe('Password reset')
    expect(request.acceptanceCriteria).toBe('A reset link is sent.')
  })

  it('submits a nonblank summary with the story', async () => {
    const { container } = render(<App />)
    fireEvent.change(screen.getByLabelText(/Story Title/), { target: { value: 'Password reset' } })
    fireEvent.change(screen.getByLabelText('Summary'), { target: { value: 'Account recovery' } })
    fireEvent.change(screen.getByLabelText(/Acceptance Criteria/), { target: { value: 'A reset link is sent.' } })
    fireEvent.submit(container.querySelector('form')!)

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1))

    const [, options] = vi.mocked(fetch).mock.calls[0]
    expect(JSON.parse(String(options?.body)).summary).toBe('Account recovery')
  })
})
