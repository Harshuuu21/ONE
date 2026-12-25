# Running ONE from your laptop

This runs ONE as a real server on your own computer, apart from the development copy. It has its own database, settings and backups in `backend/.live`, which never goes to GitHub.

It is for **private testing**. No SMS provider is connected. Either practise with one fixed code, or invite the numbers that may sign in.

## Everyday commands

| What | Command |
| --- | --- |
| Put the newest code live | `npm --prefix backend run live -- deploy` |
| Start, stop, check | `npm --prefix backend run live -- start` (or `stop`, `status`) |
| Invite someone | `npm --prefix backend run live -- invite 9876543210` |
| Remove an invite | `npm --prefix backend run live -- uninvite 9876543210` |
| Practise with a fixed code | `npm --prefix backend run live -- practice 123456` (or `off`) |
| Let phones on your Wi-Fi in | `npm --prefix backend run live -- wifi on` (or `off`) |
| Back up now | `npm --prefix backend run live -- backup` |
| Bring a backup back | `npm --prefix backend run live -- restore .live/backups/<file>` |
| Start with Windows | `npm --prefix backend run live -- autostart on` (or `off`) |

The website is at `http://localhost:4000`. The API and the database accept connections from this computer only.

## Practice mode

Everything can be tried without paying for SMS and without a bank account:

- Any mobile number signs in with the fixed code, which is shown on screen.
- Settings has **Sample data**, and Accounts has invented banks.
- In the Android app, **Automatic tracking** has **Try a test payment**. It reads a made-up bank message exactly like a real one.

Practice has its own database, so nothing made up mixes with real members. It turns itself off when the server gets a public address.

## What it does by itself

- Starts the API, the website or the database again when one of them stops.
- Backs up the database every day and keeps the last 14. They are on the same disk, so copy one somewhere else now and then.
- Deletes used sign-in codes, old sessions and old sign-in records.

## Trying the Android app

```powershell
$env:MOBILE_API_URL = "http://localhost:4000/api"; npm --prefix frontend run build:mobile; Remove-Item Env:MOBILE_API_URL
```

Connect the phone or emulator, run `adb reverse tcp:4000 tcp:4000`, then install the app from Android Studio.

## A preview app for phones on your Wi-Fi

This needs no cable. The laptop must be on, and the phone must be on the same Wi-Fi. Messages between them are not encrypted, so it works in practice mode only.

1. `npm --prefix backend run live -- practice 123456`
2. `npm --prefix backend run live -- wifi on`. It prints the address, such as `http://192.168.1.2:4000`.
3. Build the app with `MOBILE_API_URL` set to that address with `/api` at the end.
4. Copy `frontend/android/app/build/outputs/apk/debug/app-debug.apk` to `backend/.live/one-preview.apk`, then stop and start the server.
5. On the phone, open `http://192.168.1.2:4000/one-preview.apk` and install it.

If tracking is refused with "Restricted setting": phone Settings, Apps, ONE, three dots, **Allow restricted settings**.

When the router gives the laptop another address, build the app again. Reserving the address in the router avoids that. Turn it off with `wifi off` on a Wi-Fi you share with strangers.

## Reaching it from other places

Phones on mobile data or another Wi-Fi cannot reach your laptop. For that you need a tunnel, a service that gives your laptop an `https` address. Once you have one:

1. `npm --prefix backend run live -- address https://your-address`
2. Build the app again with `MOBILE_API_URL` set to `https://your-address/api`.

The address must stay the same. When it changes, the app has to be built and installed again.

## What a laptop cannot do

- It has to stay on, awake and online. While it is not, nobody can use ONE. Phones keep payments and send them later.
- It is one computer on one home connection. If the disk fails, everything since your last copied backup is gone.
- In a load test it handled about 20 people opening the app every second. At 60 a second, many were refused.
