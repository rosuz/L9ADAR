# L9aDar Design System

## 1. Visual Theme & Atmosphere
A warm student-housing interface with editorial illustrations, a white canvas, and forest-green actions.

## 2. Color Palette & Roles
The color tokens live in [App.css](src/styles/App.css) and are available as Tailwind utilities.

- **Primary and primary hover** — dark green for primary actions, selected controls, branding, and important accents such as focus indicators
- **Background and secondary background** — white page surfaces and a warm neutral for supporting sections
- **Accent** — natural beige for small details such as step icons
- **Foreground and secondary foreground** — main text and supporting copy
- **Line** — structural dividers and input borders
- **Error** — validation messages and invalid field borders

## 3. Typography Rules
- **Display** — Lora for page titles and italic emphasis
- **Body** — Outfit for copy, navigation, and controls
- Keep copy concise and form labels explicit

## 4. Component Stylings
- **Buttons:** Forest fill, 13px radius, no glow, subtle downward press on active
- **Inputs:** Paper fill, 13px radius, forest focus ring, explicit accessible labels; browser-native validation
- **Illustration:** Sunlit Moroccan interior on the home page, with muted room vignettes on the account pages

## 5. Layout Principles
Keep the home hero in two columns on desktop with three steps below. Pair the account form with its illustration on wide screens and place the form first on mobile. Keep controls at least 44px tall and avoid page-level horizontal overflow.

## 6. Motion & Interaction
Keep motion nearly invisible: focus and button states respond within 200ms and only button presses use transform.

## 7. Anti-Patterns (Banned)
No emojis, pure black, neon glows, gradients, generic names, overlapping content, three-card rows, custom cursors, filler instructions, or AI copywriting clichés.
