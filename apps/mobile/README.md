# EW Travel app (iOS and Android)

Expo SDK 58 with Expo Router. It uses the same server as the website through `/api/v1`.

```sh
cd apps/mobile
npm install
npx expo start
```

Scan the QR code with Expo Go (Android) or the Camera app (iPhone). The phone must be on the same Wi-Fi as the computer.

The app needs the address of the website server. Start the website with `npm run dev` in the repository root, then
start the app with that address:

```sh
EXPO_PUBLIC_API_URL=http://192.168.1.20:3000 npx expo start   # the computer's Wi-Fi address
```

Without it the app uses `http://localhost:3000`, or `http://10.0.2.2:3000` on the Android emulator.

What is in this base app:

- Explore: services, trending destinations, corporate and SOS entry points.
- Flights: airport search, dates, travellers and cabin; results with sorting and fares.
- Hotels: destination, dates, one room with child ages; results with the full stay price.
- Trips: the signed-in customer's bookings (`GET /api/v1/bookings`), each with a link to the SOS numbers for its country.
- Trip planner (from Explore): the travel assistant (`POST /api/v1/assistant`). Emergencies open the SOS screen.
- SOS: open without logging in. The checked numbers from `GET /api/v1/sos` are saved on the phone at every start with
  signal, so they show in flight mode. The country comes from the trip, the phone's location (optional) or a search.
  Tapping a number opens the phone's dialler. EW Travel support is shown apart from the official services.
- Profile: log in and out. The session token is kept in the phone's secure storage.

Booking, payment and documents open on the website for now. Holiday packages, activities and transfers show a
coming-soon screen. The app has its own `node_modules` and lockfile and is not an npm workspace, because Expo pins
its own React version.

Checks: `npx tsc --noEmit` and `npx expo-doctor`.
