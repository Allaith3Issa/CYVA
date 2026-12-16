export function effectivePrice(product: { price: number; discountedPrice: number | null }) {
  return product.discountedPrice ?? product.price;
}
