import { lucknowRestaurants } from './lucknowData'

export const restaurants = [
  {
    id: 'naan-beyond',
    name: 'Naan & Beyond',
    cuisine: 'Modern Indian',
    location: 'Gomti Nagar, Lucknow',
    rating: '4.8',
    reviews: 486,
    eta: '25–32 min',
    price: '₹₹',
    isOpen: true,
    status: 'Open now',
    cover: 'https://images.unsplash.com/photo-1515003197210-e0cd71810b5f?auto=format&fit=crop&w=1600&q=85',
    avatar: 'NB',
    accent: '#ff795c',
    story: 'Regional Awadhi and North Indian flavours, plated with a little more drama.',
    tags: ['North Indian', 'Vegetarian friendly', 'Popular nearby'],
    sources: { google: '4.6', zomato: '4.5', swiggy: '4.7', craveo: '4.8' },
  },
  {
    id: 'hako-ramen',
    name: 'Hako Ramen',
    cuisine: 'Japanese',
    location: 'Aliganj, Lucknow',
    rating: '4.9',
    reviews: 712,
    eta: '28–36 min',
    price: '₹₹₹',
    isOpen: true,
    status: 'Open now',
    cover: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=1600&q=85',
    avatar: 'HR',
    accent: '#9fd8d1',
    story: 'Slow broth, springy noodles, and no shortcuts.',
    tags: ['Ramen', 'Late night', 'Chef-led'],
    sources: { google: '4.8', zomato: '4.6', swiggy: '4.7', craveo: '4.9' },
  },
  {
    id: 'melt-bakehouse',
    name: 'Melt Bakehouse',
    cuisine: 'Bakery & Desserts',
    location: 'Mahanagar, Lucknow',
    rating: '4.7',
    reviews: 328,
    eta: '20–28 min',
    price: '₹₹',
    isOpen: true,
    status: 'Fresh batches now',
    cover: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=1600&q=85',
    avatar: 'MB',
    accent: '#d4b3f4',
    story: 'Small-batch bakes for very serious sweet tooth energy.',
    tags: ['Desserts', 'Freshly baked', 'Vegetarian'],
    sources: { google: '4.6', zomato: '4.5', swiggy: '4.6', craveo: '4.7' },
  },
  {
    id: 'bun-maska-club',
    name: 'Bun Maska Club',
    cuisine: 'Cafe & Comfort Food',
    location: 'Hazratganj, Lucknow',
    rating: '4.6',
    reviews: 241,
    eta: '22–30 min',
    price: '₹₹',
    isOpen: true,
    status: 'Open now',
    cover: 'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=1600&q=85',
    avatar: 'BM',
    accent: '#f6bd4b',
    story: 'The corner cafe you wish was around every corner.',
    tags: ['Cafe', 'All-day breakfast', 'Comfort food'],
    sources: { google: '4.5', zomato: '4.4', swiggy: '4.5', craveo: '4.6' },
  },
]

