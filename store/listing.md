# Eel Escape: Google Play store listing

Everything to paste into Play Console (Grow > Store presence > Main store listing),
plus the answers for the forms under Policy > App content.

## App name (30 characters max)

Eel Escape: Puzzle & Aquarium

## Short description (80 characters max)

Slide the glowing eels free, one by one, then fill your own aquarium with fish.

## Full description (4,000 characters max)

Untangle the deep. Every eel faces a way out, but they're all in each other's way. Work out the right order, slide them free one by one, and clear the board.

Eel Escape is a calm, clever puzzle game with 600 levels, four new daily puzzles every day, and an aquarium of your own to build as you play.

🐍 SIMPLE TO PLAY, HARD TO MASTER
• Tap an eel to send it swimming out, or slide it part of the way to make room for another.
• Each eel can only leave the way its head is pointing.
• Every level can be solved, and the game tells you the fewest moves it takes.

🌊 SIX REGIONS OF THE DEEP
• Kelp Shallows: learn the ropes.
• Jellyfish Bay: see-through eels, and sliding eels part of the way so others can pass.
• Crystal Reef: eels bounce off reflectors and round corners.
• Whirlpool: turn the reflectors yourself to aim eels at a way out.
• Sunken Wreck: rest an eel on a plate to open gates of the same colour.
• Mirror Lagoon: twin eels that always move together.
Four difficulties, from Easy to Insane, with 25 levels in every region, each with its own colours.

📅 DAILY PICTURE PUZZLES
• Four new puzzles every day, Easy to Insane, in the colours of a hidden picture.
• Solve the Insane puzzle to reveal the day's picture, made entirely of eels.
• Missed a day? Catch up on the last week's puzzles.

🐠 BUILD YOUR AQUARIUM
• Earn pearls for every level and daily puzzle you solve: bigger puzzles pay more.
• Solve 3 levels a day for a daily bonus that grows with your streak, with a big bonus every 7th day.
• Start a Pearl Rush for double pearls for 10 minutes.
• Buy as many goldfish, tropical and marine tanks as you like.
• Fill them with fish, swaying plants and decorations, from snails and guppies to a reef shark.
• Fish school together, chase their food, and dart away if you tap them. Crabs scuttle into their cave to hide.
• Arrange everything just how you like it, then drag your finger through the water and watch the fish follow.

💡 STUCK? NO PROBLEM
• Free hints every day, and more by watching a short ad.
• Undo as many moves as you like, and your progress in every level is saved.

🎧 RELAXING BY DESIGN
• Calm underwater music and gentle sound effects.
• Glowing sea creatures drift by in the background (they can be turned off).
• No lives and no pressure: play at your own pace.

Eel Escape is free to play, with optional ads and in-app purchases (remove ads, hint packs and pearl packs).

## Category and tags

- Category: Game > Puzzle
- Tags (pick up to 5): Puzzle, Logic, Casual, Relaxing, Offline

## Contact details

- Email: info@redcurtain.com.au
- Website: https://redcurtain.com.au
- Privacy policy: https://redcurtain.com.au/eel-escape/privacy.html
- app-ads.txt: https://redcurtain.com.au/app-ads.txt (the one line from AdMob → Apps → app-ads.txt)

## Graphics

- **Captioned screenshots (use these in both stores):** store/captioned/play (1080 x 1920, Google Play),
  store/captioned/iphone-6.9 (1320 x 2868) and store/captioned/iphone-6.3 (1206 x 2622) for the App Store.
  Made by `node tools/store-captions.js` from the plain ones below (captions are in that file).

- App icon: store/icon-512.png (512 x 512)
- Feature graphic: store/feature-graphic.png (1024 x 500)
- Phone screenshots (1080 x 1920), in this order:
  1. store/screenshots/1-menu.png
  2. store/screenshots/2-puzzle.png
  3. store/screenshots/3-twins.png
  4. store/screenshots/4-daily-picture.png
  5. store/screenshots/5-daily.png
  6. store/screenshots/6-marine.png
  7. store/screenshots/7-tropical.png
  8. store/screenshots/8-fish-shop.png
  (Retake them with `node tools/store-screenshots.js store/screenshots`, with
  `python3 -m http.server 8765` running in the repository.)

