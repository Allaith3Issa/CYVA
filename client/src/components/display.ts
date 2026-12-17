import type { Category, Gender, OrderStatus, ReviewedItem } from '../types'

const numbers = new Intl.NumberFormat('ar-SY-u-nu-latn')
const dates = new Intl.DateTimeFormat('ar-SY-u-nu-latn', { dateStyle: 'medium' })
export const digits = (value: number) => numbers.format(value)
export const money = (value: number) => digits(value) + ' ل.س'
export const date = (value: string) => dates.format(new Date(value))

export const categoryLabels: Record<string, string> = {
  watches: 'الساعات',
  necklaces: 'القلائد',
  belts: 'الأحزمة',
  'prayer-beads': 'المسابح',
}
export const categoryImage: Record<string, string> = {
  watches: '/images/category-watches.webp',
  necklaces: '/images/category-necklaces.webp',
  belts: '/images/category-belts.webp',
  'prayer-beads': '/images/category-prayer-beads.webp',
}
export const categoryName = (category: Pick<Category, 'slug' | 'name'>) =>
  Object.hasOwn(categoryLabels, category.slug) ? categoryLabels[category.slug] : category.name
export const genders: Record<Gender, string> = { MEN: 'رجالي', WOMEN: 'نسائي', UNISEX: 'للجميع' }
export const statuses: Record<OrderStatus, string> = {
  CONFIRMED: 'مؤكد',
  COMPLETED: 'مكتمل',
  CANCELLED: 'ملغى',
}
export function reviewItems(items: ReviewedItem[]) {
  return items.map(({ productId, quantity, price, discountedPrice }) => ({
    productId,
    quantity,
    price,
    discountedPrice,
  }))
}
export function internalReturn(path: unknown) {
  return typeof path === 'string' &&
    /^\/(?![/\\])/.test(path) &&
    !path.includes('\\') &&
    !/^\/(?:admin|login|register)(?:[/?#]|$)/.test(path)
    ? path
    : '/'
}
