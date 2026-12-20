import assert from 'node:assert/strict'
import test from 'node:test'
import express from 'express'
import { AddressInfo } from 'node:net'
import { GroqClient } from '../llm/groqClient'
import { generateRouter } from './generate'

const generatedResponse = {
  cases: [],
  promptTokens: 1,
  completionTokens: 1
}

async function withGenerateServer(run: (url: string, prompts: string[]) => Promise<void>): Promise<void> {
  const app = express()
  app.use(express.json())
  app.use('/api/generate-tests', generateRouter)

  const prompts: string[] = []
  const originalGenerateTests = GroqClient.prototype.generateTests
  const previousApiKey = process.env.groq_API_KEY
  process.env.groq_API_KEY = 'test-key'
  GroqClient.prototype.generateTests = async (_systemPrompt, userPrompt) => {
    prompts.push(userPrompt)
    return {
      content: JSON.stringify(generatedResponse),
      model: 'test-model',
      promptTokens: 1,
      completionTokens: 1
    }
  }

  const server = app.listen(0)
  try {
    await new Promise<void>(resolve => server.once('listening', resolve))
    const { port } = server.address() as AddressInfo
    await run(`http://127.0.0.1:${port}/api/generate-tests`, prompts)
  } finally {
    GroqClient.prototype.generateTests = originalGenerateTests
    if (previousApiKey === undefined) {
      delete process.env.groq_API_KEY
    } else {
      process.env.groq_API_KEY = previousApiKey
    }
    await new Promise<void>((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve())
    })
  }
}

test('POST /api/generate-tests includes a supplied summary in the prompt', async () => {
  await withGenerateServer(async (url, prompts) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storyTitle: 'Password reset',
        summary: 'Users can recover access to their accounts.',
        acceptanceCriteria: 'A reset link is sent.'
      })
    })

    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), {
      ...generatedResponse,
      model: 'test-model'
    })
    assert.match(prompts[0], /Summary:\nUsers can recover access to their accounts\./)
  })
})

test('POST /api/generate-tests keeps summary optional for existing requests', async () => {
  await withGenerateServer(async (url, prompts) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storyTitle: 'Password reset',
        acceptanceCriteria: 'A reset link is sent.'
      })
    })

    assert.equal(response.status, 200)
    assert.doesNotMatch(prompts[0], /^Summary:/m)
  })
})

test('POST /api/generate-tests still rejects missing required fields', async () => {
  await withGenerateServer(async (url, prompts) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ summary: 'Optional summary only' })
    })

    assert.equal(response.status, 400)
    assert.equal(prompts.length, 0)
  })
})
