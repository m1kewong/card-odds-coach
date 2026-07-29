# Card Odds Coach for Even G2

Card Odds Coach is a local Blackjack basic-strategy trainer for Even G2. It does not connect to a casino, use an account, or claim to predict outcomes. It gives a compact, deterministic best-play prompt from the player’s two cards and the dealer up-card.

## Controls

- Scroll the glasses touchpad to move one clear list selection.
- Tap to confirm a card or action.
- Use the visible `Back` action to return to the prior step.
- Double-tap exits the app. The current public SDK event surface does not expose a reliable long-press event, so back navigation is always visible.

## Strategy scope

- Blackjack only, initial two-card hand.
- Standard multi-deck, dealer stands on soft 17 baseline.
- No surrender, no card counting, no prediction or gambling guarantee.

## Run and package

```bash
npm install
npm run build
npm run simulate
npm run pack
```

The generated private-build artifact is `card-odds-coach.ehpk`.
