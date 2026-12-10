# Apple review reply: Eel Escape 1.0 (build 12)

Submission ID: c4fbbd99-5946-4230-8124-a1d5da389199. Guideline 2.1, Information Needed.

Paste the Notes below into the reply in App Store Connect. Put the video link in point 1.

---

## Notes field version (use this one)

Apple asked for the answers in **App Review Information > Notes** on the version page, not as a reply. That field takes plain text up to 4,000 characters and no attachments, so this shorter version (about 2,850 characters) goes there, with a shareable video link.

```
1. SCREEN RECORDING (physical iPhone, fresh install): [VIDEO LINK]
Shows the ATT prompt, gameplay, hints, the shop, a sandbox purchase of Remove Ads and a hint pack, Restore Purchases, daily puzzles, the aquarium and Settings.

2. PURPOSE AND AUDIENCE
A calm single-player logic puzzle game (4+) for teens and adults who like puzzles. The player taps glowing eels to send them off the board and must find the right order so they don't block each other.
- Two board styles, Reef (squares) and Honeycomb (hexagons), each with 600 levels over 4 difficulties and 6 regions with new rules (see-through eels, reflectors, turning reflectors, gates and plates, twins).
- Four daily picture puzzles each day.
- An aquarium decorated with pearls earned by solving puzzles. Pearls can't be cashed out or traded.

3. HOW TO USE IT
No sign-in or setup.
- Menu: Reef/Honeycomb switch, then a region and level.
- In a level: tap an eel to send it out, or drag it partway. Hint (3 free a day), Undo, Reset. On Hard/Insane, an optional ad skips a level.
- Daily puzzles and My aquarium: cards on the menu.
- Shop: bag icon, top left of the menu. All 7 IAPs, a free hint for watching an ad, a daily bonus (ad for 3 hints), and Restore Purchases.
- Settings: gear icon. Music, sound effects, sea creatures, Privacy choices (re-opens the ad consent form), privacy policy link.
IAPs (StoreKit via RevenueCat): Starter Bundle (no ads + 25 hints) and Remove Ads (non-consumable); 10/50/150 Hints and 1,000/6,000 Pearls (consumable). After Remove Ads or the Starter Bundle no interstitials show; optional rewarded ads stay available.

4. ACCOUNTS, CONTENT AND SERVICES
- No accounts or login. No user-generated content, chat, messaging or social features. Progress is stored only on the device.
- Google Mobile Ads (AdMob): interstitials between levels (none in the first 10 levels, then at most one per 4 levels and 8 minutes) and optional rewarded ads. Apple's ATT prompt shows on first launch before any ad is requested. Google's UMP consent form shows where the law requires it (e.g. EEA/UK) and can be re-opened from Settings.
- RevenueCat: processes and restores purchases through StoreKit.
- Supabase: read-only daily puzzle data. No personal data sent.
- GitHub Pages: a static settings file (e.g. ad frequency). No data sent.
- Apple's rating prompt (SKStoreReviewController) after some levels.
- No analytics or tracking SDK; the app collects no personal data of its own.

5. REGIONS
Works the same in every region. Only the legally required consent form and local-currency prices differ.

6. RIGHTS
All art, eels, creatures, puzzles and music are original works by RedCurtain. Fonts: Fredoka and Nunito (SIL Open Font License). No regulated industry, no real-money rewards, no loot boxes: every purchase gives exactly what it says.

Contact: info@redcurtain.com.au
```

---

## Full version (longer than the Notes field allows)

Hello App Review team, thank you for looking at Eel Escape. Here are the answers to your questions.

**1. Screen recording**
A screen recording on a physical iPhone, starting from a fresh install and launch, is here: [VIDEO LINK]
It shows the tracking permission prompt, gameplay, hints, the shop, a sandbox purchase of Remove Ads, a hint pack purchase, Restore Purchases, the daily puzzles, the aquarium and Settings.

**2. Purpose and audience**
Eel Escape is a calm, single-player logic puzzle game, rated 4+, made for teens and adults who enjoy puzzles. Each level is a board full of glowing eels. The player taps an eel to send it swimming out of the board, and must work out the right order so the eels don't block each other.
- Two board styles: Reef (square grid) and Honeycomb (hexagon grid). Each has 600 levels across 4 difficulties (Easy, Medium, Hard, Insane) and 6 regions that add new rules: see-through eels, reflectors, turning reflectors, gates and pressure plates, and twin eels.
- Four new daily picture puzzles each day.
- A personal aquarium the player decorates with fish and items bought using pearls earned by solving puzzles. Pearls cannot be cashed out or traded.

**3. How to use the app**
No sign-in, account or setup is needed. The player can start playing right away.
- **Menu:** choose Reef or Honeycomb with the switch, then pick a region and a level.
- **In a level:** tap an eel to send it out, or drag it part of the way. The buttons at the bottom are Hint (shows the next move; 3 free hints a day), Undo and Reset. On Hard and Insane levels the player can optionally watch an ad to skip a level.
- **Daily puzzles:** the Daily puzzles card on the menu.
- **Aquarium:** the My aquarium card on the menu. Fish and decorations are bought with pearls.
- **Shop:** the bag icon at the top left of the menu. It holds all 7 in-app purchases, a free hint for watching an ad, a once-a-day free bonus (watch an ad for 3 hints), and a Restore Purchases button.
- **Settings:** the gear icon. Music on/off and volume, sound effects on/off and volume, sea creatures on/off, Privacy choices (re-opens the ad consent form), and a link to the privacy policy.

