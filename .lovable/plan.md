# Restore the normal Site 99 appearance

Remove the Christmas decorations from the public website, staff system and client/talent portals without reverting any other updates.

## Changes

1. Remove falling and settled snow, gift boxes and their festive message cards, the snow toggle, click sparkles, gold shimmer, candy-cane effects and snow caps.
2. Remove the Christmas options from the phone menu and the seasonal activation logic so the decorations do not return automatically next season.
3. Remove only the associated festive styling and unused code. Keep Montserrat, the existing colours, layouts, navigation and all current features unchanged.

## Technical details

- Disconnect `FestiveLayer` from `src/App.tsx` and remove the unused festive components.
- Remove festive imports, state and menu actions from `PhoneShell.tsx`.
- Remove festive-only positioning hooks from `AppShell.tsx` after checking whether any non-festive styling uses those classes.
- Remove festive CSS and festive-card exceptions from `src/index.css`, preserving unrelated rules.
- Leave historical release notes, ordinary chat emojis and existing date-aware greetings unchanged.
- No database changes or rollback of earlier commits.

## Verification

Check the build and confirm on desktop and phone that the public website and signed-in views have no snow, gifts, festive controls or Christmas click effects. Confirm normal navigation and button behaviour remain intact.
