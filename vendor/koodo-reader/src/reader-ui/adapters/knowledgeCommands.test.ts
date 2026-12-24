import { createKnowledgeCommands } from './knowledgeCommands';
declare const it: any, expect: any, jest: any;
const card: any = {
  id: 'card',
  title: 'Title',
  statement: 'idea',
  sourceAnnotationIds: ['a'],
  sourceBookKeys: ['b'],
  relatedCardIds: [],
  tags: [],
  createdAt: 1,
  updatedAt: 1
};
it('keeps protocol identities and ignores results for another request or window', async () => {
  const post = jest.spyOn(window, 'postMessage').mockImplementation(() => {});
  const job = createKnowledgeCommands().writeCard(card);
  const request = post.mock.calls[0][0];
  expect(request.type).toBe('reader-center:knowledge-card-upsert');
  expect(request.card).toBe(card);
  window.dispatchEvent(new MessageEvent('message', {
    source: window,
    data: {
      type: 'reader-center:knowledge-card-write-result',
      requestId: 'other',
      cardId: 'card',
      ok: true
    }
  }));
  window.dispatchEvent(new MessageEvent('message', {
    source: window,
    data: {
      type: 'reader-center:knowledge-card-write-result',
      requestId: request.requestId,
      cardId: 'card',
      ok: true
    }
  }));
  await expect(job).resolves.toBe(true);
  post.mockRestore();
});
it('rejects host write errors and removes message listener on cancellation', async () => {
  const post = jest.spyOn(window, 'postMessage').mockImplementation(() => {});
  const remove = jest.spyOn(window, 'removeEventListener');
  const abort = new AbortController();
  const job = createKnowledgeCommands(abort.signal).sources(['a']);
  abort.abort();
  await expect(job).rejects.toThrow('操作已取消');
  expect(remove).toHaveBeenCalledWith('message', expect.any(Function));
  post.mockRestore();
  remove.mockRestore();
});
it('does not contact the host for source-free cards', async () => {
  const post = jest.spyOn(window, 'postMessage').mockImplementation(() => {});
  await expect(createKnowledgeCommands().sources([])).resolves.toEqual({
    annotations: [],
    missingIds: []
  });
  expect(post).not.toHaveBeenCalled();
  post.mockRestore();
});
it('reports host failures without accepting ok=false as success', async () => {
  const post = jest.spyOn(window, 'postMessage').mockImplementation(() => {});
  const job = createKnowledgeCommands().writeCard(card);
  const request = post.mock.calls[0][0];
  window.dispatchEvent(new MessageEvent('message', {
    source: window,
    data: {
      type: 'reader-center:knowledge-card-write-result',
      requestId: request.requestId,
      cardId: 'card',
      error: 'disk denied',
      ok: false
    }
  }));
  await expect(job).rejects.toThrow('disk denied');
  post.mockRestore();
});
