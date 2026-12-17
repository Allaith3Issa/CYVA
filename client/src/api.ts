import type {
  AssistantReply,
  Cart,
  Category,
  ConversationEntry,
  Customer,
  CustomerPage,
  Dashboard,
  Order,
  OrderPage,
  Product,
  ProductPage,
  ReviewedItem,
  User,
} from './types'

const errors: Record<string, string> = {
  INVALID_CREDENTIALS: 'تحقق من البريد الإلكتروني وكلمة المرور.',
  INTERNAL_ERROR: 'حدث خطأ في الخادم. حاول لاحقاً.',
  LIMIT_PART_COUNT: 'عدد أجزاء الرفع أكبر من الحد المسموح.',
  INVALID_LOGIN: 'تحقق من البريد الإلكتروني وكلمة المرور.',
  UNAUTHENTICATED: 'يرجى تسجيل الدخول للمتابعة.',
  FORBIDDEN: 'لا تملك صلاحية تنفيذ هذا الإجراء.',
  ORIGIN_REJECTED: 'تعذر التحقق من مصدر الطلب. افتح الموقع من عنوانه المحلي المعتمد.',
  VALIDATION_ERROR: 'تحقق من الحقول وحاول مرة أخرى.',
  INVALID_JSON: 'صيغة الطلب غير صالحة.',
  NOT_FOUND: 'لم نجد العنصر المطلوب.',
  CONFLICT: 'تغيرت البيانات أو تعذر تنفيذ الإجراء. حدّث الصفحة وراجع التفاصيل.',
  INVALID_PRICE_RANGE: 'يجب ألا يتجاوز الحد الأدنى للسعر الحد الأعلى.',
  INVALID_DISCOUNT: 'يجب أن يكون السعر المخفض أقل من السعر الأصلي.',
  INVALID_IMAGES: 'اختر من صورة واحدة إلى خمس صور صالحة.',
  IMAGES_REQUIRED: 'أضف صورة واحدة على الأقل للمنتج.',
  IMAGE_TOO_LARGE: 'حجم الصورة يتجاوز الحد المسموح.',
  INVALID_IMAGE: 'استخدم صورة JPEG أو PNG أو WebP صالحة.',
  LIMIT_FILE_SIZE: 'حجم الملف يتجاوز الحد المسموح.',
  LIMIT_FILE_COUNT: 'عدد الملفات يتجاوز الحد المسموح.',
  LIMIT_UNEXPECTED_FILE: 'عدد الصور أو نوع حقل الرفع غير صالح.',
  RATE_LIMITED: 'طلبات كثيرة. حاول بعد قليل.',
  ASSISTANT_QUOTA: 'بلغ مساعد التسوق الحد المسموح من الطلبات. حاول لاحقاً.',
  ASSISTANT_BUSY: 'انتظر حتى يكتمل الرد الحالي.',
  ASSISTANT_TIMEOUT: 'تأخر رد المساعد. حاول من جديد.',
  ASSISTANT_UNAVAILABLE: 'مساعد التسوق غير متاح مؤقتاً.',
  AUTH_UNAVAILABLE: 'تسجيل الدخول غير متاح مؤقتاً.',
  INVALID_TOTAL: 'إجمالي الطلب يتجاوز الحد المسموح.',
  BODY_TOO_LARGE: 'البيانات المرسلة كبيرة جداً.',
}
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: unknown
  constructor(status: number, code: string, details?: unknown) {
    super(
      errors[code] ??
        (
          {
            400: 'تحقق من البيانات المدخلة.',
            401: errors.UNAUTHENTICATED,
            403: errors.FORBIDDEN,
            404: errors.NOT_FOUND,
            409: errors.CONFLICT,
            413: errors.BODY_TOO_LARGE,
            429: errors.RATE_LIMITED,
          } as Record<number, string>
        )[status] ??
        'تعذر تنفيذ الطلب. حاول مرة أخرى.',
    )
    this.status = status
    this.code = code
    this.details = details
  }
}

