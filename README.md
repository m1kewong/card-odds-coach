# Card Odds Coach for Even G2

用 R1 戒指或眼鏡觸控板輸入兩張手牌同莊家明牌，即睇建議打法同贏、和、輸機率。牌桌用香港繁體中文，手機右上角可以切換 English。轉語言會保留當前手牌，重開亦會記住選擇。

The outline deck and the drawing of Chan Knife flicking a card were made for this app. The next-card readout draws on the Hong Kong film *God of Gamblers II* (《賭俠》). The app calculates its percentages from your hand. [Film listing](https://tv.apple.com/hk/movie/%E8%B3%AD%E4%BF%A0/umc.cmc.7imslam0kzbbm3o6u7ey8eecn)

## Controls

1. Enter your first card, your second card, then the dealer up-card. Each picker starts at **10**. Swipe up for 9 or down for A. Keep swiping in either direction. Tap to save. Enter 10 for any 10, J, Q or K. Suits serve as illustrations.
2. The recommendation is selected first. Swipe to compare another legal play. Tap **HIT**, enter the card you drew and tap again. Your hand, the dealer card, the next-card forecast and the outcome probabilities update together.
3. **DOUBLE** records one more card and then stands. **SPLIT** guides you through each hand. On a completed round, tap to start a new hand.
4. Double-tap to undo the last confirmation. A corrected card returns to its previous value. Double-tap on the first input to open the system exit dialog. The phone also has four touch controls.

**10、6 對莊 10** 用七下。先點按，再上掃四下揀 6，點按確認，最後點按輸入莊家 10。叫牌後補 2，就會見到新手牌係 18 點。

## What the percentages mean

- **Win / push / loss** describes the selected play. Future player choices follow [multi-deck S17 basic strategy](https://www.blackjackapprenticeship.com/wp-content/uploads/2024/09/S17-Basic-Strategy.pdf). The recommendation uses expected return. After a split, one dealer settles all wagers. A doubled hand counts twice. A zero net return counts as a push.
- **Next card / 刀仔估下張** shows the individual probabilities of drawing a Jack or an Ace. The app deducts all entered cards from six fresh decks. With the fast ten-value input, the four ten-point faces are equally likely within the remaining ten-point pool. A known negative dealer peek changes the distribution of the player's next card. The two displayed ranks cover only part of the shoe.
- The dealer stands on soft 17. The player can double on any first two cards, including after a split, and can play up to four hands. Each split ace gets one card. Surrender is unavailable.
- Playable hands assume a US dealer peek ruled out a natural. On an opening player natural the odds are shown before the peek. Cards at other seats and cards from previous rounds are outside the model.
- Finished rounds, standing on the last active hand and unsplit plays that end in one draw use finite-shoe enumeration. Other continuations use 50,000 repeatable deals without replacement. The display labels these estimates. At a 50% outcome, the approximate 95% sampling margin is 0.44 percentage points.

The glasses use a fixed event target and four graphic regions. A rank swipe changes one region. The phone packs the outline art and type into four gray levels and sends only changed regions. Ring gestures queue while the glasses acknowledge updates.

## Run and package

Use Node.js 22.18 or later.

```sh
npm ci
npm test
npm run build
npm run pack
```

The package is `card-odds-coach.ehpk`. Run `npm run dev` in one terminal and `npm run simulate` in another to open the official G2 simulator. You can also open the local URL on a phone.
