export const demoBites = [
  {
    id: 'bite-1',
    restaurantId: 'naan-beyond',
    menuItemId: 'paneer-01',
    name: 'Crispy Chili Paneer',
    partner: 'Naan & Beyond',
    location: 'Gomti Nagar · 1.2 km',
    category: 'Spicy',
    price: '₹320 for two',
    unitPrice: 320,
    vegetarian: true,
    prepMinutes: 18,
    rating: '4.8',
    time: '12 min ago',
    sourceType: 'Restaurant',
    description: 'Smoky char, crunchy edges, and a hit of house chili oil.',
    image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=1200&q=85',
    accent: '#ff795c',
    saves: 128,
    likes: 412,
  },
  {
    id: 'bite-2',
    restaurantId: 'bun-maska-club',
    menuItemId: 'bun-01',
    name: 'The Butter Chicken Bun',
    partner: 'Bun Maska Club',
    location: 'Hazratganj · 2.4 km',
    category: 'Must try',
    price: '₹240 for two',
    unitPrice: 240,
    vegetarian: false,
    prepMinutes: 15,
    rating: '4.6',
    time: '38 min ago',
    sourceType: 'Verified order',
    description: 'A soft milk bun, slow-cooked chicken, and a little green chutney.',
    image: 'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=1200&q=85',
    accent: '#f6bd4b',
    saves: 96,
    likes: 308,
  },
  {
    id: 'bite-3',
    restaurantId: 'hako-ramen',
    menuItemId: 'ramen-01',
    name: 'Midnight Miso Ramen',
    partner: 'Hako Ramen',
    location: 'Aliganj · 3.1 km',
    category: 'Late night',
    price: '₹560 for two',
    unitPrice: 560,
    vegetarian: false,
    prepMinutes: 22,
    rating: '4.9',
    time: '1 hr ago',
    sourceType: 'Creator',
    description: 'Silky broth, springy noodles, and the best kind of rainy-day mood.',
    image: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=1200&q=85',
    accent: '#9fd8d1',
    saves: 214,
    likes: 677,
  },
  {
    id: 'bite-4',
    restaurantId: 'melt-bakehouse',
    menuItemId: 'cake-01',
    name: 'Pistachio Tres Leches',
    partner: 'Melt Bakehouse',
    location: 'Mahanagar · 4.0 km',
    category: 'Sweet tooth',
    price: '₹420 for two',
    unitPrice: 420,
    vegetarian: true,
    prepMinutes: 10,
    rating: '4.7',
    time: '2 hrs ago',
    sourceType: 'Fresh batch',
    description: 'Cold, creamy, and gone in three spoonfuls. No regrets.',
    image: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=1200&q=85',
    accent: '#d4b3f4',
    saves: 154,
    likes: 529,
  },
  {
    id: 'bite-5',
    restaurantId: 'lk-003',
    menuItemId: 'lk-003-1',
    name: 'Royal Tokri Basket Chaat',
    partner: 'Aminabad Chaat Co.',
    location: 'Aminabad · 2.1 km',
    category: 'Must try',
    price: '₹160',
    unitPrice: 160,
    vegetarian: true,
    prepMinutes: 12,
    rating: '4.9',
    time: '2 hrs ago',
    sourceType: 'Verified order',
    description: 'Crisp potato basket packed with dahi, pomegranate, and tangy chutneys.',
    image: 'https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?auto=format&fit=crop&w=1200&q=85',
    accent: '#b9de74',
    saves: 189,
    likes: 540,
  },
  {
    id: 'bite-6',
    restaurantId: 'lk-001',
    menuItemId: 'lk-001-1',
    name: 'Lucknowi Seekh Kebab Platter',
    partner: 'Awadh Smoke House',
    location: 'Gomti Nagar · 1.6 km',
    category: 'Spicy',
    price: '₹340',
    unitPrice: 340,
    vegetarian: false,
    prepMinutes: 20,
    rating: '4.8',
    time: '3 hrs ago',
    sourceType: 'Chef plating',
    description: 'Charcoal-seared seekh kebabs paired with ulte tawe ka paratha and mint chutney.',
    image: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1200&q=85',
    accent: '#ff795c',
    saves: 142,
    likes: 389,
  },
]

export const categories = ['For you', 'Spicy', 'Must try', 'Late night', 'Sweet tooth']

export function getSavedIds() {
  try {
    return JSON.parse(localStorage.getItem('craveo:saved') || '[]')
  } catch {
    return []
  }
}

export function toggleSaved(id) {
  const current = getSavedIds()
  const next = current.includes(id) ? current.filter((savedId) => savedId !== id) : [...current, id]
  localStorage.setItem('craveo:saved', JSON.stringify(next))
  return next
}

export function getLikedIds() {
  try {
    return JSON.parse(localStorage.getItem('craveo:liked') || '[]')
  } catch {
    return []
  }
}

export function toggleLiked(id) {
  const current = getLikedIds()
  const next = current.includes(id) ? current.filter((likedId) => likedId !== id) : [...current, id]
  localStorage.setItem('craveo:liked', JSON.stringify(next))
  return next
}
