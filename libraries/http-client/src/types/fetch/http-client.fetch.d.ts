import type { IHttpClient } from '../http-client.interface';
import type {
  TRequestConfig,
  TRequestInterceptor,
  TResponseError,
  TResponseInterceptor,
  TUploadProgressCallback,
  TUploadMethod,
} from '../http-client.types';

/**
 * HTTP-клиент на основе Fetch API для выполнения запросов к удалённому серверу.
 *
 * @extends {IHttpClient}
 * Реализует интерфейс HTTP-клиента для унифицированной работы с запросами.
 *
 * @throws
 * Может выбрасывать ошибки сети, ошибки парсинга ответа или нормализованные ошибки ответа сервера.
 *
 * @example
 * const client = new HttpClientFetch('https://api.example.com');
 * const data = await client.get<{ id: number }[]>('/items');
 * console.log(data);
 */
export declare class HttpClientFetch implements IHttpClient {
  /**
   * Базовый URL, относительно которого формируются все запросы.
   */
  private readonly baseUrl: string;

  /**
   * Список интерсепторов, обрабатывающих конфигурацию запроса перед его выполнением.
   */
  private requestInterceptors: Array<TRequestInterceptor>;

  /**
   * Список интерсепторов, обрабатывающих ответ сервера и ошибки после выполнения запроса.
   */
  private responseInterceptors: Array<TResponseInterceptor>;