In-app purchases (all handled by Apple StoreKit through the RevenueCat SDK):
- Starter Bundle: removes ads and adds 25 hints (non-consumable)
- Remove Ads: removes interstitial ads (non-consumable)
- 10, 50 and 150 Hints (consumable)
- 1,000 and 6,000 Pearls (consumable)

After buying Remove Ads or the Starter Bundle, no more interstitial ads are shown. Optional rewarded ads stay available so the player can still earn free hints if they choose.

**4. Accounts, user content and external services**
- The app has **no user accounts and no login**. There is **no user-generated content**, no chat, no messaging and no social features. Players cannot share or see anything made by other players. All progress is stored only on the device.
- **Google Mobile Ads (AdMob):** full-screen ads between levels (none during the first 10 levels, then at most one every 4 levels and no more than once every 8 minutes), and optional rewarded ads the player chooses to watch for hints or skips. Apple's App Tracking Transparency prompt is shown on first launch before any ad is requested. Where the law requires it (for example the EEA and UK), Google's User Messaging Platform consent form is shown, and it can be re-opened at any time from Settings > Privacy choices.
- **RevenueCat:** processes the in-app purchases through Apple StoreKit and restores them.
- **Supabase:** a read-only server that delivers the daily puzzle data. No personal data is sent or stored.
- **GitHub Pages:** a static settings file the app reads (for example, how often ads are shown). No data is sent.
- **Apple's rating prompt** (SKStoreReviewController) may be shown after the player has completed some levels.
- The app has **no separate analytics or tracking SDK**, and collects no personal information of its own.

**5. Regional differences**
The app works the same in every region where it is offered. The only differences are the ad consent form, which Google shows only where the law requires it, and prices, which the App Store shows in the local currency. All content and features are the same everywhere.

**6. Rights and regulated content**
All artwork, eels, sea creatures, puzzles and music in the app are original works created by RedCurtain. The fonts used are Fredoka and Nunito, both under the SIL Open Font License. The app does not deal with any regulated industry (no gambling, health, finance or similar), has no real-money rewards, and has no loot boxes or random paid items: every purchase gives exactly what it says.

Contact: info@redcurtain.com.au

Thank you.

---

## Shot list for the screen recording

Use a **physical iPhone** with the TestFlight build (the same build 12 code). Sign in to a **sandbox Apple account** under Settings > App Store > Sandbox Account first. Turn on screen recording in Control Centre. Delete the app first so it starts fresh.

It will run about 8 to 12 minutes, which is fine. No need to talk, just do each step slowly.

1. **Fresh launch:** start recording on the Home screen, then tap the app icon. Show the **tracking prompt** ("Allow ... to track") and tap a choice.
2. **Menu:** pause a moment on the menu so the Reef / Honeycomb switch, the region cards, Daily puzzles, My aquarium, the bag (shop) and the gear (settings) are all visible.
3. **First level:** open Kelp Shallows > Easy > level 1. Tap an eel so it swims out. Drag another eel part of the way. Finish the level and show the win screen with the pearls earned.
4. **Ad between levels:** keep going through Easy levels 2 to 11 (they take well under a minute each). The first **interstitial ad** appears after level 10 is finished. Close it.
5. **Hint, Undo, Reset:** in a level, tap **Hint** and follow the shown move. Tap Undo, then Reset.
6. **Shop:** tap the bag icon. Scroll slowly through the whole shop so all 7 products and their prices are visible.
7. **Free hint with an ad:** tap the free hint (watch an ad) option, let the **rewarded ad** play, and show the hint count going up.
8. **Buy Remove Ads:** tap Remove Ads, show the **sandbox purchase sheet** (it says [Sandbox]), and confirm. Show it is now marked as owned.
9. **Ads stopped:** play 4 or 5 more levels to show no interstitial ad appears (without Remove Ads one would have come after 4).
10. **Buy a hint pack:** buy 10 Hints in the shop with the sandbox account, then show the hint count went up by 10.
11. **Restore Purchases:** tap Restore Purchases and show the confirmation.
12. **Daily puzzles:** back to the menu, open Daily puzzles and start one of today's picture puzzles.
13. **Aquarium:** open My aquarium. Show the tank, open the fish shop and buy something with pearls.
14. **Honeycomb:** flip the menu switch to Honeycomb and open an Easy hexagon level. Make a move or two.
15. **Settings:** tap the gear. Show Music, Sound effects and Sea creatures. Tap **Privacy choices** to show the consent option, then show the privacy policy link.
16. Stop recording.

Upload the video somewhere anyone with the link can watch it (for example Google Drive or Dropbox, set to "anyone with the link", or an unlisted YouTube video). Put that link in point 1 of the Notes.

---

## Screenshot check

The 8 iPhone screenshots on the App Store page (1206 x 2622, made from `store/ios/iphone/`) were taken from the game itself and show real gameplay:

| # | File | What it shows |
|---|------|---------------|
| 1 | 1-menu | The real main menu, with the regions and progress |
| 2 | 2-puzzle | A puzzle board in play |
| 3 | 3-twins | A Twins-region puzzle in play |
| 4 | 4-daily-picture | A daily picture puzzle, solved |
| 5 | 5-daily | The Daily puzzles screen |
| 6 | 6-marine | The aquarium, marine tank |
| 7 | 7-tropical | The aquarium, tropical tank |
| 8 | 8-fish-shop | The aquarium fish shop |

None of them are title screens, splash art or mock-ups, so they meet Guideline 2.3.3. No change is needed for this reply.

Optional, not needed for approval: the captioned set in `store/captioned/iphone-6.3/` (the same 8 shots with a short caption on each) could replace these later. A Honeycomb screenshot could also be added, since Honeycomb mode isn't shown yet.
