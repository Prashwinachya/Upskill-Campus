# Design Guidelines: Industrial Equipment Management System

## Design Approach
**Selected System:** Material Design with Linear-inspired productivity enhancements
**Justification:** Enterprise DBMS application requiring clarity, efficiency, and data density. Material Design provides robust component patterns for forms and tables, while Linear's modern aesthetics elevate the professional appearance.

## Core Design Elements

### Typography
- **Primary Font:** Inter (Google Fonts)
- **Headings:** 
  - H1: 2xl, semibold (page titles)
  - H2: xl, semibold (section headers)
  - H3: lg, medium (card titles)
- **Body:** Base size, regular weight
- **Data/Tables:** sm size, medium weight for labels, regular for values
- **Monospace:** JetBrains Mono for asset tags, IDs, and technical identifiers

### Layout System
**Spacing Primitives:** Tailwind units of 2, 4, 6, and 8 (p-2, m-4, gap-6, h-8)
- Sidebar: Fixed width (16rem), full height
- Main content: max-w-7xl with px-6 py-8
- Cards: p-6 with gap-4 internal spacing
- Forms: gap-6 between fields, gap-2 for labels/inputs
- Tables: py-4 px-6 for cells

### Component Library

**Navigation**
- **Sidebar:** Fixed left, full height with logo at top, navigation links with icons (Heroicons), active state with subtle accent background
- **Top Navbar:** Right-aligned user menu, breadcrumbs on left, height of h-16

**Dashboard Cards**
- Elevated cards with subtle border and shadow
- Large metric number (3xl, bold) with label below (sm, medium)
- Icon in top-right corner (24px)
- Status indicators with badge pills (operational/down/critical)
- Trend indicators for metrics (small arrows/percentages)

**Data Tables**
- Zebra striping for row alternation
- Sticky header row
- Action column on right (icons only: edit, delete, view)
- Status badges as colored pills (rounded-full px-3 py-1)
- Sortable column headers with arrow indicators
- Hover state on rows

**Forms & Modals**
- Modal overlay with centered container (max-w-2xl)
- Form groups with clear labels above inputs
- Input fields: Full width, h-10, rounded border, focus ring
- Select dropdowns: Consistent height with inputs
- Action buttons: Right-aligned, primary + secondary
- Required field indicators (asterisk in red)
- Validation messages below fields

**Work Order Details**
- Two-column layout: Left (work order info), Right (timeline/activity)
- Status progression stepper component (open → in progress → closed)
- Expandable maintenance records section with table
- Parts consumption table with quantity inputs
- Action buttons for status updates (prominent)

**Inventory Management**
- Stock level visualization: Progress bars for quantity vs reorder level
- Low stock alerts: Warning badge + highlight row
- Quick actions: Inline "Add Stock" button on each row
- Filter bar: Location dropdown, search by part name/number

**Equipment Detail Page**
- Hero section: Equipment name, asset tag (monospace), status badge
- Tabbed interface: Details | Work Orders | Maintenance History
- Quick action buttons: Create Work Order, Update Status, Edit
- Related work orders as compact cards (not full table)

**Status Indicators**
- Equipment Status: Green (operational), Yellow (maintenance), Red (down), Gray (decommissioned)
- Work Order Priority: Blue (low), Yellow (medium), Orange (high), Red (urgent)
- Work Order Status: Gray (open), Blue (in progress), Green (closed)

**Alerts & Notifications**
- Toast notifications: Top-right, auto-dismiss, success/error/info variants
- Dashboard alerts: Banner style for critical items (low inventory, overdue work orders)

### Interactive Patterns
- Hover states: Subtle background change on interactive elements
- Loading states: Skeleton screens for tables, spinner for actions
- Empty states: Centered icon + message + CTA button
- Confirmation dialogs: Modal with warning icon for delete actions

### Page-Specific Layouts

**Login Page**
- Centered card (max-w-md), minimal design
- Logo at top, form fields, single CTA button
- No background images, solid backdrop

**Dashboard**
- 3-column metric cards at top
- Two-column grid below: Recent Work Orders (left), Low Stock Alert (right)
- Charts minimal or none - focus on actionable data

**List Pages**
- Search bar + filters at top (sticky)
- Table with pagination at bottom
- "Add New" button: Top-right, prominent
- Bulk actions: Checkbox column + action bar appears when selected

## Images
**No hero images.** This is an enterprise tool focused on functionality. Images only appear as:
- User avatars (32px circles in navbar/tables)
- Equipment thumbnails (optional, 64px in detail view only if relevant)
- Empty state illustrations (simple line art, centered)