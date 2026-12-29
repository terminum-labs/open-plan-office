// The practice agents: a hello gets a hello, and only something to do becomes a job.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { practice } from '../web/practice.js';

test('small talk is answered', () => {
  for (
    const t of [
      'hi',
      'Hello!',
      'Hey Ada',
      'hello everyone',
      'how are you?',
      'Hello! What are you working on?',
      'are you real?',
      'what can you do',
      'thanks!',
      'tell me a joke',
      'can you hear me?',
      'What is the capital of France?',
    ]
  ) assert.ok(practice(t), t);
});
test('something to do is a job', () => {
  for (
    const t of [
      'Write a tweet about our launch',
      'Hey, can you find a venue?',
      'Could you fix the login bug please',
      'I need a logo',
      'great, now write a blog post',
      'Plan our offsite, 20 people',
      'Explain how our app works',
    ]
  ) assert.equal(practice(t), null, t);
});
test('it says it is a practice agent when asked', () => {
  for (const t of ['who are you?', 'Are you an AI?', 'are you claude?', 'which model are you?']) assert.match(practice(t), /practice agent/, t);
});
test('somebody at work says how far they are instead of offering to start', () => {
  assert.equal(practice('How is it going?', 'work'), null);
  assert.doesNotMatch(practice('hi', 'work'), /Give me something/);
});
