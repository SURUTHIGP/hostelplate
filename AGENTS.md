# HostelPlate project notes

A hostel group food ordering web app. Plain HTML, CSS and JavaScript, with no build step.

## Run
Open index.html, or serve the folder: `python -m http.server 8000`.

## Files
- server.js: the backend (accounts, groups, validation). Serves the app too. `node server.js`
- app.js: pages (menu, group, order, discount, wallet), login, actions
- store.js: accounts and shared data (browser test mode, or Firebase)
- data.js: restaurants, items and offer rules
- styles.css: theme
- config.js: Firebase settings
- firestore.rules: database security

## Rules to keep
- Discount needs 6 people who each pay at least Rs 70, with payment confirmed by the organiser.
- Shared delivery needs 5 people.
- Payments are a demo. Do not add UPI IDs or bank details.
- The background is a mild white.
- Keep the HostelPlate name and design. Do not copy another company's branding.
