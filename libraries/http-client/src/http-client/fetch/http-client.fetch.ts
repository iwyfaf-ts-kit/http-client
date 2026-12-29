import type {
  IHttpClient,
  TRequestConfig,
  TResponseError,
  TRequestInterceptor,
  TResponseInterceptor,
  TUploadProgressCallback,
  TUploadMethod,
} from '../../types';

export default class HttpClientFetch implements IHttpClient {
  private readonly baseUrl: string;
  private requestInterceptors: Array<TRequestInterceptor> = [];
  private responseInterceptors: Array<TResponseInterceptor> = [];

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  /**
   * Выполняет запрос с настроенными перехватчиками.
   *
   * @remarks
   * Сигнал отмены из конфигурации доступен перехватчикам и транспорту.
   *
   * @typeParam Response — Данные ответа после разбора.
   *
   * @param config — Метод, адрес и параметры запроса, включая необязательный сигнал отмены.
   *
   * @returns Данные из ответа после обработки перехватчиками.
   *
   * @throws При отмене передаёт причину из `signal.reason`. При неуспешном HTTP-ответе
   * после разбора тела передаёт нормализованную ошибку, при сбое транспорта или разбора — исходную.
   */
  public async request<Response>(config: TRequestConfig): Promise<Response> {
    const fullUrl = `${this.baseUrl}${config.url}`;
    const interceptedConfig = this.applyRequestInterceptors(config);

    return await this.fetchIt(fullUrl, interceptedConfig);
  }

  /**
   * Запрашивает данные ресурса методом GET.
   *
   * @typeParam TResponse — Данные ответа после разбора.
   *
   * @param url — Путь относительно базового адреса клиента.
   *
   * @param headers — Дополнительные заголовки запроса.
   *
   * @param signal — Сигнал отмены владельца запроса.
   *
   * @returns Данные из ответа после обработки перехватчиками.
   *
   * @throws При отмене передаёт причину из `signal.reason`. При неуспешном HTTP-ответе
   * после разбора тела передаёт нормализованную ошибку, при сбое транспорта или разбора — исходную.
   */
  public async get<TResponse>(
    url: string,
    headers?: HeadersInit,
    signal?: AbortSignal,
  ): Promise<TResponse> {
    const config: TRequestConfig = {
      ...(signal ? { signal } : {}),
      method: 'GET',
      url,
      headers: { Accept: 'application/json, text/plain, */*', ...headers },
      requestRetry: false,
      retryCount: 0,
    };

    return this.request<TResponse>(config);
  }

  /**
   * Отправляет JSON методом POST.
   *
   * @typeParam TResponse — Данные ответа после разбора.
   *
   * @typeParam TPayload — Данные для отправки на сервер.
   *
   * @param url — Путь относительно базового адреса клиента.
   *
   * @param payload — Данные для преобразования в JSON.
   *
   * @param headers — Дополнительные заголовки запроса.
   *
   * @param signal — Сигнал отмены владельца запроса.
   *
   * @returns Данные из ответа после обработки перехватчиками.
   *
   * @throws При отмене передаёт причину из `signal.reason`. При неуспешном HTTP-ответе
   * после разбора тела передаёт нормализованную ошибку, при сбое транспорта или разбора — исходную.
   */
  public async post<TResponse, TPayload = object>(
    url: string,
    payload: TPayload,
    headers?: HeadersInit,
    signal?: AbortSignal,
  ): Promise<TResponse> {
    signal?.throwIfAborted();
    const config: TRequestConfig = {
      ...(signal ? { signal } : {}),
      method: 'POST',
      headers: {
        Accept: 'application/json, text/plain, */*',
        'Content-Type': 'application/json',
        ...headers,
      },
      url,
      body: JSON.stringify(payload),
      requestRetry: false,
      retryCount: 0,
    };

    return this.request<TResponse>(config);
  }

