# Aiming by dragging

**Decision:** a see-through protractor with an arrow for the angle, and a separate power bar for the velocity. It is open from the start and can be closed: the numeric fields, steppers and keypad work as before, and only the Throw button throws. Covers issues #16 and #17.

## How it works

- The instrument floats over the scene, on the side of its player, and takes the size of the space behind it. The button next to Throw closes it and opens it again. It stays closed for the player who closed it until the match ends.
- With a keyboard, the arrow has the focus when a turn starts. Typing a number continues in its field, and Enter goes on to the velocity and then throws.
- **Farther is finer.** The arrow points at the pointer, so a degree takes more pixels away from the center. The bar moves up to 4 times slower when the pointer is far above or below it.
- Values snap to whole numbers. On release, the value that was being held wins over the last small movement of the finger.
- The value is shown in large type in the corner that the hand does not cover. A white mark shows the previous throw.
- Escape or an interrupted touch restores the previous value.
- Without dragging: tap a place on the protractor or the bar, or use the steppers, the fields or the slider keys.

## Ranges

| Control  | Drag range | Why                                                                                                                                         |
| -------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Angle    | 0 to 180   | In 60 simulated cities, no throw over 99° hit the rival. Half a circle also leaves more pixels per degree                                   |
| Velocity | 30 to 120  | In 900 simulated positions of the current cities there was always a winning throw in this range. A shorter range means more pixels per unit |

The fields still accept 0 to 360 and 1 to 360. The measurements below used a longer bar, from 30 to 150.

## Options compared

**A. One gesture:** direction is the angle and distance is the velocity. **B. Two controls:** the chosen one.

A simulated hand had to reach random targets, 40 times per row, in headless Chromium. "Exact" is the share of attempts that ended on the exact number, or on both numbers for A.

| Screen          | Option            | Pixels per degree | Pixels per velocity unit | Exact, no release filter | Exact, with filter |
| --------------- | ----------------- | ----------------- | ------------------------ | ------------------------ | ------------------ |
| 1280x720, mouse | A                 | 1.6 to 5.5        | 3.0                      | 73%                      | 100%               |
|                 | B, on the control | 3.1               | 3.4                      | 95% angle, 78% velocity  | 100%, 100%         |
| 844x390, touch  | A                 | 1.3 to 4.6        | 2.4                      | 3%                       | 68%                |
|                 | B, on the control | 2.3               | 2.5                      | 33%, 20%                 | 88%, 93%           |
|                 | B, far from it    | 3.8               | 7.4                      | 35%, 70%                 | 98%, 98%           |
| 390x844, touch  | A                 | 1.3 to 4.7        | 2.4                      | 0%                       | 73%                |
|                 | B, on the control | 2.6               | 2.8                      | 15%, 23%                 | 98%, 95%           |
|                 | B, far from it    | 3.5 to 3.8        | 8.4                      | 28%, 78%                 | 98%, 100%          |

- A is quicker to explain, but both numbers must be right at once, and correcting one disturbs the other. Correcting one number is most of this game.
- The release filter matters more than the size of the control.
- B missed by 1 at most. The steppers fix that.

**The hand is a model, not people.** It assumes a tremor of 1 px and a roll of 6 px on release for touch, and 0.3 px and 1.5 px for a mouse. Use the numbers to compare options, not as real success rates.

## Still needs real devices

- Precision and comfort with real fingers, on small phones and with a pen.
- Drags that start near the bottom edge, where phones have their own gestures.
- Whether players discover the dial and the "farther is finer" rule.
- Screen readers with both sliders.
