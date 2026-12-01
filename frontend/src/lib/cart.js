import api from './api'

const CART_KEY = 'craveo:cart'
const ORDER_KEY = 'craveo:orders'

export const PROMO_CODES = {
  CRAVE50: { code: 'CRAVE50', label: 'Flat ₹50 off above ₹199', type: 'flat', value: 50, minSubtotal: 199 },
  LUCKNOW20: { code: 'LUCKNOW20', label: '20% off (up to ₹120) above ₹249', type: 'percent', value: 20, maxDiscount: 120, minSubtotal: 249 },
}

function safeWriteStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Private browsing / quota exceeded should not crash checkout UI.
  }
}

export function getCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY) || 'null') || { restaurantId: null, items: [] }
  } catch {
    return { restaurantId: null, items: [] }
  }
}

export function saveCart(cart) {
  safeWriteStorage(CART_KEY, cart)
  try {
    window.dispatchEvent(new Event('craveo:cart-updated'))
  } catch {
    // ignore event dispatch errors in restricted contexts
  }
  return cart
}

export function makeCartLineId(itemId, selectedOption = '') {
  return selectedOption ? `${itemId}::${selectedOption}` : itemId
}

export function addToCart(item, restaurantId, meta = {}) {
  const current = getCart()
  const base = current.restaurantId && current.restaurantId !== restaurantId
    ? { restaurantId, items: [] }
    : { ...current, restaurantId }
  const selectedOption = meta.selectedOption || item.selectedOption || ''
  const reelId = meta.reelId || item.reelId || ''
  const lineId = makeCartLineId(item.id, selectedOption)
  const existing = base.items.find((cartItem) => makeCartLineId(cartItem.itemId, cartItem.selectedOption) === lineId)

  const items = existing
    ? base.items.map((cartItem) => (
      makeCartLineId(cartItem.itemId, cartItem.selectedOption) === lineId
        ? { ...cartItem, quantity: cartItem.quantity + 1, reelId: cartItem.reelId || reelId }
        : cartItem
    ))
    : [
      ...base.items,
      {
        lineId,
        itemId: item.id,
        name: item.name,
        selectedOption,
        reelId,
        price: item.price,
        image: item.image,
        quantity: 1,
      },
    ]

  return saveCart({ ...base, items })
}

export function updateCartItem(lineOrItemId, quantity) {
  const current = getCart()
  const matches = (item) => (item.lineId || makeCartLineId(item.itemId, item.selectedOption)) === lineOrItemId || item.itemId === lineOrItemId
  const items = quantity <= 0
    ? current.items.filter((item) => !matches(item))
    : current.items.map((item) => (matches(item) ? { ...item, quantity } : item))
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

export function getLocalReelAnalytics() {
  const orders = getOrders().filter((o) => o.status !== 'cancelled')
  const reelMap = new Map()
  orders.forEach((order) => {
    const ids = new Set([order.reelId, ...(order.items || []).map((i) => i.reelId)].filter(Boolean))
    ids.forEach((rId) => {
      const entry = reelMap.get(rId) || { reelId: rId, orders: 0, revenue: 0 }
      entry.orders += 1
      entry.revenue += order.total || 0
      reelMap.set(rId, entry)
    })
  })
  return {
    totalOrders: orders.length,
    totalRevenue: orders.reduce((sum, o) => sum + (o.total || 0), 0),
    attributedOrders: orders.filter((o) => o.reelId || o.items?.some((i) => i.reelId)).length,
    topReels: Array.from(reelMap.values()).sort((a, b) => b.revenue - a.revenue),
  }
}

export function createLocalOrder(cart, restaurant, options = {}) {
  const mode = options.mode || 'delivery'
  const bill = calculateBill(cart, mode, options.promoCode || '')
  const primaryReelId = options.reelId || cart.items.find((i) => i.reelId)?.reelId || ''
  const order = {
    id: `CRV-${Date.now().toString().slice(-6)}`,
    isPreviewOrder: true,
    restaurantId: restaurant.id,
    restaurantName: restaurant.name,
    items: cart.items,
    mode,
    deliveryAddress: mode === 'delivery' ? (options.deliveryAddress || 'Gomti Nagar, Lucknow') : 'Self pickup at counter',
    instructions: options.instructions || '',
    paymentMethod: options.paymentMethod || 'upi',
    paymentStatus: options.paymentMethod === 'cod' ? 'pending' : 'preview',
    promoCode: bill.appliedPromo,
    reelId: primaryReelId,
    subtotal: bill.subtotal,
    deliveryFee: bill.delivery,
    discount: bill.discount,
    taxes: bill.taxes,
    total: bill.total,
    status: 'confirmed',
    createdAt: new Date().toISOString(),
    eta: mode === 'pickup' ? '18–24 min' : restaurant.eta,
  }
  safeWriteStorage(ORDER_KEY, [order, ...getOrders()])
  clearCart()
  return order
}

export function updateLocalOrderStatus(orderId, status) {
  const orders = getOrders()
  const updated = orders.map((order) => (
    (order.id === orderId || order._id === orderId) ? { ...order, status } : order
  ))
  safeWriteStorage(ORDER_KEY, updated)
  return updated
}

export async function placeOrder(cart, restaurant, options = {}) {
  const primaryReelId = options.reelId || cart.items.find((i) => i.reelId)?.reelId || ''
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
      reelId: primaryReelId || undefined,
      idempotencyKey: options.idempotencyKey || `idemp-${Date.now()}`,
    })

    let finalOrder = data.order
    if (finalOrder?.paymentStatus === 'pending_payment' && data.paymentIntent?.provider === 'craveo_sandbox') {
      const verifyRes = await api.post(`/api/orders/${finalOrder._id || finalOrder.orderNumber}/payment/verify`, {
        sandboxStatus: 'paid',
      })
      finalOrder = verifyRes.data.order
    }

    clearCart()
    return { order: finalOrder, source: 'live' }
  } catch (error) {
    if (error.response && (error.response.status >= 500 || (error.response.status >= 400 && error.response.status !== 401 && error.response.status !== 404))) {
      throw error
    }
    if (options.requireLive) {
      throw error
    }
    return { order: createLocalOrder(cart, restaurant, options), source: 'local' }
  }
}
