import type {
  TRequestConfig,
  TRequestInterceptor,
  TResponseInterceptor,
} from './http-client.types';

/**
 * Интерфейс HTTP‑клиента для выполнения запросов и управления перехватчиками.
 */
export interface IHttpClient {
  /**
   * Выполняет запрос с настроенными перехватчиками.
   *
   * @remarks
   * Сигнал отмены из конфигурации доступен перехватчикам и транспорту.
   *
   * @typeParam TResponse — Данные ответа после разбора.
   *
   * @param config — Метод, адрес и параметры запроса, включая необязательный сигнал отмены.
   *
   * @returns Данные из ответа после обработки перехватчиками.
   *
   * @throws При отмене передаёт причину из `signal.reason`. При неуспешном HTTP-ответе
   * после разбора тела передаёт нормализованную ошибку, при сбое транспорта или разбора — исходную.
   *
   * @example
   * ```ts
   * const data = await httpClient.request<{ id: string }>({
   *   method: 'GET',
   *   url: '/api/items/1',
   * });
   * ```
   */
  request<TResponse>(config: TRequestConfig): Promise<TResponse>;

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
   *
   * @example
   * ```ts
   * const user = await httpClient.get<{ name: string }>('/api/user');
   * ```
   */
  get<TResponse>(url: string, headers?: HeadersInit, signal?: AbortSignal): Promise<TResponse>;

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
   *
   * @example
   * ```ts
   * const created = await httpClient.post<{ id: string }, { name: string }>(
   *   '/api/items',
   *   { name: 'Новый элемент' },
   * );
   * ```
   */
  post<TResponse, TPayload>(
    url: string,
    payload: TPayload,
    headers?: HeadersInit,
    signal?: AbortSignal,
  ): Promise<TResponse>;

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
   *
   * @example
   * ```ts
   * const updated = await httpClient.put<{ id: string }, { name: string }>(
   *   '/api/items/1',
   *   { name: 'Обновлённое имя' },
   * );
   * ```
   */
  put<TResponse, TPayload>(
    url: string,
    payload: TPayload,
    headers?: HeadersInit,
    signal?: AbortSignal,
  ): Promise<TResponse>;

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
   *
   * @example
   * ```ts
   * const patched = await httpClient.patch<{ id: string }, Partial<{ name: string }>>(
   *   '/api/items/1',
   *   { name: 'Частично обновлённое имя' },
   * );
   * ```
   */
  patch<TResponse, TPayload>(
    url: string,
    payload: TPayload,
    headers?: HeadersInit,
    signal?: AbortSignal,
  ): Promise<TResponse>;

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
   *
   * @example
   * ```ts
   * await httpClient.delete<void>('/api/items/1');
   * ```
   */
  delete<TResponse>(url: string, headers?: HeadersInit, signal?: AbortSignal): Promise<TResponse>;

  /**
   * Регистрирует перехватчик запросов, который будет вызываться перед отправкой каждого запроса.
   *
   * @param {TRequestInterceptor} interceptor
   * Функция‑перехватчик, позволяющая изменять конфигурацию запроса или прерывать его.
   *
   * @returns {void}
   * Ничего не возвращает.
   *
   * @throws
   * Может выбросить ошибку при некорректной реализации перехватчика.
   *
   * @example
   * ```ts
   * httpClient.addRequestInterceptor((config) => {
   *   config.headers = { ...config.headers, Authorization: 'Bearer token' };
   *   return config;
   * });
   * ```
   */
  addRequestInterceptor(interceptor: TRequestInterceptor): void;

  /**
   * Регистрирует перехватчик ответов, который будет вызываться после получения ответа.
   *
   * @param {TResponseInterceptor} interceptor
   * Функция‑перехватчик, позволяющая обработать или изменить ответ перед его возвратом.
   *
   * @returns {void}
   * Ничего не возвращает.
   *
   * @throws
   * Может выбросить ошибку при некорректной обработке ответа в перехватчике.
   *
   * @example
   * ```ts
   * httpClient.addResponseInterceptor((response) => {
   *   if (!response.ok) {
   *     throw new Error('Ошибка ответа сервера');
   *   }
   *   return response;
   * });
   * ```
   */
  addResponseInterceptor(interceptor: TResponseInterceptor): void;
}
