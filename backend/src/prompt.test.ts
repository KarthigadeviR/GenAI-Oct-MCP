import assert from 'node:assert/strict'
import test from 'node:test'
import { buildPrompt } from './prompt'
import { GenerateRequestSchema } from './schemas'

test('buildPrompt includes a nonblank summary', () => {
  const prompt = buildPrompt({
    storyTitle: 'Password reset',
    summary: 'Users can recover access to their accounts.',
    acceptanceCriteria: 'A reset link is sent.'
  })

  assert.match(prompt, /Summary:\nUsers can recover access to their accounts\./)
})

test('buildPrompt omits an empty summary and preserves the existing prompt', () => {
  const prompt = buildPrompt({
    storyTitle: 'Password reset',
    summary: '  ',
    acceptanceCriteria: 'A reset link is sent.'
  })

  assert.doesNotMatch(prompt, /^Summary:/m)
  assert.match(prompt, /Story Title: Password reset\n\nAcceptance Criteria:\nA reset link is sent\./)
})

test('GenerateRequestSchema accepts requests with or without a summary', () => {
  const requiredFields = {
    storyTitle: 'Password reset',
    acceptanceCriteria: 'A reset link is sent.'
  }

  assert.equal(GenerateRequestSchema.safeParse(requiredFields).success, true)
  assert.equal(GenerateRequestSchema.safeParse({ ...requiredFields, summary: 'Account recovery' }).success, true)
})