export const menuItems = [
  { id: 'paneer-01', restaurantId: 'naan-beyond', name: 'Crispy Chili Paneer', description: 'Smoky char, crunchy edges, and a hit of house chili oil.', price: 320, label: 'Most watched', category: 'Small plates', image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=900&q=85', vegetarian: true, spice: 3, prepMinutes: 18, variants: [{ name: 'Regular', delta: 0 }, { name: 'Party Pack', delta: 220 }] },
  { id: 'naan-01', restaurantId: 'naan-beyond', name: 'Garlic Butter Naan', description: 'Tandoor-blistered naan with garlic, butter, and coriander.', price: 150, label: 'Crowd favourite', category: 'From the tandoor', image: 'https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?auto=format&fit=crop&w=900&q=85', vegetarian: true, spice: 1, prepMinutes: 12, variants: [{ name: 'Single', delta: 0 }, { name: '2 Pieces', delta: 120 }] },
  { id: 'thali-01', restaurantId: 'naan-beyond', name: 'Sunday Thali, Reimagined', description: 'Six little bowls of comfort, one very happy table.', price: 680, label: 'New this week', category: 'Mains', image: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=85', vegetarian: true, spice: 2, prepMinutes: 25, variants: [{ name: 'Classic', delta: 0 }, { name: 'Royal', delta: 180 }] },
  { id: 'ramen-01', restaurantId: 'hako-ramen', name: 'Midnight Miso Ramen', description: 'Silky broth, springy noodles, and the best rainy-day mood.', price: 560, label: 'Late-night icon', category: 'Ramen', image: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=900&q=85', vegetarian: false, spice: 2, prepMinutes: 22, variants: [{ name: 'Regular', delta: 0 }, { name: 'Extra Chashu', delta: 140 }] },
  { id: 'gyoza-01', restaurantId: 'hako-ramen', name: 'Yuzu Chicken Gyoza', description: 'Crisp bottoms, juicy filling, and a bright yuzu dip.', price: 340, label: 'Popular', category: 'Small plates', image: 'https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=900&q=85', vegetarian: false, spice: 1, prepMinutes: 16, variants: [{ name: '6 pcs', delta: 0 }, { name: '10 pcs', delta: 160 }] },
  { id: 'cake-01', restaurantId: 'melt-bakehouse', name: 'Pistachio Tres Leches', description: 'Cold, creamy, and gone in three spoonfuls. No regrets.', price: 420, label: 'Internet favourite', category: 'Cakes', image: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=900&q=85', vegetarian: true, spice: 0, prepMinutes: 10, freshBatch: { active: true, label: 'Fresh cold tray · 8 left' }, variants: [{ name: 'Slice', delta: 0 }, { name: 'Tub (500g)', delta: 420 }] },
  { id: 'bun-01', restaurantId: 'bun-maska-club', name: 'The Butter Chicken Bun', description: 'A soft milk bun, slow-cooked chicken, and green chutney.', price: 240, label: 'Most reordered', category: 'Club classics', image: 'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=900&q=85', vegetarian: false, spice: 1, prepMinutes: 15, variants: [{ name: 'Single', delta: 0 }, { name: 'Combo + Chai', delta: 90 }] },

  // Complete menus for all Lucknow catalog restaurants (lk-001 to lk-008)
  { id: 'lk-001-1', restaurantId: 'lk-001', name: 'Lucknowi Seekh Kebab Platter', description: 'Charcoal-seared minced kebab with ulte tawe ka paratha and mint chutney.', price: 340, label: 'Most watched', category: 'Kebabs & Grills', image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=900&q=85', vegetarian: false, spice: 3, prepMinutes: 20, freshBatch: { active: true, label: 'Live charcoal batch · 11 left' }, variants: [{ name: 'Half (2 pcs)', delta: 0 }, { name: 'Full (4 pcs)', delta: 260 }] },
  { id: 'lk-001-2', restaurantId: 'lk-001', name: 'Subz Shammi & Sheermal', description: 'Crisp spiced lentil patties paired with warm saffron-kissed sheermal.', price: 240, label: 'Veg signature', category: 'Kebabs & Grills', image: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=85', vegetarian: true, spice: 2, prepMinutes: 18, variants: [{ name: '2 pcs + 1 Sheermal', delta: 0 }, { name: '4 pcs + 2 Sheermal', delta: 180 }] },
  { id: 'lk-002-1', restaurantId: 'lk-002', name: 'Awadhi Mutton Dum Biryani', description: 'Saffron basmati sealed over slow dum with burhani raita.', price: 380, label: 'Dum special', category: 'Biryani & Mains', image: 'https://images.unsplash.com/photo-1563379091339-03246963d51a?auto=format&fit=crop&w=900&q=85', vegetarian: false, spice: 2, prepMinutes: 25, freshBatch: { active: true, label: 'Fresh dum handi opened · 9 left' }, variants: [{ name: 'Single Handi', delta: 0 }, { name: 'Family Handi', delta: 340 }] },
  { id: 'lk-002-2', restaurantId: 'lk-002', name: 'Kathal Dum Biryani', description: 'Tender spiced jackfruit layered with kewra and crispy birista.', price: 290, label: 'Veg favourite', category: 'Biryani & Mains', image: 'https://images.unsplash.com/photo-1563379091339-03246963d51a?auto=format&fit=crop&w=900&q=85', vegetarian: true, spice: 2, prepMinutes: 22, variants: [{ name: 'Single Handi', delta: 0 }, { name: 'Family Handi', delta: 250 }] },
  { id: 'lk-003-1', restaurantId: 'lk-003', name: 'Royal Tokri Basket Chaat', description: 'Crisp potato basket loaded with dahi, pomegranate, chutneys, and sev.', price: 160, label: 'Aminabad icon', category: 'Chaat & Street', image: 'https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?auto=format&fit=crop&w=900&q=85', vegetarian: true, spice: 2, prepMinutes: 12, variants: [{ name: 'Regular', delta: 0 }, { name: 'Jain / No Onion', delta: 0 }] },
  { id: 'lk-003-2', restaurantId: 'lk-003', name: 'Palak Patta Crisp Chaat', description: 'Flash-fried spinach leaves with chilled sweet yogurt and tamarind glaze.', price: 140, label: 'Under ₹200', category: 'Chaat & Street', image: 'https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?auto=format&fit=crop&w=900&q=85', vegetarian: true, spice: 1, prepMinutes: 10, variants: [{ name: 'Regular', delta: 0 }, { name: 'Extra Dahi', delta: 20 }] },
  { id: 'lk-004-1', restaurantId: 'lk-004', name: 'Heritage Galouti Kebab Set', description: 'Four melt-in-mouth galouti kebabs with two roomali rotis.', price: 320, label: 'Chef legacy', category: 'Kebabs & Grills', image: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=85', vegetarian: false, spice: 2, prepMinutes: 20, freshBatch: { active: true, label: 'Fresh tawa drop · 6 left' }, variants: [{ name: '4 pcs', delta: 0 }, { name: '8 pcs + 4 Roomali', delta: 280 }] },
  { id: 'lk-004-2', restaurantId: 'lk-004', name: 'Paneer Pasanda Mughlai', description: 'Stuffed paneer triangles in rich cashew-saffron gravy.', price: 280, label: 'Vegetarian', category: 'Biryani & Mains', image: 'https://images.unsplash.com/photo-1515003197210-e0cd71810b5f?auto=format&fit=crop&w=900&q=85', vegetarian: true, spice: 1, prepMinutes: 22, variants: [{ name: 'Half', delta: 0 }, { name: 'Full', delta: 190 }] },
  { id: 'lk-005-1', restaurantId: 'lk-005', name: 'Hazratganj Bun Maska & Chai', description: 'Toasted brioche bun slathered with whipped white butter and cardamom chai.', price: 170, label: 'Morning ritual', category: 'Café & Breakfast', image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=85', vegetarian: true, spice: 0, prepMinutes: 10, variants: [{ name: 'With Chai', delta: 0 }, { name: 'With Cold Coffee', delta: 60 }] },
  { id: 'lk-005-2', restaurantId: 'lk-005', name: 'Smoked Mushroom & Herb Toast', description: 'Sourdough toast topped with garlic mushrooms and soft herbs.', price: 260, label: 'Fresh batch', category: 'Café & Breakfast', image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=85', vegetarian: true, spice: 1, prepMinutes: 15, variants: [{ name: 'Regular', delta: 0 }, { name: 'With Poached Egg', delta: 50 }] },
  { id: 'lk-006-1', restaurantId: 'lk-006', name: 'Saffron Malai Kulfi Falooda', description: 'Hand-churned kesar kulfi with rose vermicelli and crushed pistachios.', price: 190, label: 'Midnight drop', category: 'Desserts & Bakery', image: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=900&q=85', vegetarian: true, spice: 0, prepMinutes: 10, freshBatch: { active: true, label: 'Chilled matka batch · 14 left' }, variants: [{ name: 'Cup', delta: 0 }, { name: 'Matka Family', delta: 180 }] },
  { id: 'lk-006-2', restaurantId: 'lk-006', name: 'Cardamom Shahi Tukda', description: 'Caramelized milk bread drenched in reduced saffron rabri.', price: 210, label: 'Crowd favourite', category: 'Desserts & Bakery', image: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=900&q=85', vegetarian: true, spice: 0, prepMinutes: 12, variants: [{ name: 'Regular', delta: 0 }, { name: 'Double Rabri', delta: 60 }] },
  { id: 'lk-007-1', restaurantId: 'lk-007', name: 'Lucknowi Veg Comfort Bowl', description: 'Subz biryani, dal makhani, paneer tikka, and garlic naan.', price: 295, label: 'Pure veg', category: 'Biryani & Mains', image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=85', vegetarian: true, spice: 2, prepMinutes: 18, variants: [{ name: 'Regular', delta: 0 }, { name: 'Deluxe Thali', delta: 130 }] },
  { id: 'lk-007-2', restaurantId: 'lk-007', name: 'Charred Broccoli & Corn Tikka', description: 'Tandoor-roasted veggies in smoky hung curd marinade.', price: 245, label: 'High protein', category: 'Small plates', image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=85', vegetarian: true, spice: 2, prepMinutes: 16, variants: [{ name: 'Half', delta: 0 }, { name: 'Full', delta: 175 }] },
  { id: 'lk-008-1', restaurantId: 'lk-008', name: 'Midnight Butter Chicken Roll', description: 'Flaky paratha wrapped around smoky butter chicken and pickled onions.', price: 230, label: 'After 11 PM', category: 'Club classics', image: 'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=900&q=85', vegetarian: false, spice: 2, prepMinutes: 15, variants: [{ name: 'Single', delta: 0 }, { name: 'Double Roll', delta: 190 }] },
  { id: 'lk-008-2', restaurantId: 'lk-008', name: 'Loaded Chili Cheese Kulcha', description: 'Crispy stuffed kulcha oozing cheddar, green chili, and garlic butter.', price: 195, label: 'Late-night hit', category: 'Small plates', image: 'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=900&q=85', vegetarian: true, spice: 3, prepMinutes: 14, variants: [{ name: 'Regular', delta: 0 }, { name: 'Extra Cheese', delta: 45 }] },
]

export const reels = [
  { id: 'reel-01', restaurantId: 'naan-beyond', menuItemId: 'paneer-01', creator: 'Naan & Beyond', creatorType: 'Restaurant', source: 'Restaurant', caption: 'The crackle before the first bite.', duration: '0:18', views: '18.4K', likes: 2400, image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=1200&q=90', accent: '#ff795c' },
  { id: 'reel-02', restaurantId: 'hako-ramen', menuItemId: 'ramen-01', creator: 'Maya eats Lucknow', creatorType: 'Customer', source: 'Verified order', caption: 'Rain outside. Miso inside.', duration: '0:23', views: '9.8K', likes: 1120, image: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=1200&q=90', accent: '#9fd8d1' },
  { id: 'reel-03', restaurantId: 'melt-bakehouse', menuItemId: 'cake-01', creator: 'Melt Bakehouse', creatorType: 'Restaurant', source: 'Fresh batch', caption: 'A little milk, a lot of pistachio.', duration: '0:15', views: '14.1K', likes: 1680, image: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=1200&q=90', accent: '#d4b3f4' },
  { id: 'reel-04', restaurantId: 'bun-maska-club', menuItemId: 'bun-01', creator: 'Arjun’s lunch break', creatorType: 'Customer', source: 'Verified order', caption: 'The bun that fixed my Monday.', duration: '0:20', views: '7.2K', likes: 890, image: 'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=1200&q=90', accent: '#f6bd4b' },
  { id: 'reel-05', restaurantId: 'lk-001', menuItemId: 'lk-001-1', creator: 'Awadh Smoke House', creatorType: 'Restaurant', source: 'Fresh batch', caption: 'Charcoal smoke rising off fresh seekh in Gomti Nagar.', duration: '0:19', views: '22.3K', likes: 3100, image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=1200&q=90', accent: '#ff795c' },
  { id: 'reel-06', restaurantId: 'lk-002', menuItemId: 'lk-002-1', creator: 'Dastarkhwan 2.0', creatorType: 'Restaurant', source: 'Fresh batch', caption: 'Breaking the parda seal on tonight’s saffron dum biryani.', duration: '0:24', views: '31.5K', likes: 4210, image: 'https://images.unsplash.com/photo-1563379091339-03246963d51a?auto=format&fit=crop&w=1200&q=90', accent: '#f6bd4b' },
  { id: 'reel-07', restaurantId: 'lk-003', menuItemId: 'lk-003-1', creator: 'Zoya in Aminabad', creatorType: 'Customer', source: 'Verified order', caption: 'One tokri chaat, three chutneys, zero quiet bites.', duration: '0:16', views: '15.9K', likes: 1940, image: 'https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?auto=format&fit=crop&w=1200&q=90', accent: '#d4b3f4' },
  { id: 'reel-08', restaurantId: 'lk-004', menuItemId: 'lk-004-1', creator: 'Chowk Kebab Lab', creatorType: 'Restaurant', source: 'Fresh batch', caption: 'Thirty-two spices folded into silk-soft galouti.', duration: '0:21', views: '27.4K', likes: 3620, image: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1200&q=90', accent: '#9fd8d1' },
  { id: 'reel-09', restaurantId: 'lk-005', menuItemId: 'lk-005-1', creator: 'Ganj & Grain', creatorType: 'Restaurant', source: 'Restaurant', caption: 'Warm bun maska and steaming elaichi chai in Hazratganj.', duration: '0:14', views: '8.7K', likes: 970, image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=90', accent: '#b9de74' },
  { id: 'reel-10', restaurantId: 'lk-006', menuItemId: 'lk-006-1', creator: 'Malai & Co.', creatorType: 'Restaurant', source: 'Fresh batch', caption: 'Cold saffron kulfi falooda poured to order.', duration: '0:17', views: '11.4K', likes: 1450, image: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=1200&q=90', accent: '#f6bd4b' },
  { id: 'reel-11', restaurantId: 'lk-007', menuItemId: 'lk-007-1', creator: 'The Veg Table', creatorType: 'Restaurant', source: 'Restaurant', caption: 'Five comfort dishes packed warm in one Lucknowi bowl.', duration: '0:18', views: '6.8K', likes: 740, image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=1200&q=90', accent: '#9fd8d1' },
  { id: 'reel-12', restaurantId: 'lk-008', menuItemId: 'lk-008-1', creator: 'Rohan late shift', creatorType: 'Customer', source: 'Verified order', caption: '1:15 AM butter chicken roll rescue in Gomti Nagar.', duration: '0:15', views: '12.1K', likes: 1310, image: 'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=1200&q=90', accent: '#d4b3f4' },
]

const normalizeLucknowRestaurant = (restaurant) => ({
  id: restaurant.id,
  name: restaurant.name,
  cuisine: restaurant.cuisine,
  location: `${restaurant.areaLabel}, Lucknow`,
  rating: restaurant.rating,
  reviews: restaurant.reviewCount,
  eta: restaurant.eta,
  price: restaurant.price,
  isOpen: Boolean(restaurant.open),
  status: restaurant.open ? 'Open now' : 'Closed',
  cover: restaurant.cover,
  avatar: restaurant.name.slice(0, 2).toUpperCase(),
  accent: restaurant.color,
  story: restaurant.featured,
  tags: [restaurant.areaLabel, restaurant.category, restaurant.orderMode].filter(Boolean),
  sources: restaurant.sources,
})

const getLucknowRestaurant = (id) => {
  const match = lucknowRestaurants.find((restaurant) => restaurant.id === id)
  return match ? normalizeLucknowRestaurant(match) : null
}

export const getRestaurant = (id) =>
  restaurants.find((restaurant) => restaurant.id === id) ||
  getLucknowRestaurant(id) ||
  restaurants[0]

export const getMenuForRestaurant = (id) => menuItems.filter((item) => item.restaurantId === id)
export const getReelsForRestaurant = (id) => reels.filter((reel) => reel.restaurantId === id)
export const getMenuItem = (id) => menuItems.find((item) => item.id === id) || menuItems[0]
export const getReel = (id) => reels.find((reel) => reel.id === id) || reels[0]
