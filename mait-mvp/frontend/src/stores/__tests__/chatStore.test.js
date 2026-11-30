import { describe, expect, it } from 'vitest';
import { useChatStore } from '../chatStore';

describe('chatStore clearHistory', () => {
  it('clears queued messages with the visible transcript', () => {
    useChatStore.setState({
      messages: [{ role: 'user', text: 'queued question', source: 'queued' }],
      messageQueue: [{ id: 'a', text: 'queued question' }],
      pendingQueue: [{ id: 'b', text: 'pending question' }],
    });

    useChatStore.getState().clearHistory();

    const state = useChatStore.getState();
    expect(state.messageQueue).toEqual([]);
    expect(state.pendingQueue).toEqual([]);
    expect(state.messages).toHaveLength(1);
    expect(state.messages[0]).toMatchObject({ role: 'bot', isGreeting: true });
  });
});
