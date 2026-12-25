# Putting the server online

To use your own laptop instead, see [LAPTOP_SERVER.md](LAPTOP_SERVER.md).

This puts ONE's server on [Render](https://render.com) and its database on [Neon](https://neon.com), both in Singapore. The app then works anywhere, not only next to your computer.

It is for **private testing**. No SMS provider is connected, so only the numbers you invite can sign in, each with a code you give them. Sandbox mode stays off: it shows the sign-in code to anyone who asks, and the server refuses to start with it on a public address.

## 1. Push the code

Render builds from GitHub, so commit and push everything to `main` first.

## 2. Make the database

1. Sign up at [neon.com](https://neon.com) and create a project. Choose the region **AWS Asia Pacific (Singapore)**. It cannot be changed later.
2. Press **Connect**, turn **Connection pooling** off, and copy the connection string. It starts with `postgresql://`.

Treat this string like a password. Never put it in a file that goes to GitHub.

## 3. Make the invite codes

```powershell
npm --prefix backend run tester:invite -- 9876543210 9123456780
```

Use your own number and your testers' numbers. Keep the line it prints. Each entry is `number:code`, and the code is what that person types to sign in.

## 4. Start the server

1. Sign up at [render.com](https://render.com) with GitHub.
2. Choose **New**, then **Blueprint**, and pick this repository. Render reads `render.yaml`.
3. It asks for two values: `DATABASE_URL` is the string from step 2, and `INVITED_TESTERS` is the line from step 3.
4. Apply it, wait for the build, and copy the address of `one-server`. It ends in `.onrender.com`.
5. Open that address with `/health/ready` at the end. It should say `"status":"ok"`.

The tables are created on the first start, and updated on every later one.

## 5. Build the app for that server

```powershell
$env:MOBILE_API_URL = "https://your-address.onrender.com/api"; npm --prefix frontend run build:mobile
```

Then open `frontend/android` in Android Studio, choose **Build**, then **Generate APKs**, and send `app-debug.apk` to your testers.

To go back to the server on your computer:

```powershell
Remove-Item Env:MOBILE_API_URL; npm --prefix frontend run build:mobile
```

## Later

- **Invite someone:** add their entry to `INVITED_TESTERS` under Environment on Render, separated by a comma, and save.
- **Remove someone:** delete their entry. They cannot sign in again, but a phone already signed in stays signed in for up to 30 days after its last use.
- **Become an administrator**, to handle reported posts. Sign in once first, then:

```powershell
$env:DATABASE_URL = "your connection string"; npm --prefix backend run admin:grant -- 9876543210; Remove-Item Env:DATABASE_URL
```

## What the free plans cannot do

- Render puts a free server to sleep after 15 quiet minutes. The next request then takes about a minute. Payments wait on the phone and are sent once it wakes.
- Hourly jobs, such as daily summaries, run only while the server is awake.
- Neon's free database stops for the rest of the month if it uses up its monthly hours.
- Render says not to use free servers for production. Move both to paid plans before a public launch.

## Signing the app

Google Play only accepts an app signed with your own key. Make it once, outside the project, and keep a copy somewhere safe. If you lose it, you may not be able to update the app.

1. In Android Studio choose **Build**, then **Generate Signed App Bundle or APK**, then **Create new**.
2. Create `frontend/android/keystore.properties` with these four lines. Git ignores this file.

```
storeFile=C:/path/to/your-key.jks
storePassword=...
keyAlias=...
keyPassword=...
```

3. Build with `./gradlew bundleRelease` in `frontend/android`.

## Before the public can use it

- An SMS provider for sign-in codes. Indian rules need your sender name and message registered first (DLT).
- A lawyer's view on keeping members' financial data in Singapore. Neither service lists a region in India.
- Database backups, and a [signed release](#signing-the-app) of the app.
