# HostelPlate

A group food ordering web app for a hostel.

## Try it now (one computer)
1. Unzip, then open `index.html` in Chrome or Edge.
2. Sign up, start a group order, then copy the invite link into a **new tab**. That tab is your friend.

Payments are simulated in this mode.

## Use the invite link on phones (same Wi-Fi)
1. Install Node.js from nodejs.org.
2. Double-click `start.bat` (Windows), or run `node server.js` in this folder.
3. Create the group on the computer and share the link. Friends on the same Wi-Fi open it on their phones.

If Windows asks, allow Node.js on private networks. If phones cannot connect, hostel Wi-Fi may block devices from seeing each other: connect the computer and phones to one phone's hotspot. Keep the server window open. This is for a demo: the connection is not encrypted, so do not use real passwords.

## Put the backend online (Render)
The Node server is the backend and also serves the app, so one deployment is enough.
1. Upload this whole folder to a GitHub repository.
2. On render.com choose **New > Web Service**, connect the repository, and use the settings from `render.yaml` (Start command: `node server.js`).
3. Open the address Render gives you, which is HTTPS. Invite links now work on any phone.

Notes:
- Data is kept in `data.json`. On Render's free plan the disk is erased on every redeploy and restart, so groups and accounts disappear. Add a persistent disk and set `DATA_DIR` to its path, or move to a database such as Firebase, before real use.
- The free plan sleeps when idle, so the first visit can take about a minute.
- Backend checks: passwords hashed with scrypt, login limited to 8 failures per 15 minutes, sessions expire after 30 days, groups are deleted after 7 days, and item ids and quantities are validated against `data.js`.
- Still missing for real use: payment verification, password reset, and a privacy notice.

## Make it work from anywhere with Firebase instead (about 20 minutes)
1. Go to console.firebase.google.com and create a project (the free Spark plan is enough for a test).
2. **Authentication > Sign-in method:** enable **Email/Password**.
3. **Firestore Database:** create a database. Open **Rules**, paste in `firestore.rules`, and publish.
4. **Project settings > Your apps > Web:** register an app and copy the `firebaseConfig` object.
5. In `config.js`, replace `firebase: null` with `firebase: { ...your settings... }`.
6. Upload the whole folder to a web host. The easiest way is app.netlify.com/drop: drag the folder in.
7. Open the web address on your phone, start a group and send the link to a friend.

## Payments
Payments are a demo. The QR code holds plain text and no money moves, so no UPI ID or bank account is needed. The organiser taps "Confirm payment received" to continue the flow.

## Before real customers use it
This is a pilot version. It still needs:
- A payment gateway with server-side verification
- Restaurant and delivery partner screens
- A privacy notice and deleting old group data
- Food business, payment and tax requirements checked

Anyone with a group link can see the names and orders in that group.
The budget screen only tracks spending on that phone. It does not hold money.
Restaurants and prices are samples: edit them in `data.js`.