The art is made by `node tools/make-art.js`; the app's own icons and splash
screens come from it with `npx @capacitor/assets generate`.

---

# Answers for Play Console's "App content" forms

## Ads

Yes, the app contains ads (Google AdMob).

## Target audience and content

- Target age groups: 13–15, 16–17, 18 and over. (Not under 13: choosing younger ages puts the app under the Families policy, which limits which ads can be shown.)
- Appeals to children? No.

## Content rating (IARC questionnaire)

- Category: Game (puzzle).
- Violence, fear, sexuality, language, drugs, gambling: none.
- Users can interact or share content: No.
- Shares the user's location: No.
- Digital purchases: Yes (in-app purchases).
- Expected rating: Everyone / PEGI 3 / Australian G.

## Data safety

Data collected (by the Google Mobile Ads SDK and RevenueCat, not by us):

| Data type | Collected | Shared | Why |
|---|---|---|---|
| Device or other IDs (advertising ID) | Yes | Yes | Advertising, analytics, fraud prevention |
| App interactions | Yes | Yes | Advertising, analytics |
| Approximate location (from IP address) | Yes | Yes | Advertising, fraud prevention |
| Purchase history | Yes | No | App functionality (unlocking and restoring purchases) |
| Crash logs / diagnostics | Yes | No | Analytics |

- Is all collected data encrypted in transit? Yes.
- Can users ask for their data to be deleted? Game progress is only on the device (deleting the app removes it). Write that, and point to the privacy policy.
- No account is needed; no personal information (name, email, contacts, photos) is collected.

## Other declarations

- Government app: No.
- Financial features: No.
- Health: No.
- News app: No.
- Advertising ID: Yes, used for advertising and analytics (AdMob). The app declares the AD_ID permission through the AdMob plugin.

---

# Apple App Store (App Store Connect)

- iPhone only for now (TARGETED_DEVICE_FAMILY = 1): the layout is phone-sized, so
  no iPad screenshots are needed; iPads run it in iPhone mode.
- iPhone 6.9" screenshots (1320 x 2868), in this order: store/ios/iphone/1-menu.png … 8-fish-shop.png
  (Retake with `SHOT=iphone node tools/store-screenshots.js store/ios/iphone`.)
- Name: Eel Escape: Puzzle & Aquarium (30 max). Subtitle (30 max): Slide the eels free, fill a tank
- Promotional text (170 max): Four new daily picture puzzles every day. Solve the Insane one to reveal the day's picture, made entirely of eels!
- Description: the Play full description above.
- Keywords (100 max): puzzle,logic,eel,aquarium,fish,brain,relaxing,daily,unblock,slide,maze,casual,tank
- Support URL: https://redcurtain.com.au  ·  Marketing URL: https://redcurtain.com.au
- Privacy policy URL: https://redcurtain.com.au/eel-escape/privacy.html
- Category: Games, subcategories Puzzle and Casual. Copyright: 2026 RedCurtain
- Age rating: all "None"; no unrestricted web access; no gambling; contests none → 4+.
- App Privacy (data used to track you / linked / not linked):
  - Identifiers > Device ID: used for Third-Party Advertising and Analytics; used to track (AdMob, with the tracking prompt); not linked to identity.
  - Usage Data > Advertising Data and Product Interaction: Third-Party Advertising, Analytics; not linked.
  - Location > Coarse Location (from IP): Third-Party Advertising; not linked.
  - Purchases > Purchase History: App Functionality (RevenueCat); not linked.
  - Diagnostics > Crash Data, Performance Data: Analytics; not linked.
- In-app purchase names: pearls_500 gives 1,000 pearls and pearls_3000 gives 6,000 (config.js pearls.packs), so name them "1,000 Pearls" / "6,000 Pearls".
- In-app purchase review screenshot: store/ios/iap-review.png (the shop open).
