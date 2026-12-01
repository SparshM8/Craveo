require('dotenv').config();
const connectDB = require('./db');
const Restaurant = require('../models/restaurant.model');
const MenuItem = require('../models/menu-item.model');

const SEED_RESTAURANTS = [
    {
        name: 'Awadh Smoke House',
        slug: 'lk-001',
        city: 'Lucknow',
        area: 'gomti-nagar',
        cuisines: ['Awadhi', 'Kebabs'],
        description: 'Charcoal-seared seekh, kakori, and slow-simmered Awadhi plates in Gomti Nagar.',
        address: 'Vibhuti Khand, Gomti Nagar, Lucknow',
        location: { type: 'Point', coordinates: [81.0032, 26.8633] },
        openNow: true,
        status: 'open',
        priceBand: '₹₹',
        etaMinutes: { min: 25, max: 35 },
        coverImageUrl: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=1000&q=85',
        ratings: {
            google: { rating: 4.6, count: 1840 },
            zomato: { rating: 4.5, count: 940 },
            swiggy: { rating: 4.7, count: 1210 },
            craveo: { rating: 4.9, count: 312 }
        },
        menu: [
            { name: 'Lucknowi Seekh Kebab Platter', description: 'Smoked minced kebab with mint-coriander chutney and ulte tawe ka paratha.', category: 'Kebabs', priceMinor: 34000, vegetarian: false, spiceLevel: 3 },
            { name: 'Galouti Melt Slider', description: 'Melt-in-mouth spiced kebab on saffron paratha.', category: 'Kebabs', priceMinor: 28000, vegetarian: false, spiceLevel: 2 },
            { name: 'Subz Shammi & Sheermal', description: 'Crisp lentil-yam patties paired with warm sweet saffron bread.', category: 'Awadhi', priceMinor: 24000, vegetarian: true, spiceLevel: 2 }
        ]
    },
    {
        name: 'Dastarkhwan 2.0',
        slug: 'lk-002',
        city: 'Lucknow',
        area: 'hazratganj',
        cuisines: ['Mughlai', 'Biryani'],
        description: 'Dum biryani sealed in dough and opened fresh for every dinner table.',
        address: 'Lalbagh, Hazratganj, Lucknow',
        location: { type: 'Point', coordinates: [80.9422, 26.8489] },
        openNow: true,
        status: 'open',
        priceBand: '₹₹',
        etaMinutes: { min: 30, max: 40 },
        coverImageUrl: 'https://images.unsplash.com/photo-1563379091339-03246963d51a?auto=format&fit=crop&w=1000&q=85',
        ratings: {
            google: { rating: 4.5, count: 2310 },
            zomato: { rating: 4.4, count: 1450 },
            swiggy: { rating: 4.6, count: 1620 },
            craveo: { rating: 4.8, count: 420 }
        },
        menu: [
            { name: 'Awadhi Mutton Dum Biryani', description: 'Long-grain saffron basmati sealed over slow dum with burhani raita.', category: 'Biryani', priceMinor: 38000, vegetarian: false, spiceLevel: 2 },
            { name: 'Kathal Dum Biryani', description: 'Tender jackfruit layered with caramelized onions and kewra.', category: 'Biryani', priceMinor: 29000, vegetarian: true, spiceLevel: 2 },
            { name: 'Shahi Tukda', description: 'Crisp ghee-toasted bread steeped in reduced rabri and pistachios.', category: 'Desserts', priceMinor: 16000, vegetarian: true, spiceLevel: 0 }
        ]
    },
    {
        name: 'Aminabad Chaat Co.',
        slug: 'lk-003',
        city: 'Lucknow',
        area: 'aminabad',
        cuisines: ['Chaat', 'Street food'],
        description: 'Basket chaat, crisp palak patta, and sweet-tangy tamarind theatre.',
        address: 'Gadbadjhala Lane, Aminabad, Lucknow',
        location: { type: 'Point', coordinates: [80.9277, 26.8473] },
        openNow: true,
        status: 'open',
        priceBand: '₹',
        etaMinutes: { min: 20, max: 30 },
        coverImageUrl: 'https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?auto=format&fit=crop&w=1000&q=85',
        ratings: {
            google: { rating: 4.7, count: 968 },
            zomato: { rating: 4.6, count: 610 },
            swiggy: { rating: 4.8, count: 780 },
            craveo: { rating: 4.9, count: 285 }
        },
        menu: [
            { name: 'Royal Tokri Basket Chaat', description: 'Crisp potato basket loaded with dahi, pomegranate, chutneys, and sev.', category: 'Chaat', priceMinor: 16000, vegetarian: true, spiceLevel: 2 },
            { name: 'Matar Kulcha Plate', description: 'Slow-cooked white peas topped with ginger juliennes and buttered kulcha.', category: 'Chaat', priceMinor: 12000, vegetarian: true, spiceLevel: 2 }
        ]
    }
];

async function runSeed() {
    await connectDB();
    for (const entry of SEED_RESTAURANTS) {
        const { menu, ...restaurantData } = entry;
        const restaurant = await Restaurant.findOneAndUpdate(
            { slug: restaurantData.slug },
            restaurantData,
            { new: true, upsert: true, setDefaultsOnInsert: true }
        );
        await MenuItem.deleteMany({ restaurant: restaurant._id });
        await MenuItem.insertMany(menu.map((item) => ({ ...item, restaurant: restaurant._id })));
    }
    console.log(`Seeded ${SEED_RESTAURANTS.length} Lucknow restaurants and menus.`);
}

if (require.main === module) {
    runSeed()
        .then(() => process.exit(0))
        .catch((error) => {
            console.error('Seed failed:', error);
            process.exit(1);
        });
}

module.exports = { runSeed, SEED_RESTAURANTS };
