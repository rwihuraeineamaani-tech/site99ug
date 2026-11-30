# Festive season, round two

## What changes

1. **Realistic string lights** across the top of every page
   - A drooping wire that swings in gentle curves between bulbs, instead of a flat line.
   - Real glass bulb shape: a small metal cap, a tapered glass body with a bright highlight, and a soft coloured glow spilling onto the page.
   - Bulbs hang at slightly different angles and sway a little, like a real strand.
   - Natural twinkle: each bulb fades on its own random rhythm, instead of all blinking in groups.
   - Colours: warm red, gold, green, blue and warm white.

2. **Christmas click effects on every button and link**
   - Tapping anything sends out a small burst of sparkles and tiny snowflakes from the spot you tapped, plus a soft gold ripple.
   - Works on website and staff/client system, on phone and desktop.

3. **Festive button look**
   - Main buttons get a slow gold shimmer sweeping across them, and a faint candy cane stripe on hover.
   - A small snow cap sits on the top edge of main buttons and cards on the website.

4. **Small seasonal touches**
   - A tiny Santa hat on the Site 99 logo (website nav, system sidebar, login screen).
   - Snow gathering along the bottom of the screen slowly while snow is on.

5. **Control**
   - The existing snowflake button turns everything (snow, sparkles, shimmer) off or on, remembered per device.
   - All effects switch off for people who have reduced motion set on their phone/computer.
   - Season stays 25 November to 6 January, then everything disappears on its own.

## Technical details
- Rewrite `src/components/festive/Festive.tsx`: SVG-based light strand (path catenary between bulbs, radial gradients, per-bulb random `animation-delay`/duration), global `pointerdown` listener spawning short-lived particle spans (removed after ~700ms), `festive-on` class on `<html>` driving CSS.
- Festive CSS in `src/index.css` scoped under `html.festive-on`: shimmer `::after` on primary buttons, snow cap `::before`, hat on logo via a `data-festive-logo` hook added to the logo elements.
- No database or logic changes.
