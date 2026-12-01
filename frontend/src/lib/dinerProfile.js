const PROFILE_KEY = 'craveo:diner-profile'
const BITE_REVIEWS_KEY = 'craveo:bite-reviews'
const RESTAURANT_REVIEWS_KEY = 'craveo:restaurant-reviews'

const DEFAULT_PROFILE = {
  vegDefault: false,
  addresses: [
    { id: 'addr-1', label: 'Home', line: 'Vibhuti Khand, Gomti Nagar · Lucknow', isDefault: true },
    { id: 'addr-2', label: 'Work', line: 'Hazratganj Main Road · Lucknow', isDefault: false },
  ],
}

export function getDinerProfile() {
  try {
    const parsed = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null')
    if (!parsed || !Array.isArray(parsed.addresses) || parsed.addresses.length === 0) {
      return DEFAULT_PROFILE
    }
    return parsed
  } catch {
    return DEFAULT_PROFILE
  }
}

export function saveDinerProfile(profile) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
  return profile
}

export function getDefaultAddress() {
  const profile = getDinerProfile()
  const match = profile.addresses.find((a) => a.isDefault) || profile.addresses[0]
  return match?.line || 'Vibhuti Khand, Gomti Nagar · Lucknow'
}

export function getLocalBiteReviews(biteId) {
  try {
    const map = JSON.parse(localStorage.getItem(BITE_REVIEWS_KEY) || '{}')
    return Array.isArray(map[biteId]) ? map[biteId] : []
  } catch {
    return []
  }
}

export function saveLocalBiteReview(biteId, review) {
  try {
    const map = JSON.parse(localStorage.getItem(BITE_REVIEWS_KEY) || '{}')
    const current = Array.isArray(map[biteId]) ? map[biteId] : []
    map[biteId] = [review, ...current.filter((r) => r._id !== review._id)]
    localStorage.setItem(BITE_REVIEWS_KEY, JSON.stringify(map))
    return map[biteId]
  } catch {
    return [review]
  }
}

export function getLocalRestaurantReviews(restaurantId) {
  try {
    const map = JSON.parse(localStorage.getItem(RESTAURANT_REVIEWS_KEY) || '{}')
    return Array.isArray(map[restaurantId]) ? map[restaurantId] : []
  } catch {
    return []
  }
}

export function saveLocalRestaurantReview(restaurantId, review) {
  try {
    const map = JSON.parse(localStorage.getItem(RESTAURANT_REVIEWS_KEY) || '{}')
    const current = Array.isArray(map[restaurantId]) ? map[restaurantId] : []
    map[restaurantId] = [review, ...current.filter((r) => r._id !== review._id)]
    localStorage.setItem(RESTAURANT_REVIEWS_KEY, JSON.stringify(map))
    return map[restaurantId]
  } catch {
    return [review]
  }
}
