export const VEHICLES = [
  {
    id: 'auto',
    name: 'AUTO',
    capacity: 3,
    baseFare: 30,
    perKm: 13,
    etaMin: 3,
    ecoRating: 'Eco Friendly',
    ecoScore: 8.6,
    comfort: 7,
    tagline: 'Affordable & nimble for everyday city rides',
    image: '/images/vehicle-auto.jpg',
  },
  {
    id: 'car',
    name: 'CAR',
    capacity: 4,
    baseFare: 50,
    perKm: 17,
    etaMin: 4,
    ecoRating: 'Low Emission',
    ecoScore: 7.4,
    comfort: 8,
    tagline: 'Comfortable AC sedan for work, family & airport trips',
    image: '/images/vehicle-car.jpg',
  },
  {
    id: 'suv',
    name: 'SUV',
    capacity: 6,
    baseFare: 85,
    perKm: 24,
    etaMin: 6,
    ecoRating: 'Group Comfort',
    ecoScore: 6.5,
    comfort: 9,
    tagline: 'Spacious 6-seater built for groups & extra luggage',
    image: '/images/vehicle-suv.jpg',
  },
];

export function getVehicleById(id) {
  return VEHICLES.find((v) => v.id === id) || VEHICLES[0];
}

export function suggestUpgradeVehicle(partySize) {
  const sorted = [...VEHICLES].sort((a, b) => a.capacity - b.capacity);
  return sorted.find((v) => v.capacity >= partySize) || VEHICLES[VEHICLES.length - 1];
}
