# 21點助手 · Blackjack Assistant for Even G2

用 R1 戒指或眼鏡觸控板輸入兩張手牌同莊家明牌，即睇建議打法、贏率同輸率。仲可以叫牌時，一行顯示下一張係十點牌（10、J、Q、K）嘅總機率。和局機率放喺手機「和局詳情」。牌桌用香港繁體中文，手機右上角可以切換 English。轉語言會保留當前手牌，重開亦會記住選擇。

The gambling-ship setting and original flying-card line drawing take inspiration from the 1990 Hong Kong film *God of Gamblers II* (《賭俠》). In the stud-poker scene, Hussein's team uses surveillance and computer analysis to read Chan Knife's hole card. Here the probabilities come from the cards you enter and the Blackjack rules. [Film synopsis](https://tv.apple.com/hk/movie/%E8%B3%AD%E4%BF%A0/umc.cmc.7imslam0kzbbm3o6u7ey8eecn) · [Scene transcript](https://www.subtitlecat.com/subs/1175/God.Of.Gamblers.II.1991.CHINESE.ALL.Bluray.en.html#:~:text=65%20percent)

![G2 card picker, live hand odds and Hong Kong Chinese phone controls](docs/blackjack-preview.png)

## Controls

1. Enter your first card, your second card, then the dealer up-card. Each picker starts at **10**. Swipe up for 9 or down for A. Keep swiping in either direction. Tap to save. Enter 10 for any 10, J, Q or K. Suits serve as illustrations.
2. The recommendation is selected first. Swipe to compare another legal play. Tap **HIT**, enter the card you drew and tap again. Your hand, the dealer card, the next-card forecast and the outcome probabilities update together.
3. **DOUBLE** records one more card and then stands. **SPLIT** guides you through each hand. On a completed round, tap to start a new hand.
4. Double-tap to undo the last confirmation. A corrected card returns to its previous value. Double-tap on the first input to open the system exit dialog. The phone also has four touch controls.

**10、6 對莊 10** 用七下。先點按，再上掃四下揀 6，點按確認，最後點按輸入莊家 10。叫牌後補 2，就會見到新手牌係 18 點。

**軟 18** 有一隻 A 計 11，例如 A＋7。再抽 10，A 改計 1，仍然係 18。**硬 18** 冇 A 計 11，例如 10＋8 或 A＋7＋10。再抽 10 就會爆牌。

## What the percentages mean

- **Win and loss** are the probabilities of the two outcomes for the selected play, including pushes in the denominator. A push accounts for the remainder. Expand **Push details** on the phone for its percentage. Future player choices follow [multi-deck S17 basic strategy](https://www.blackjackapprenticeship.com/wp-content/uploads/2024/09/S17-Basic-Strategy.pdf). The recommendation uses expected return. After a split, one dealer settles all wagers. A doubled hand counts twice. A zero net return counts as a push.
- **Next ten-value card** combines 10, J, Q and K into one percentage. All four add ten points. This figure is shown while a player hand can still draw and is hidden once its round is complete. It excludes all entered cards and accounts for a known negative dealer peek. For 10, 6 against a dealer 10, the next-card figure is **30.4%**. After drawing a 2 it becomes **30.5%**.
- The dealer stands on soft 17. The player can double on any first two cards, including after a split, and can play up to four hands. Each split ace gets one card. Surrender is unavailable.
- Playable hands assume a US dealer peek ruled out a natural. On an opening player natural the odds are shown before the peek. Cards at other seats and cards from previous rounds are outside the model.
- Finished rounds, standing on the last active hand and unsplit plays that end in one draw use finite-shoe enumeration. Other continuations use 50,000 repeatable deals without replacement. The display labels these estimates. At a 50% outcome, the approximate 95% sampling margin is 0.44 percentage points.

The glasses use the single firmware font for every label, card value and percentage. The initial page includes all text. Each rank swipe updates just the rank text with `textContainerUpgrade`. A single 112 × 82, 383-byte line drawing loads after the native page is usable and stays in place. Ring input and odds updates continue while that image is pending. The phone uses its own CSS typography and illustrated deck. [Even Hub display and in-place updates](https://hub.evenrealities.com/docs/build/display) · [Official design guidelines](https://hub.evenrealities.com/docs/build/design-guidelines)

## Run and package

Use Node.js 22.18 or later.

```sh
npm ci
npm test
npm run build
npm run pack
```

The package is `card-odds-coach.ehpk`. Run `npm run dev` in one terminal and `npm run simulate` in another to open the official G2 simulator. You can also open the local URL on a phone.