  /**
   * Загружает данные с возможностью отслеживать прогресс.
   *
   * @remarks
   * При передаче `onProgress` клиент использует XMLHttpRequest и прерывает его при отмене.
   *
   * @typeParam TResponse — Данные ответа после разбора.
   *
   * @typeParam TPayload — Данные для отправки на сервер.
   *
   * @param url — Путь относительно базового адреса клиента.
   *
   * @param payload — Тело загрузки, например `FormData`.
   *
   * @param headers — Дополнительные заголовки запроса.
   *
   * @param onProgress — Обработчик процента отправленных данных.
   *
   * @param method — Метод загрузки, по умолчанию POST.
   *
   * @param signal — Сигнал отмены владельца запроса.
   *
   * @returns Данные из ответа после обработки перехватчиками.
   *
   * @throws При отмене передаёт причину из `signal.reason`. При неуспешном HTTP-ответе
   * после разбора тела передаёт нормализованную ошибку, при сбое транспорта или разбора — исходную.
   */
  public async upload<TResponse, TPayload = object>(
    url: string,
    payload: TPayload,
    headers?: HeadersInit,
    onProgress?: TUploadProgressCallback,
    method: TUploadMethod = 'POST',
    signal?: AbortSignal,
  ): Promise<TResponse> {
    const config: TRequestConfig = {
      ...(signal ? { signal } : {}),
      method,
      headers: {
        Accept: 'application/json, text/plain, */*',
        ...headers,
      },
      url,
      body: payload,
      requestRetry: false,
      retryCount: 0,
    };

    if (!onProgress) {
      return this.request<TResponse>(config);
    }

    const interceptedConfig = this.applyRequestInterceptors(config);
    const fullUrl = `${this.baseUrl}${url}`;

    const xhr = new XMLHttpRequest();
    const uploadSignal = interceptedConfig.signal;
    const abort = () => xhr.abort();
    const xhrResponse = await new Promise<Response>((resolve, reject) => {
      xhr.upload.addEventListener('progress', (event: ProgressEvent) => {
        if (!uploadSignal?.aborted && event.lengthComputable) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      });

      xhr.addEventListener('load', () => resolve(this.toResponse(xhr, fullUrl)));
      xhr.addEventListener('error', () => reject(new Error('Network error')));
      xhr.addEventListener('abort', () =>
        reject(uploadSignal?.aborted ? uploadSignal.reason : new Error('Upload aborted')),
      );

      xhr.open(method, fullUrl);

      const resolvedHeaders = interceptedConfig.headers as Record<string, string> | undefined;
      if (resolvedHeaders) {
        Object.entries(resolvedHeaders).forEach(([name, value]) => {
          xhr.setRequestHeader(name, value);
        });
      }

      uploadSignal?.throwIfAborted();
      uploadSignal?.addEventListener('abort', abort);
      xhr.send(payload as XMLHttpRequestBodyInit);
    }).finally(() => uploadSignal?.removeEventListener('abort', abort));

    return this.handleResponse<TResponse>(xhrResponse, interceptedConfig);
  }

  private toResponse(xhr: XMLHttpRequest, url: string): Response {
    const hasBody = ![101, 204, 205, 304].includes(xhr.status);
    const contentType =
      xhr.getResponseHeader('content-type') ??
      (this.isJson(xhr.responseText) ? 'application/json' : 'text/plain');
    const response = new Response(hasBody ? xhr.responseText : null, {
      status: xhr.status,
      headers: { 'content-type': contentType },
    });

    Object.defineProperty(response, 'url', { value: xhr.responseURL || url });

    return response;
  }

