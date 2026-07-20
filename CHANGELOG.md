# TaskFlow v2.0 — Complete UI/UX Redesign

## Design System Rewrite

### Colors
- Refined color palette with more nuanced primary colors
- Darker, richer dark mode (#0f0f14 base)
- Subtler borders and separators
- Better contrast ratios for accessibility

### Typography
- Added `Segoe UI Variable` as primary font
- Tighter letter-spacing (`-0.011em` base, `-0.02em` for headings)
- Better font weight hierarchy (400/500/600/700)
- Tabular numbers for numeric content

### Shadows
- Redesigned shadow system with 6 levels (xs → 2xl)
- Added inset shadow for recessed elements
- More subtle, layered depth

### Spacing
- Extended spacing scale (0_5, 1_5, 2_5, 3_5, 7, 9)
- Consistent 4px grid throughout

### Transitions
- Replaced `ease` with `cubic-bezier(0.4, 0, 0.2, 1)` (Material standard)
- Added spring transition for dialogs (`cubic-bezier(0.34, 1.56, 0.64, 1)`)
- Faster fast transition (80ms vs 120ms)

### Animations
- Refined keyframes with spring easing on dialogs
- Smoother entry animations

## Component Redesign

### TitleBar
- Custom SVG lightning icon instead of emoji
- SVG window control icons (minimize, maximize, close)
- Windows 11-style close button (red on hover)
- Subtle border separator

### Sidebar
- SVG icons throughout (Lucide-style)
- Cleaner nav item styling
- Better badge with tabular numbers
- SVG gear icon for settings
- More refined progress bar
- Reduced height nav items (32px)

### Header
- Custom SVG search icon
- Custom dropdown arrow for sort select
- Tighter, more compact layout
- Better search input with focus state

### QuickAdd Dialog
- SVG lightning icon in header
- Redesigned priority buttons with refined borders
- Better form field styling
- Cleaner footer with keyboard hints
- Spring animation on open

### TaskCard
- SVG icons for delete action
- Refined hover state
- Better badge sizing
- Cleaner visual hierarchy
- Improved opacity for completed tasks

### Checkbox
- Added `role="checkbox"` and `aria-checked` for accessibility
- Hover state changes border color
- Smoother transitions

### Badge
- Slightly refined sizing (10.5px font)
- Consistent 15% opacity backgrounds

### Modal
- Spring animation on open
- Refined close button with hover state
- Better header styling

### Settings
- Extracted reusable Toggle component
- Cleaner accent color picker (28px circles)
- Better section spacing

### Empty State
- Refined icon styling
- Better typography hierarchy

## Accessibility
- Added `role="checkbox"` and `aria-checked` to Checkbox
- Added `role="dialog"` and `aria-modal` to Modal
- Added `aria-label` to all interactive elements
- Better focus visibility on form elements

## Performance
- Reduced CSS file size (removed unused keyframes)
- Optimized transition timing
- Reduced shadow complexity
