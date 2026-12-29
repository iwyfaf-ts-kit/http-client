import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import HttpClientFetch from '../http-client.fetch';

describe('HttpClientFetch cancellation', () => {
  let client: HttpClientFetch;
  let owner: AbortController;
  const transport = vi.fn<typeof fetch>();

  beforeEach(() => {
    owner = new AbortController();
    client = new HttpClientFetch('https://example.test');
    transport.mockReset().mockImplementation(async () => Response.json({ ok: true }));
    vi.stubGlobal('fetch', transport);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each(['get', 'post', 'put', 'patch', 'delete', 'upload'] as const)(
    'passes the same signal through %s and both interceptors',
    async (method) => {
      const { signal } = owner;
      const headers = { 'X-Test': 'value' };
      const incoming = vi.fn();
      const outgoing = vi.fn();
      client.addRequestInterceptor({
        onRequest(config) {
          outgoing(config.signal);
          return { ...config };
        },
      });
      client.addResponseInterceptor({
        async onResponse(response, config) {
          incoming(config.signal);
          return response;
        },
      });

      if (method === 'get' || method === 'delete') {
        await client[method]('/items', headers, signal);
      } else if (method === 'upload') {
        await client.upload('/items', new FormData(), headers, undefined, 'PATCH', signal);
      } else {
        await client[method]('/items', {}, headers, signal);
      }

      expect(outgoing.mock.calls[0][0]).toBe(signal);
      expect(incoming.mock.calls[0][0]).toBe(signal);
      const init = transport.mock.calls[0][1];
      expect(init?.signal).toBe(signal);
      expect(init?.headers).toMatchObject(headers);
      expect(init?.headers).not.toHaveProperty('signal');
    },
  );

  it('rejects a cancelled request before interception or dispatch', async () => {
    const onRequest = vi.fn();
    client.addRequestInterceptor({ onRequest });
    owner.abort();
    await expect(
      client.request({
        method: 'GET',
        url: '/items',
        retryCount: 0,
        requestRetry: false,
        signal: owner.signal,
      }),
    ).rejects.toBe(owner.signal.reason);
    expect(onRequest).not.toHaveBeenCalled();
    expect(transport).not.toHaveBeenCalled();
  });

  it.each(['post', 'put', 'patch'] as const)(
    'skips JSON serialization after cancellation for %s',
    async (method) => {
      const toJSON = vi.fn();
      owner.abort();
      await expect(client[method]('/items', { toJSON }, undefined, owner.signal)).rejects.toBe(
        owner.signal.reason,
      );
      expect(toJSON).not.toHaveBeenCalled();
      expect(transport).not.toHaveBeenCalled();
    },
  );

  it('preserves the timeout reason when the body reader rejects with AbortError', async () => {
    const response = Response.json({});
    vi.spyOn(response, 'json').mockImplementation(async () => {
      owner.abort(new DOMException('Deadline', 'TimeoutError'));
      throw new DOMException('Aborted', 'AbortError');
    });
    transport.mockResolvedValue(response);
    await expect(client.get('/items', undefined, owner.signal)).rejects.toMatchObject({
      name: 'TimeoutError',
    });
  });

  it('keeps the original signal when an interceptor rebuilds the config', async () => {
    client.addRequestInterceptor({
      onRequest({ method, url, requestRetry, retryCount }) {
        return { method, url, requestRetry, retryCount };
      },
    });
    await client.get('/items', undefined, owner.signal);
    expect(transport.mock.calls[0][1]?.signal).toBe(owner.signal);
  });

  it.each(['request', 'response'])(
    'preserves the abort reason if a %s interceptor throws',
    async (phase) => {
      const timeout = new DOMException('Deadline', 'TimeoutError');
      const fail = () => {
        owner.abort(timeout);
        throw new DOMException('Cancelled', 'AbortError');
      };
      if (phase === 'request') {
        client.addRequestInterceptor({ onRequest: fail });
      } else {
        client.addResponseInterceptor({
          async onResponse() {
            return fail();
          },
        });
      }
      await expect(client.get('/items', undefined, owner.signal)).rejects.toBe(timeout);
    },
  );

  it('stops waiting for an interceptor without cancelling its shared work', async () => {
    let resume!: (response: Response) => void;
    const shared = new Promise<Response>((resolve) => {
      resume = resolve;
    });
    const started = vi.fn();
    client.addResponseInterceptor({
      onResponse() {
        started();
        return shared;
      },
    });
    const cancelled = vi.fn();
    const request = client.get('/items', undefined, owner.signal).catch(cancelled);
    await vi.waitFor(() => expect(started).toHaveBeenCalledOnce());
    owner.abort();
    try {
      await vi.waitFor(
        () => expect(cancelled).toHaveBeenCalledExactlyOnceWith(owner.signal.reason),
        { timeout: 300 },
      );
    } finally {
      resume(Response.json({}));
      await request;
    }
    await expect(shared).resolves.toBeInstanceOf(Response);
  });

  it('checks cancellation after request interception', async () => {
    client.addRequestInterceptor({
      onRequest(config) {
        owner.abort();
        return config;
      },
    });
    await expect(client.get('/items', undefined, owner.signal)).rejects.toBe(owner.signal.reason);
    expect(transport).not.toHaveBeenCalled();
  });

  it('ignores a late response from a transport that did not stop', async () => {
    const onResponse = vi.fn();
    client.addResponseInterceptor({ onResponse });
    const request = client.get('/items', undefined, owner.signal);
    owner.abort(new DOMException('Deadline', 'TimeoutError'));
    await expect(request).rejects.toBe(owner.signal.reason);
    expect(onResponse).not.toHaveBeenCalled();
  });

  it('stops the interceptor chain when a consumer cancels', async () => {
    const onResponse = vi.fn();
    client.addResponseInterceptor({
      async onResponse(response) {
        owner.abort();
        return response;
      },
    });
    client.addResponseInterceptor({ onResponse });
    const request = client.get('/items', undefined, owner.signal);
    await expect(request).rejects.toMatchObject({ name: 'AbortError' });
    expect(onResponse).not.toHaveBeenCalled();
  });

  it('rejects cancellation while reading the response body', async () => {
    const response = Response.json({});
    vi.spyOn(response, 'json').mockImplementation(async () => {
      owner.abort();
      return {};
    });
    transport.mockResolvedValue(response);
    await expect(client.get('/items', undefined, owner.signal)).rejects.toMatchObject({
      name: 'AbortError',
    });
  });

  it('does not open a cancelled progress upload', async () => {
    const open = vi.spyOn(XMLHttpRequest.prototype, 'open');
    owner.abort();
    await expect(
      client.upload('/items', new FormData(), {}, vi.fn(), 'POST', owner.signal),
    ).rejects.toBe(owner.signal.reason);
    expect(open).not.toHaveBeenCalled();
  });

  it.each(['abort', 'load', 'error', 'throw'])(
    'detaches the signal after XHR %s',
    async (outcome) => {
      const xhr = Object.assign(new EventTarget(), {
        open: vi.fn(),
        send: vi.fn(),
        abort: vi.fn(),
        setRequestHeader: vi.fn(),
        upload: new EventTarget(),
        status: 200,
        responseText: '{}',
        getResponseHeader: () => 'application/json',
      });
      xhr.abort.mockImplementation(() => xhr.dispatchEvent(new Event('abort')));
      vi.stubGlobal('XMLHttpRequest', function () {
        return xhr;
      });
      const remove = vi.spyOn(owner.signal, 'removeEventListener');
      if (outcome === 'throw') {
        xhr.send.mockImplementation(() => {
          throw new Error('send');
        });
      }
      const request = client.upload('/items', new FormData(), {}, vi.fn(), 'POST', owner.signal);
      if (outcome === 'abort') {
        owner.abort(new DOMException('Deadline', 'TimeoutError'));
        expect(xhr.abort).toHaveBeenCalledOnce();
        await expect(request).rejects.toBe(owner.signal.reason);
      } else if (outcome === 'throw') {
        await expect(request).rejects.toThrow('send');
      } else {
        xhr.dispatchEvent(new Event(outcome));
        if (outcome === 'load') {
          await expect(request).resolves.toEqual({});
        } else {
          await expect(request).rejects.toThrow('Network error');
        }
      }
      expect(remove).toHaveBeenCalledWith('abort', expect.any(Function));
      if (outcome !== 'abort') {
        owner.abort();
        expect(xhr.abort).not.toHaveBeenCalled();
      }
    },
  );
});