async function request<T>(
  path: string,
  method = 'GET',
  body?: object,
  headers?: Record<string, string>,
): Promise<T> {
  const multipart = body instanceof FormData
  let response: Response
  try {
    response = await fetch('/api' + path, {
      method,
      credentials: 'same-origin',
      headers: {
        ...(body && !multipart ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      ...(body ? { body: multipart ? body : JSON.stringify(body) } : {}),
    })
  } catch {
    throw new ApiError(0, 'NETWORK', undefined)
  }
  if (response.status === 204) return undefined as T
  const result: unknown = await response.json().catch(() => undefined)
  if (!response.ok) {
    const data =
      typeof result === 'object' && result !== null && 'error' in result ? result.error : null
    const code =
      typeof data === 'object' && data !== null && 'code' in data && typeof data.code === 'string'
        ? data.code
        : ''
    const details =
      typeof data === 'object' && data !== null && 'details' in data ? data.details : undefined
    if (response.status === 401 && code === 'UNAUTHENTICATED' && path !== '/auth/me') {
      window.dispatchEvent(new Event('cyva:session-expired'))
    }
    throw new ApiError(response.status, code, details)
  }
  if (result === undefined) throw new ApiError(response.status, 'INVALID_RESPONSE')
  return result as T
}

function query(params: URLSearchParams) {
  const text = params.toString()
  return text ? '?' + text : ''
}

export function errorMessage(error: unknown) {
  if (error instanceof ApiError && error.status === 0)
    return 'تعذر الاتصال بالخادم. تحقق من الاتصال وحاول مجدداً.'
  return error instanceof ApiError ? error.message : 'حدث خطأ غير متوقع. حاول مرة أخرى.'
}
export const getUser = () => request<{ user: User }>('/auth/me')
export const signIn = (email: string, password: string, admin: boolean) =>
  request<{ user: User }>(admin ? '/auth/admin/login' : '/auth/login', 'POST', { email, password })
export const register = (fullName: string, email: string, password: string) =>
  request<{ user: User }>('/auth/register', 'POST', { fullName, email, password })
export const signOut = () => request<void>('/auth/logout', 'POST')
export const getCategories = (admin = false) =>
  request<{ categories: Category[] }>(admin ? '/admin/categories' : '/categories')
export const getCategory = (id: number) =>
  request<{ category: Category }>('/admin/categories/' + id)
export const saveCategory = (body: FormData, id?: number) =>
  request<{ category: Category }>(
    id === undefined ? '/admin/categories' : '/admin/categories/' + id,
    id === undefined ? 'POST' : 'PATCH',
    body,
  )
export const deleteCategory = (id: number) => request<void>('/admin/categories/' + id, 'DELETE')
export const getProducts = (params = new URLSearchParams(), admin = false) =>
  request<ProductPage>((admin ? '/admin/products' : '/products') + query(params))
export const getProduct = (id: number, admin = false) =>
  request<{ product: Product }>((admin ? '/admin/products/' : '/products/') + id)
export const getRelated = (id: number) =>
  request<{ products: Product[] }>('/products/' + id + '/related')
export const saveProduct = (
  body:
    | FormData
    | ({ expectedVersion: number } & (
        | { stock: number }
        | { discountedPrice: number | null }
        | { isActive: boolean }
        | { isFeatured: boolean }
      )),
  id?: number,
) =>
  request<{ product: Product }>(
    id === undefined ? '/admin/products' : '/admin/products/' + id,
    id === undefined ? 'POST' : 'PATCH',
    body,
  )
export const deleteProduct = (id: number, expectedVersion: number) =>
  request<void>('/admin/products/' + id, 'DELETE', { expectedVersion })
export const getCart = () => request<{ cart: Cart }>('/cart')
export const addCartItem = (productId: number, quantity: number) =>
  request<{ cart: Cart }>('/cart/items', 'POST', { productId, quantity })
export const setCartQuantity = (productId: number, quantity: number) =>
  request<{ cart: Cart }>('/cart/items/' + productId, 'PATCH', { quantity })
export const deleteCartItem = (productId?: number) =>
  request<{ cart: Cart }>(productId === undefined ? '/cart' : '/cart/items/' + productId, 'DELETE')
export const acknowledgePrices = (items: ReviewedItem[]) =>
  request<{ cart: Cart }>('/cart/acknowledge-prices', 'POST', { items })
export const checkout = (items: ReviewedItem[], key: string) =>
  request<{ order: Order; replayed: boolean }>(
    '/orders/checkout',
    'POST',
    { items },
    { 'Idempotency-Key': key },
  )
export const getOrders = (params: URLSearchParams, admin = false) =>
  request<OrderPage>((admin ? '/admin/orders' : '/orders') + query(params))
export const getOrder = (id: number, admin = false) =>
  request<{ order: Order }>((admin ? '/admin/orders/' : '/orders/') + id)
export const changeOrder = (id: number, status: 'COMPLETED' | 'CANCELLED') =>
  request<{ order: Order }>('/admin/orders/' + id + '/status', 'PATCH', { status })
export const getCustomers = (params: URLSearchParams) =>
  request<CustomerPage>('/admin/customers' + query(params))
export const getCustomer = (id: number) => request<{ customer: Customer }>('/admin/customers/' + id)
export const getDashboard = (days: number) => request<Dashboard>('/admin/dashboard?days=' + days)
export const chat = (message: string, history: ConversationEntry[]) =>
  request<AssistantReply>('/assistant/chat', 'POST', { message, history })
