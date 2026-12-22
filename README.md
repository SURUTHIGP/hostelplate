# HostelPlate

A group food ordering web app for a hostel.

## Try it now (one computer)
1. Unzip, then open `index.html` in Chrome or Edge.
2. Sign up, start a group order, then copy the invite link into a **new tab**. That tab is your friend.

Payments are simulated in this mode.

## Make it work across phones (about 20 minutes)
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
