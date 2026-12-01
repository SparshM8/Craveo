import api from './api'

const CART_KEY = 'craveo:cart'
const ORDER_KEY = 'craveo:orders'

export const PROMO_CODES = {
  CRAVE50: { code: 'CRAVE50', label: 'Flat ₹50 off above ₹199', type: 'flat', value: 50, minSubtotal: 199 },
  LUCKNOW20: { code: 'LUCKNOW20', label: '20% off (up to ₹120) above ₹249', type: 'percent', value: 20, maxDiscount: 120, minSubtotal: 249 },
}

export function getCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY) || 'null') || { restaurantId: null, items: [] }
  } catch {
    return { restaurantId: null, items: [] }
  }
}

export function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart))
  window.dispatchEvent(new Event('craveo:cart-updated'))
  return cart
}

export function addToCart(item, restaurantId) {
  const current = getCart()
  const base = current.restaurantId && current.restaurantId !== restaurantId
    ? { restaurantId, items: [] }
    : { ...current, restaurantId }
  const existing = base.items.find((cartItem) => cartItem.itemId === item.id)
  const items = existing
    ? base.items.map((cartItem) => cartItem.itemId === item.id ? { ...cartItem, quantity: cartItem.quantity + 1 } : cartItem)
    : [...base.items, { itemId: item.id, name: item.name, price: item.price, image: item.image, quantity: 1 }]
  return saveCart({ ...base, items })
}

export function updateCartItem(itemId, quantity) {
  const current = getCart()
  const items = quantity <= 0
    ? current.items.filter((item) => item.itemId !== itemId)
    : current.items.map((item) => item.itemId === itemId ? { ...item, quantity } : item)
  return saveCart({ ...current, items, restaurantId: items.length ? current.restaurantId : null })
}

export function clearCart() {
  return saveCart({ restaurantId: null, items: [] })
}

export function cartCount(cart = getCart()) {
  return cart.items.reduce((sum, item) => sum + item.quantity, 0)
}

export function cartSubtotal(cart = getCart()) {
  return cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0)
}

export function calculateBill(cart = getCart(), mode = 'delivery', promoCode = '') {
  const subtotal = cartSubtotal(cart)
  const delivery = !subtotal || mode === 'pickup' || subtotal >= 499 ? 0 : 40
  const normalizedCode = String(promoCode || '').trim().toUpperCase()
  const rule = PROMO_CODES[normalizedCode]
  let discount = 0
  let promoError = ''

  if (normalizedCode) {
    if (!rule) {
      promoError = 'Try CRAVE50 or LUCKNOW20'
    } else if (subtotal < rule.minSubtotal) {
      promoError = `Add ₹${rule.minSubtotal - subtotal} more to unlock ${rule.code}`
    } else if (rule.type === 'flat') {
      discount = Math.min(rule.value, subtotal)
    } else {
      discount = Math.min(Math.round((subtotal * rule.value) / 100), rule.maxDiscount || subtotal)
    }
  }

  const taxable = Math.max(0, subtotal - discount)
  const taxes = taxable ? Math.round(taxable * 0.05) : 0
  const total = Math.max(0, taxable + delivery + taxes)
  return { subtotal, delivery, discount, taxes, total, appliedPromo: discount > 0 ? normalizedCode : '', promoError }
}

export function getOrders() {
  try {
    return JSON.parse(localStorage.getItem(ORDER_KEY) || '[]')
  } catch {
    return []
  }
}

export function createLocalOrder(cart, restaurant, options = {}) {
  const mode = options.mode || 'delivery'
  const bill = calculateBill(cart, mode, options.promoCode || '')
  const order = {
    id: `CRV-${Date.now().toString().slice(-6)}`,
    restaurantId: restaurant.id,
    restaurantName: restaurant.name,
    items: cart.items,
    mode,
    deliveryAddress: mode === 'delivery' ? (options.deliveryAddress || 'Gomti Nagar, Lucknow') : 'Self pickup at counter',
    instructions: options.instructions || '',
    paymentMethod: options.paymentMethod || 'upi',
    promoCode: bill.appliedPromo,
    subtotal: bill.subtotal,
    deliveryFee: bill.delivery,
    discount: bill.discount,
    taxes: bill.taxes,
    total: bill.total,
    status: 'confirmed',
    createdAt: new Date().toISOString(),
    eta: mode === 'pickup' ? '18–24 min' : restaurant.eta,
  }
  localStorage.setItem(ORDER_KEY, JSON.stringify([order, ...getOrders()]))
  clearCart()
  return order
}

export function updateLocalOrderStatus(orderId, status) {
  const orders = getOrders()
  const updated = orders.map((order) => (
    (order.id === orderId || order._id === orderId) ? { ...order, status } : order
  ))
  localStorage.setItem(ORDER_KEY, JSON.stringify(updated))
  return updated
}

export async function placeOrder(cart, restaurant, options = {}) {
  try {
    const { data } = await api.post('/api/orders', {
      restaurantId: restaurant.id,
      restaurantName: restaurant.name,
      items: cart.items,
      mode: options.mode || 'delivery',
      deliveryAddress: options.deliveryAddress || '',
      instructions: options.instructions || '',
      promoCode: options.promoCode || '',
      paymentMethod: options.paymentMethod || 'upi',
      eta: options.mode === 'pickup' ? '18–24 min' : restaurant.eta,
      reelId: options.reelId,
      idempotencyKey: options.idempotencyKey,
    })
    clearCart()
    return { order: data.order, source: 'live' }
  } catch (error) {
    if (error.response && error.response.status >= 400 && error.response.status !== 401 && error.response.status !== 404) {
      throw error
    }
    return { order: createLocalOrder(cart, restaurant, options), source: 'local' }
  }
}
