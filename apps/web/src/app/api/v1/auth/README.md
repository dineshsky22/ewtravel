# /api/v1/auth

For the iOS and Android apps. The website uses its own forms and a cookie, not these routes.

The apps send the session token as `Authorization: Bearer <token>` and keep it in the phone's secure storage
(Keychain on iOS, Keystore on Android). Customer sessions last 30 days, staff sessions 12 hours.

| Method | Path | Body | Answer |
| --- | --- | --- | --- |
| POST | `/register` | `fullName, email, password, phone?, locale?, platform` | `201 { token, expiresAt, user }` |
| POST | `/login` | `email, password, platform` | `200 { token, expiresAt, user }` |
| POST | `/logout` | none, Bearer token | `204` |
| GET | `/me` | none, Bearer token | `200 { user }` |
| POST | `/password/forgot` | `email` | `202`, the same whether or not the account exists |
| POST | `/password/reset` | `token, password` | `204`, and every session of the account is signed out |

`platform` is `ios` or `android`. Errors look like `{ "error": { "code", "message", "fields"? } }`.
