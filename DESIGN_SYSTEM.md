# Design system

The terminal uses a charcoal workspace with a persistent desktop sidebar, a compact top bar, and clear page headings. Components share Tailwind theme tokens in `src/app/globals.css`. The shadcn/ui configuration uses the New York style and Lucide icons.

## Color

| Token               | Value                 | Role                                           |
| ------------------- | --------------------- | ---------------------------------------------- |
| Background          | `#101215`             | Main content and chart backdrop                |
| Sidebar             | `#13151A`             | Navigation surface                             |
| Card                | `#17191E`             | Metrics, tables, dialogs and chart panels      |
| Border              | `#2A2D35`             | Panel boundaries and row separators            |
| Foreground          | `#F0F1F3`             | Primary text and values                        |
| Muted foreground    | `#A1A6B1`             | Descriptions, units and secondary labels       |
| Primary and ring    | `#EDBD72`             | Active navigation, primary actions and focus   |
| Positive / negative | `#73D6A4` / `#F18D95` | Signed financial values when data is available |

Use signs and labels alongside financial colors. Keep unavailable values neutral and show an em dash with an accessible “Unavailable” label. Reserve numeric zero for measured results.

## Layout and typography

- Use self-hosted Geist. Set page titles at 28–32 px, panel titles and body copy at 14 px, and secondary labels at 12–13 px. Use tabular numerals and right alignment for numeric table columns.
- Use an approximately 240 px sticky sidebar from the desktop breakpoint. At narrower widths, open the same navigation in a modal drawer with Escape dismissal and focus return.
- Use 16–32 px page gutters and 12–20 px gaps between panels. Let KPI and chart grids adapt to the main content width. Keep wide tables in keyboard-focusable horizontal scroll regions.
- Mark the active navigation link with `aria-current="page"`. Provide a skip link and visible focus indicators. Give icon-only controls an accessible name.

## Components and states

- Use shared page headers, buttons, cards, table primitives, and filter placeholders. Keep the journal table and performance panels in their feature folders.
- Chart placeholders show descriptive empty states over an unlabeled grid. KPI placeholders show neutral dashes. Table placeholders retain their real column headers and state why the table is empty.
- Placeholder actions and filtering controls are disabled. Settings rows expose defaults as read-only text.
