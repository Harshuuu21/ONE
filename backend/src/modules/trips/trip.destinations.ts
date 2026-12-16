export interface Destination {
  name: string;
  country: string;
  alsoKnownAs: string[];
  image: string | null;
  /** Rough return travel from an Indian metro, per person, in rupees. */
  travelPerPerson: number;
  /** Rough stay, food and activities per person per day, in rupees. */
  perPersonPerDay: number;
  activities: string[];
}

const photo = (id: string) => `https://images.unsplash.com/photo-${id}?w=800&auto=format&fit=crop&q=80`;

/** Starter catalogue. Costs are provisional planning estimates, not live prices. */
export const DESTINATIONS: Destination[] = [
  {
    name: 'Goa',
    country: 'India',
    alsoKnownAs: ['panjim', 'panaji'],
    image: null,
    travelPerPerson: 9000,
    perPersonPerDay: 4500,
    activities: [
      'Walk through Fontainhas, the Latin Quarter',
      'Watch the sunset at Palolem beach',
      'Visit the Basilica of Bom Jesus',
      'Take a spice farm tour near Ponda',
      'Kayak through the Sal backwaters',
      'Climb up to Chapora Fort',
    ],
  },
  {
    name: 'Jaipur',
    country: 'India',
    alsoKnownAs: ['rajasthan'],
    image: null,
    travelPerPerson: 7000,
    perPersonPerDay: 3800,
    activities: [
      'Explore Amber Fort in the morning',
      'See Hawa Mahal and the City Palace',
      'Visit the Jantar Mantar observatory',
      'Shop for block prints in Johari Bazaar',
      'Catch the sunset from Nahargarh Fort',
      'Join a Rajasthani cooking class',
    ],
  },
  {
    name: 'Kerala',
    country: 'India',
    alsoKnownAs: ['kochi', 'munnar', 'alleppey', 'alappuzha'],
    image: null,
    travelPerPerson: 10000,
    perPersonPerDay: 4500,
    activities: [
      'Walk around Fort Kochi and its fishing nets',
      'Watch a Kathakali performance',
      'Drive up to the Munnar tea estates',
      'Trek in Eravikulam National Park',
      'Spend a night on an Alleppey houseboat',
      'Relax at Marari beach',
    ],
  },
  {
    name: 'Ladakh',
    country: 'India',
    alsoKnownAs: ['leh'],
    image: null,
    travelPerPerson: 16000,
    perPersonPerDay: 5000,
    activities: [
      'Rest in Leh to get used to the altitude',
      'Visit Shanti Stupa and Leh Palace',
      'Tour Thiksey and Hemis monasteries',
      'Drive over Khardung La to Nubra Valley',
      'Stay by Pangong lake',
      'See where the Indus and Zanskar meet',
    ],
  },
  {
    name: 'Andaman Islands',
    country: 'India',
    alsoKnownAs: ['andaman', 'havelock', 'port blair'],
    image: photo('1544551763-46a013bb70d5'),
    travelPerPerson: 18000,
    perPersonPerDay: 5500,
    activities: [
      'Visit the Cellular Jail',
      'Take the ferry to Havelock Island',
      'Swim at Radhanagar beach',
      'Try a beginner scuba dive',
      'Snorkel at Elephant Beach',
      'See the natural bridge on Neil Island',
    ],
  },
  {
    name: 'Bali',
    country: 'Indonesia',
    alsoKnownAs: ['ubud', 'canggu', 'indonesia'],
    image: null,
    travelPerPerson: 32000,
    perPersonPerDay: 6000,
    activities: [
      'Walk the Tegallalang rice terraces',
      'Visit the Ubud monkey forest and market',
      'See Tanah Lot temple at sunset',
      'Hike Mount Batur for sunrise',
      'Take a day trip to Nusa Penida',
      'Have a beginner surf lesson in Canggu',
    ],
  },
  {
    name: 'Japan',
    country: 'Japan',
    alsoKnownAs: ['tokyo', 'kyoto', 'osaka'],
    image: photo('1493976040374-85c8e12f0c0e'),
    travelPerPerson: 60000,
    perPersonPerDay: 12000,
    activities: [
      'Visit Senso-ji temple early in the morning',
      'See Shibuya Crossing and Meiji Shrine',
      'Take the bullet train to Kyoto',
      'Walk the torii gates at Fushimi Inari',
      'Explore the Arashiyama bamboo grove',
      'Spend an afternoon with the deer in Nara',
      'Eat your way through Dotonbori in Osaka',
      'Take a day trip to Hakone for views of Mount Fuji',
    ],
  },
  {
    name: 'Lisbon',
    country: 'Portugal',
    alsoKnownAs: ['portugal', 'sintra'],
    image: null,
    travelPerPerson: 65000,
    perPersonPerDay: 11000,
    activities: [
      'Ride tram 28 through Alfama',
      'Visit Belém Tower and the Jerónimos Monastery',
      'Take a day trip to the palaces of Sintra',
      'Listen to live fado',
      'Explore LX Factory',
      'Relax on the beach at Cascais',
    ],
  },
  {
    name: 'Swiss Alps',
    country: 'Switzerland',
    alsoKnownAs: ['switzerland', 'zermatt', 'interlaken'],
    image: photo('1464822759023-fed622ff2c3b'),
    travelPerPerson: 70000,
    perPersonPerDay: 18000,
    activities: [
      'Take the Gornergrat railway for Matterhorn views',
      'Hike the Five Lakes trail in Zermatt',
      'Explore the Lauterbrunnen waterfalls',
      'Ride the cable car to Schilthorn',
      'Cruise on Lake Brienz',
      'Walk through old Lucerne',
    ],
  },
  {
    name: 'Tromsø',
    country: 'Norway',
    alsoKnownAs: ['tromso', 'norway', 'northern lights'],
    image: photo('1579033461380-adb47c3eb938'),
    travelPerPerson: 85000,
    perPersonPerDay: 16000,
    activities: [
      'Join a northern lights tour',
      'Ride the Fjellheisen cable car',
      'Visit the Arctic Cathedral',
      'Take a fjord cruise',
      'Meet reindeer with a Sami guide',
      'See the Polar Museum',
    ],
  },
];
