const string = { type: 'string' };
const integer = { type: 'integer' };
const boolean = { type: 'boolean' };
const object = (properties: Record<string, unknown>, required: string[] = []) => ({
  type: 'object',
  properties,
  required,
});
const array = (items: unknown) => ({ type: 'array', items });
const ref = (name: string) => ({ $ref: '#/components/schemas/' + name });
const json = (schema: unknown) => ({ 'application/json': { schema } });
const user = object(
  {
    id: integer,
    fullName: string,
    email: { ...string, format: 'email' },
    role: { ...string, enum: ['ADMIN', 'CUSTOMER'] },
    createdAt: { ...string, format: 'date-time' },
  },
  ['id', 'fullName', 'email', 'role'],
);
const image = object({
  id: integer,
  url: string,
  altText: { ...string, nullable: true },
  width: integer,
  height: integer,
  sortOrder: integer,
});
const category = object({
  id: integer,
  name: string,
  slug: string,
  description: { ...string, nullable: true },
  imageUrl: { ...string, nullable: true },
  productCount: integer,
});
const productFields = {
  categoryId: integer,
  name: string,
  description: string,
  price: integer,
  discountedPrice: { ...integer, nullable: true },
  stock: integer,
  gender: { ...string, enum: ['MEN', 'WOMEN', 'UNISEX'] },
  brand: string,
  material: string,
  color: string,
  style: string,
  careInstructions: string,
  isActive: boolean,
  isFeatured: boolean,
};
const product = object({
  id: integer,
  sku: string,
  version: integer,
  ...productFields,
  category,
  images: array(image),
  effectivePrice: integer,
  discountPercentage: integer,
});
const reviewed = object(
  {
    productId: integer,
    quantity: { ...integer, minimum: 1, maximum: 100 },
    price: integer,
    discountedPrice: { ...integer, nullable: true },
  },
  ['productId', 'quantity', 'price', 'discountedPrice'],
);
const summaries = { subtotal: integer, discountTotal: integer, total: integer };
const order = object({
  id: integer,
  itemCount: integer,
  orderNumber: string,
  status: { ...string, enum: ['CONFIRMED', 'COMPLETED', 'CANCELLED'] },
  ...summaries,
  createdAt: string,
  completedAt: { ...string, nullable: true },
  cancelledAt: { ...string, nullable: true },
  items: array(
    object({
      productId: integer,
      productName: string,
      imageUrl: string,
      quantity: integer,
      originalUnitPrice: integer,
      finalUnitPrice: integer,
      lineTotal: integer,
    }),
  ),
});
const cart = object({
  id: { ...integer, nullable: true },
  ...summaries,
  canCheckout: boolean,
  items: array(
    object({
      productId: integer,
      quantity: integer,
      name: string,
      stock: integer,
      price: integer,
      discountedPrice: { ...integer, nullable: true },
      effectivePrice: integer,
      imageUrl: { ...string, nullable: true },
      availability: {
        ...string,
        enum: ['INACTIVE', 'OUT_OF_STOCK', 'INSUFFICIENT_STOCK', 'AVAILABLE'],
      },
      priceChanged: boolean,
    }),
  ),
});
const envelope = (key: string, schema: unknown) => object({ [key]: schema }, [key]);
const page = (key: string, schema: unknown) =>
  object({
    [key]: array(schema),
    pagination: object({ page: integer, limit: integer, total: integer, totalPages: integer }),
  });