  /**
   * Создаёт экземпляр HTTP-клиента с указанным базовым URL.
   *
   * @param {string} baseUrl
   * Базовый адрес сервера, к которому будут выполняться HTTP-запросы.
   *
   * @example
   * const client = new HttpClientFetch('https://api.example.com');
   */
  constructor(baseUrl: string);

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
   *
   * @example
   * const response = await client.request<{ id: number }>({
   *   url: '/items/1',
   *   method: 'GET',
   * });
   */
  public request<Response>(config: TRequestConfig): Promise<Response>;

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
   * const items = await client.get<{ id: number; name: string }[]>('/items');
   */
  public get<TResponse>(
    url: string,
    headers?: HeadersInit,
    signal?: AbortSignal,
  ): Promise<TResponse>;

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
   * const created = await client.post<{ id: number }, { name: string }>('/items', { name: 'Item' });
   */
  public post<TResponse, TPayload = object>(
    url: string,
    payload: TPayload,
    headers?: HeadersInit,
    signal?: AbortSignal,
  ): Promise<TResponse>;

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
   *
   * @example
   * ```ts
   * const formData = new FormData();
   * formData.append('file', file);
   * await httpClient.upload('/files', formData, {}, (percent) => console.log(percent));
   * await httpClient.upload('/files/1', formData, {}, undefined, 'PATCH');
   * ```
   */
  upload<TResponse, TPayload = object>(
    url: string,
    payload: TPayload,
    headers?: HeadersInit,
    onProgress?: TUploadProgressCallback,
    method?: TUploadMethod,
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
   * const updated = await client.put<{ id: number }, { name: string }>('/items/1', { name: 'New' });
   */
  public put<TResponse, TPayload = object>(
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
   * const patched = await client.patch<{ id: number }, { name?: string }>('/items/1', { name: 'Patch' });
   */
  public patch<TResponse, TPayload = object>(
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
   * await client.delete<void>('/items/1');
   */
  public delete<TResponse>(
    url: string,
    headers?: HeadersInit,
    signal?: AbortSignal,
  ): Promise<TResponse>;

  /**
   * Добавляет интерсептор для предварительной обработки конфигурации запроса.
   *
   * @param {TRequestInterceptor} interceptor
   * Функция-интерсептор, которая может изменять конфигурацию запроса или прерывать его выполнение.
   *
   * @returns {void}
   * Ничего не возвращает.
   *
   * @example
   * client.addRequestInterceptor((config) => ({
   *   ...config,
   *   headers: { ...config.headers, Authorization: 'Bearer token' },
   * }));
   */
  public addRequestInterceptor(interceptor: TRequestInterceptor): void;

  /**
   * Добавляет интерсептор для обработки ответа или ошибки после выполнения запроса.
   *
   * @param {TResponseInterceptor} interceptor
   * Функция-интерсептор, которая может изменять ответ или обрабатывать ошибки.
   *
   * @returns {void}
   * Ничего не возвращает.
   *
   * @example
   * client.addResponseInterceptor(async (response, config) => {
   *   if (!response.ok) {
   *     // обработка ошибки
   *   }
   *   return response;
   * });
   */
  public addResponseInterceptor(interceptor: TResponseInterceptor): void;

  /**
   * Последовательно применяет все интерсепторы запроса к конфигурации.
   *
   * @param {TRequestConfig} config
   * Исходная конфигурация запроса, которая будет модифицирована интерсепторами.
   *
   * @returns {TRequestConfig}
   * Итоговая конфигурация запроса после применения всех интерсепторов.
   *
   * @example
   * const finalConfig = this.applyRequestInterceptors(initialConfig);
   */
  private applyRequestInterceptors(config: TRequestConfig): TRequestConfig;

  /**
   * Последовательно применяет все интерсепторы ответа, дожидаясь каждого.
   *
   * @param {Response} response
   * Ответ сервера, который будет обработан интерсепторами.
   *
   * @param {TRequestConfig} config
   * Конфигурация запроса, связанная с данным ответом.
   *
   * @returns {Promise<Response>}
   * Ответ, который вернул последний интерсептор; по нему решается успех или ошибка запроса.
   *
   * @example
   * const handledResponse = await this.applyResponseInterceptors(fetchResponse, requestConfig);
   */
  private applyResponseInterceptors(response: Response, config: TRequestConfig): Promise<Response>;

  /**
   * Парсит ответ сервера в удобный для использования формат (например, JSON).
   *
   * @param {Response} data
   * Исходный объект ответа Fetch API, полученный от сервера.
   *
   * @returns {Promise<any>}
   * Промис, который разрешается с распарсенным содержимым ответа.
   *
   * @example
   * const body = await this.parse(response);
   */
  private parse(data: Response): Promise<any>;

  /**
   * Нормализует ошибку ответа сервера в единый формат `TResponseError`.
   *
   * @param {Response} error
   * Исходный объект ответа с ошибкой, полученный от сервера.
   *
   * @param {Error} info
   * Дополнительная информация об ошибке, например объект исключения.
   *
   * @returns {Promise<TResponseError<Error>>}
   * Промис, который разрешается с нормализованным объектом ошибки.
   *
   * @example
   * const normalized = await this.normalizeError(responseWithError, originalError);
   */
  private normalizeError<Error>(error: Response, info: Error): Promise<TResponseError<Error>>;

  /**
   * Внутренний метод, выполняющий HTTP-запрос через Fetch API с учётом конфигурации.
   *
   * @param {string} url
   * Относительный или абсолютный путь ресурса, к которому выполняется запрос.
   *
   * @param {TRequestConfig} config
   * Конфигурация запроса, включающая метод, заголовки и тело.
   *
   * @returns {Promise<TResponse>}
   * Промис, который разрешается с типизированным телом ответа.
   *
   * @throws
   * Может выбрасывать ошибки сети, ошибки парсинга или нормализованные ошибки ответа.
   *
   * @example
   * const data = await this.fetchIt<{ id: number }>(url, config);
   */
  private fetchIt<TResponse>(url: string, config: TRequestConfig): Promise<TResponse>;

  /**
   * Применяет интерсепторы ответа и превращает итоговый ответ в результат запроса.
   *
   * @param {Response} response
   * Ответ сервера, полученный через Fetch API или собранный из XHR.
   *
   * @param {TRequestConfig} config
   * Конфигурация запроса, связанная с данным ответом.
   *
   * @returns {Promise<TResponse>}
   * Промис, который разрешается с телом ответа, который вернул последний интерсептор.
   *
   * @throws
   * Нормализованная ошибка `TResponseError`, если итоговый ответ неуспешный, или ошибка интерсептора.
   *
   * @example
   * const data = await this.handleResponse<{ id: number }>(response, config);
   */
  private handleResponse<TResponse>(response: Response, config: TRequestConfig): Promise<TResponse>;

  /**
   * Собирает `Response` из завершённого XHR-запроса, чтобы загрузка с прогрессом проходила
   * через интерсепторы ответа так же, как запросы через Fetch API.
   *
   * @param {XMLHttpRequest} xhr
   * Завершённый XHR-запрос.
   *
   * @param {string} url
   * Полный адрес запроса — используется, если `xhr.responseURL` пуст.
   *
   * @returns {Response}
   * Ответ со статусом, телом, `content-type` и `url` XHR-запроса.
   *
   * @example
   * const response = this.toResponse(xhr, fullUrl);
   */
  private toResponse(xhr: XMLHttpRequest, url: string): Response;

  /**
   * Проверяет, является ли текст корректным JSON.
   *
   * @param {string} text
   * Тело ответа.
   *
   * @returns {boolean}
   * `true`, если текст разбирается как JSON.
   *
   * @example
   * this.isJson('{"ok":true}'); // true
   */
  private isJson(text: string): boolean;
}
