// Places shown on Explore. Each one exists in the hotel search and has an airport.
export type Place = { city: string; country: string; airport: string; tagline: string; colors: [string, string, string]; icon: string };

export const PLACES: Place[] = [
  { city: "Bali", country: "Indonesia", airport: "DPS", tagline: "Temples, rice terraces and sunsets", colors: ["#F59E0B", "#EA580C", "#7C2D12"], icon: "sunny" },
  { city: "Tokyo", country: "Japan", airport: "NRT", tagline: "Neon nights and quiet shrines", colors: ["#F472B6", "#BE185D", "#3B0764"], icon: "flower" },
  { city: "Langkawi", country: "Malaysia", airport: "LGK", tagline: "Island hopping and cable cars", colors: ["#2DD4BF", "#0E7490", "#083344"], icon: "boat" },
  { city: "Bangkok", country: "Thailand", airport: "BKK", tagline: "Street food and river temples", colors: ["#FBBF24", "#D97706", "#451A03"], icon: "restaurant" },
  { city: "Penang", country: "Malaysia", airport: "PEN", tagline: "Heritage streets and hawker food", colors: ["#60A5FA", "#1D4ED8", "#172554"], icon: "color-palette" },
  { city: "Singapore", country: "Singapore", airport: "SIN", tagline: "Gardens, skyline and shopping", colors: ["#34D399", "#047857", "#022C22"], icon: "leaf" },
];