const pagination = [parameter('page', integer), parameter('limit', integer)];
const catalogFilters = [
  ...pagination,
  ...[
    'search',
    'category',
    'gender',
    'availability',
    'featured',
    'active',
    'discounted',
    'sort',
  ].map((name) => parameter(name, string)),
  ...['categoryId', 'minPrice', 'maxPrice'].map((name) => parameter(name, integer)),
];
const orderFilters = [
  ...pagination,
  ...['status', 'search', 'sort'].map((name) => parameter(name, string)),
  parameter('customerId', integer),
];
const multipart = (schema: unknown, multiple = false) => ({
  'application/json': { schema },
  'multipart/form-data': {
    schema: object(
      {
        data: {
          ...string,
          description: 'JSON representation of the request body',
          example: JSON.stringify(schema),
        },
        [multiple ? 'images' : 'image']: multiple
          ? array({ ...string, format: 'binary' })
          : { ...string, format: 'binary' },
      },
      ['data'],
    ),
  },
});
function parameter(name: string, schema: unknown, location = 'query', required = false) {
  return { name, in: location, required, schema };
}
const error = ref('ApiError');
const paths: Record<string, Record<string, unknown>> = {};
function document(
  method: string,
  path: string,
  summary: string,
  role: 'public' | 'signed in' | 'CUSTOMER' | 'ADMIN',
  status: number,
  result: unknown,
  options: { body?: unknown; content?: object; params?: unknown[] } = {},
) {
  const parameters = [...path.matchAll(/\{(\w+)\}/g)].map((match) =>
    parameter(match[1]!, integer, 'path', true),
  );
  const responses: Record<string, object> = {
    [status]:
      status === 204
        ? { description: 'No content' }
        : { description: 'Success', content: json(result) },
  };
  const errors = [
    [400, 'Invalid input'],
    [401, 'Sign-in required'],
    [403, 'Role or origin rejected'],
    [404, 'Resource not found'],
    [409, 'Current data conflicts with request'],
    [413, 'Upload or body too large'],
    [429, 'Rate limit exceeded'],
    [503, 'Provider or authentication unavailable'],
  ];
  for (const [code, description] of errors)
    responses[String(code)] = { description, content: json(error) };
  if (path === '/orders/checkout')
    responses['200'] = { description: 'Previously completed request', content: json(result) };
  (paths[path] ??= {})[method] = {
    summary,
    description: role === 'public' ? 'Public endpoint.' : 'Requires ' + role + '.',
    ...(role === 'public' ? {} : { security: [{ cookieAuth: [] }] }),
    parameters: [...parameters, ...(options.params ?? [])],
    ...(options.body || options.content
      ? { requestBody: { required: true, content: options.content ?? json(options.body) } }
      : {}),
    responses,
  };
}
const credentials = object(
  { email: { ...string, format: 'email' }, password: { ...string, format: 'password' } },
  ['email', 'password'],
);
document('post', '/auth/register', 'Register and sign in', 'public', 201, envelope('user', user), {
  body: object({ ...credentials.properties, fullName: string }, ['fullName', 'email', 'password']),
});
for (const path of ['/auth/login', '/auth/admin/login'])
  document('post', path, 'Sign in', 'public', 200, envelope('user', user), { body: credentials });
document('get', '/auth/me', 'Get session user', 'signed in', 200, envelope('user', user));
document('post', '/auth/logout', 'Clear session cookie', 'public', 204, null);
document(
  'get',
  '/categories',
  'List visible collections',
  'public',
  200,
  envelope('categories', array(category)),
);
document('get', '/products', 'Browse products', 'public', 200, page('products', product), {
  params: catalogFilters,
});
document(
  'get',
  '/products/{id}',
  'Read product details',
  'public',
  200,
  envelope('product', product),
);
document(
  'get',
  '/products/{id}/related',
  'List related products',
  'public',
  200,
  envelope('products', array(product)),
);
document(
  'get',
  '/admin/categories',
  'List categories',
  'ADMIN',
  200,
  envelope('categories', array(category)),
);
document(
  'get',
  '/admin/categories/{id}',
  'Read category',
  'ADMIN',
  200,
  envelope('category', category),
);
const categoryBody = object({
  name: string,
  description: { ...string, nullable: true },
  removeImage: boolean,
});
document(
  'post',
  '/admin/categories',
  'Create category',
  'ADMIN',
  201,
  envelope('category', category),
  { content: multipart({ ...categoryBody, required: ['name'] }) },
);
document(
  'patch',
  '/admin/categories/{id}',
  'Update category',
  'ADMIN',
  200,
  envelope('category', category),
  { content: multipart(categoryBody) },
);
document('delete', '/admin/categories/{id}', 'Delete unused category', 'ADMIN', 204, null);
document('get', '/admin/products', 'List inventory', 'ADMIN', 200, page('products', product), {
  params: catalogFilters,
});
document('get', '/admin/products/{id}', 'Read product', 'ADMIN', 200, envelope('product', product));
document(
  'post',
  '/admin/products',
  'Create product and images',
  'ADMIN',
  201,
  envelope('product', product),
  {
    content: multipart(
      object({ ...productFields, sku: string }, [
        'categoryId',
        'name',
        'description',
        'price',
        'stock',
      ]),
      true,
    ),
  },
);
document(
  'patch',
  '/admin/products/{id}',
  'Update versioned product and image order',
  'ADMIN',
  200,
  envelope('product', product),
  {
    content: multipart(
      object({ ...productFields, expectedVersion: integer, keepImageIds: array(integer) }, [
        'expectedVersion',
      ]),
      true,
    ),
  },
);
document('delete', '/admin/products/{id}', 'Delete unreferenced product', 'ADMIN', 204, null, {
  body: object({ expectedVersion: integer }, ['expectedVersion']),
});
document('get', '/cart', 'Read cart', 'CUSTOMER', 200, envelope('cart', cart));
document('post', '/cart/items', 'Add cart quantity', 'CUSTOMER', 200, envelope('cart', cart), {
  body: object({ productId: integer, quantity: integer }, ['productId', 'quantity']),
});
document(
  'patch',
  '/cart/items/{productId}',
  'Set cart quantity',
  'CUSTOMER',
  200,
  envelope('cart', cart),
  { body: object({ quantity: integer }, ['quantity']) },
);
for (const path of ['/cart/items/{productId}', '/cart/items', '/cart'])
  document(
    'delete',
    path,
    'Remove cart line or clear cart',
    'CUSTOMER',
    200,
    envelope('cart', cart),
  );
