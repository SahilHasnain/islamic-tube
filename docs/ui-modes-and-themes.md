# UI Modes and Themes

Islamic Tube now supports two persisted feed presentation modes and two
persisted color themes.

## Feed modes

### YouTube mode

- One video per row.
- Full-width 16:9 thumbnail.
- Channel, view count, and relative date metadata.
- Constrained to a comfortable reading width on web.

### Grid mode

- Two columns on narrow screens.
- Three columns on medium web widths.
- Four columns on wide web screens.
- Compact metadata below each thumbnail.

The mode can be changed from the Home header using the list/grid button. The
preference is saved under:

```text
@islamic_tube_layout_mode
```

## Color themes

- Light theme.
- Dark theme.

The sun/moon button in the header switches between them. The initial value
follows the device preference, and the user's choice is then saved under:

```text
@islamic_tube_theme
```

Implementation:

- `src/contexts/layout-mode-context.tsx`
- `src/contexts/theme-context.tsx`
- `src/components/app-header.tsx`
- `src/components/video-card.tsx`
- `src/app/(tabs)/index.tsx`