  private isJson(text: string): boolean {
    try {
      JSON.parse(text);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Передаёт новое представление ресурса в формате JSON.
   *
   * @typeParam TResponse — Данные ответа после разбора.
   *
   * @typeParam TPayload — Данные для отправки на сервер.
   *
   * @param url — Путь относительно базового адреса клиента.
   *
   * @param payload — Данные для преобразования в JSON.
   *
   * @param headers — Дополнительные заголовки запроса.
   *
   * @param signal — Сигнал отмены владельца запроса.
   *
   * @returns Данные из ответа после обработки перехватчиками.
   *
   * @throws При отмене передаёт причину из `signal.reason`. При неуспешном HTTP-ответе
   * после разбора тела передаёт нормализованную ошибку, при сбое транспорта или разбора — исходную.
   */
  public async put<TResponse, TPayload = object>(
    url: string,
    payload: TPayload,
    headers?: HeadersInit,
    signal?: AbortSignal,
  ): Promise<TResponse> {
    signal?.throwIfAborted();
    const config: TRequestConfig = {
      ...(signal ? { signal } : {}),
      method: 'PUT',
      headers: {
        Accept: 'application/json, text/plain, */*',
        'Content-Type': 'application/json',
        ...headers,
      },
      url,
      body: JSON.stringify(payload),
      requestRetry: false,
      retryCount: 0,
    };

    return this.request<TResponse>(config);
  }

  /**
   * Отправляет частичное обновление в формате JSON.
   *
   * @typeParam TResponse — Данные ответа после разбора.
   *
   * @typeParam TPayload — Данные для отправки на сервер.
   *
   * @param url — Путь относительно базового адреса клиента.
   *
   * @param payload — Данные для преобразования в JSON.
   *
   * @param headers — Дополнительные заголовки запроса.
   *
   * @param signal — Сигнал отмены владельца запроса.
   *
   * @returns Данные из ответа после обработки перехватчиками.
   *
   * @throws При отмене передаёт причину из `signal.reason`. При неуспешном HTTP-ответе
   * после разбора тела передаёт нормализованную ошибку, при сбое транспорта или разбора — исходную.
   */
  public async patch<TResponse, TPayload = object>(
    url: string,
    payload: TPayload,
    headers?: HeadersInit,
    signal?: AbortSignal,
  ): Promise<TResponse> {
    signal?.throwIfAborted();
    const config: TRequestConfig = {
      ...(signal ? { signal } : {}),
      method: 'PATCH',
      headers: {
        Accept: 'application/json, text/plain, */*',
        'Content-Type': 'application/json',
        ...headers,
      },
      url,
      body: JSON.stringify(payload),
      requestRetry: false,
      retryCount: 0,
    };

    return this.request<TResponse>(config);
  }

  /**
   * Запрашивает удаление ресурса методом DELETE.
   *
   * @typeParam TResponse — Данные ответа после разбора.
   *
   * @param url — Путь относительно базового адреса клиента.
   *
   * @param headers — Дополнительные заголовки запроса.
   *
   * @param signal — Сигнал отмены владельца запроса.
   *
   * @returns Данные из ответа после обработки перехватчиками.
   *
   * @throws При отмене передаёт причину из `signal.reason`. При неуспешном HTTP-ответе
   * после разбора тела передаёт нормализованную ошибку, при сбое транспорта или разбора — исходную.
   */
  public async delete<TResponse>(
    url: string,
    headers?: HeadersInit,
    signal?: AbortSignal,
  ): Promise<TResponse> {
    const config: TRequestConfig = {
      ...(signal ? { signal } : {}),
      method: 'DELETE',
      url,
      headers: { Accept: 'application/json, text/plain, */*', ...headers },
      requestRetry: false,
      retryCount: 0,
    };

    return this.request<TResponse>(config);
  }

  public addRequestInterceptor(interceptor: TRequestInterceptor): void {
    this.requestInterceptors.push(interceptor);
  }

  public addResponseInterceptor(interceptor: TResponseInterceptor): void {
    this.responseInterceptors.push(interceptor);
  }

  /**
   * Проверяет отмену до отправки и сохраняет сигнал при замене конфигурации.
   *
   * @param config — Исходные параметры запроса.
   *
   * @returns Параметры для транспорта и перехватчиков ответа.
   *
   * @throws Передаёт причину отмены или ошибку перехватчика.
   */
  private applyRequestInterceptors(config: TRequestConfig): TRequestConfig {
    const signal = config.signal;
    let current = config;
    signal?.throwIfAborted();
    for (const interceptor of this.requestInterceptors) {
      try {
        current = interceptor.onRequest(current);
      } catch (error) {
        signal?.throwIfAborted();
        throw error;
      }
      if (signal && current.signal !== signal) {
        current = { ...current, signal };
      }
      current.signal?.throwIfAborted();
    }
    return current;
  }

  /**
   * Пропускает оставшиеся перехватчики после отмены запроса.
   *
   * @param response — Ответ транспорта.
   *
   * @param config — Параметры запроса с сигналом владельца.
   *
   * @returns Ответ последнего перехватчика или исходный ответ.
   *
   * @throws Передаёт причину отмены или ошибку перехватчика.
   */
  private async applyResponseInterceptors(
    response: Response,
    config: TRequestConfig,
  ): Promise<Response> {
    const { signal } = config;
    signal?.throwIfAborted();
    let current = response;

    for (const interceptor of this.responseInterceptors) {
      current = await this.waitForResponse(() => interceptor.onResponse(current, config), signal);
      signal?.throwIfAborted();
    }

    return current;
  }

  /**
   * Прекращает ожидание ответа только для текущего потребителя.
   *
   * @remarks
   * Перехватчик может ждать общего обновления сессии. Отмена запроса не отменяет
   * эту работу, поэтому сам перехватчик проверяет сигнал перед повторной отправкой.
   *
   * @typeParam TResult — Результат перехватчика или разбора тела.
   *
   * @param run — Операция, выполняемая до завершения или отмены ожидания.
   *
   * @param signal — Сигнал владельца запроса.
   *
   * @returns Результат завершившейся операции.
   *
   * @throws Передаёт причину отмены или ошибку операции.
   */
  private async waitForResponse<TResult>(
    run: () => Promise<TResult>,
    signal?: AbortSignal,
  ): Promise<TResult> {
    if (!signal) {
      return run();
    }
    signal.throwIfAborted();
    let abort!: () => void;
    try {
      return await new Promise<TResult>((resolve, reject) => {
        abort = () => reject(signal.reason);
        signal.addEventListener('abort', abort);
        run().then(resolve, reject);
      });
    } finally {
      signal.removeEventListener('abort', abort);
    }
  }

  private parse(data: Response): Promise<any> {
    if (data.status === 204) {
      return data.text();
    }

    const contentType = data.headers.get('content-type') ?? '';

    if (contentType.includes('application/json')) {
      return data.json();
    }

    return data.text();
  }

  private async normalizeError<Error>(
    error: Response,
    info: Error,
  ): Promise<TResponseError<Error>> {
    return {
      status: error.status,
      url: error.url,
      raw: error,
      data: info,
    };
  }

  /**
   * Передаёт запрос в fetch с сохранением причины отмены.
   *
   * @typeParam TResponse — Данные ответа.
   *
   * @param url — Полный адрес запроса.
   *
   * @param config — Параметры после обработки перехватчиками.
   *
   * @returns Разобранное тело ответа.
   *
   * @throws Передаёт причину отмены, ошибку транспорта или обработки ответа.
   */
  private async fetchIt<TResponse>(url: string, config: TRequestConfig): Promise<TResponse> {
    try {
      const response = await fetch(url, config);
      return this.handleResponse<TResponse>(response, config);
    } catch (error) {
      config.signal?.throwIfAborted();
      throw error;
    }
  }

  /**
   * Проверяет отмену после разбора тела и нормализует неуспешный ответ.
   *
   * @typeParam TResponse — Данные ответа.
   *
   * @param response — Ответ транспорта.
   *
   * @param config — Параметры исходной операции.
   *
   * @returns Данные успешного ответа.
   *
   * @throws Передаёт причину отмены, отказ HTTP, ошибку перехватчика или разбора.
   */
  private async handleResponse<TResponse>(
    response: Response,
    config: TRequestConfig,
  ): Promise<TResponse> {
    const intercepted = await this.applyResponseInterceptors(response, config);

    const data = await this.waitForResponse(() => this.parse(intercepted), config.signal);
    config.signal?.throwIfAborted();
    if (!intercepted.ok) {
      throw await this.normalizeError(intercepted, data);
    }

    return data;
  }
}