const reviewBody = object({ items: array(reviewed) }, ['items']);
document(
  'post',
  '/cart/acknowledge-prices',
  'Acknowledge current cart prices',
  'CUSTOMER',
  200,
  envelope('cart', cart),
  { body: reviewBody },
);
document(
  'post',
  '/orders/checkout',
  'Place or recover an idempotent order',
  'CUSTOMER',
  201,
  object({ order, replayed: boolean }),
  {
    body: reviewBody,
    params: [parameter('Idempotency-Key', { ...string, format: 'uuid' }, 'header', true)],
  },
);
for (const [path, role] of [
  ['/orders', 'CUSTOMER'],
  ['/admin/orders', 'ADMIN'],
] as const) {
  document('get', path, 'List orders', role, 200, page('orders', order), {
    params: role === 'ADMIN' ? orderFilters : orderFilters.slice(0, 3),
  });
  document('get', path + '/{id}', 'Read order', role, 200, envelope('order', order));
}
document(
  'patch',
  '/admin/orders/{id}/status',
  'Complete or cancel a confirmed order',
  'ADMIN',
  200,
  envelope('order', order),
  { body: object({ status: { ...string, enum: ['COMPLETED', 'CANCELLED'] } }, ['status']) },
);
const customer = object({
  ...user.properties,
  totalOrders: integer,
  totalPurchases: integer,
  recentOrders: array(order),
});
document(
  'get',
  '/admin/customers',
  'List customers and spending',
  'ADMIN',
  200,
  page('customers', customer),
  { params: [...pagination, parameter('search', string), parameter('sort', string)] },
);
document(
  'get',
  '/admin/customers/{id}',
  'Read customer and recent orders',
  'ADMIN',
  200,
  envelope('customer', customer),
);
document(
  'get',
  '/admin/dashboard',
  'Get sales and inventory statistics',
  'ADMIN',
  200,
  object({
    totalRevenue: integer,
    totalOrders: integer,
    totalProducts: integer,
    activeProducts: integer,
    totalCustomers: integer,
    days: integer,
    sales: array(object({ date: string, revenue: integer, orders: integer })),
    orderStatuses: object({ CONFIRMED: integer, COMPLETED: integer, CANCELLED: integer }),
    stockAlerts: array(product),
    recentOrders: array(order),
  }),
  { params: [parameter('days', { ...integer, enum: [7, 30, 90] })] },
);
const assistantChatInput = object(
  {
    message: { ...string, minLength: 1, maxLength: 1000 },
    history: {
      ...array(
        object(
          {
            role: { ...string, enum: ['user', 'assistant'] },
            content: { ...string, minLength: 1, maxLength: 1000 },
          },
          ['role', 'content'],
        ),
      ),
      maxItems: 12,
    },
    budget: {
      ...integer,
      minimum: 1,
      maximum: 2147483647,
      nullable: true,
      description:
        'Explicit SYP budget. Null clears an earlier budget. Omit to use conversation context.',
    },
    budgetMode: { ...string, enum: ['combined', 'per-item'] },
  },
  ['message'],
);
document(
  'post',
  '/assistant/chat',
  'Chat with the Gemini shopping assistant or request catalog recommendations',
  'CUSTOMER',
  200,
  object({
    message: string,
    mode: { ...string, enum: ['none', 'alternatives', 'combination'] },
    products: array(
      object({
        id: integer,
        name: string,
        price: integer,
        category: string,
        imageUrl: { ...string, nullable: true },
        productUrl: string,
        quantity: { ...integer, description: 'Included for combinations.' },
      }),
    ),
    combinedTotal: { ...integer, description: 'Current total in SYP, included for combinations.' },
  }),
  {
    content: {
      'application/json': {
        schema: assistantChatInput,
        examples: {
          arabicGreeting: { value: { message: 'مرحبا' } },
          combinedBudget: { value: { message: 'بدي ساعة وقلادة سوا بـ 500 ليرة' } },
          followUp: {
            value: {
              message: 'Actually, increase my budget to 700 SYP.',
              history: [{ role: 'user', content: 'A watch and necklace together under 500 SYP.' }],
            },
          },
          perItemBudget: {
            value: {
              message: 'بدي ساعة وقلادة، كل قطعة ما تتجاوز 300',
              budget: 300,
              budgetMode: 'per-item',
            },
          },
        },
      },
    },
  },
);

export const apiPaths = paths;
export const apiComponents = {
  securitySchemes: { cookieAuth: { type: 'apiKey', in: 'cookie', name: 'cyva_access_token' } },
  schemas: {
    ApiError: object(
      {
        error: object({ code: string, message: string, details: object({}) }, ['code', 'message']),
      },
      ['error'],
    ),
  },
};
