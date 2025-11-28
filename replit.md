# Industrial Equipment Management System

## Overview

This is a full-stack web application for managing industrial equipment, work orders, maintenance records, and inventory. The system provides comprehensive tracking and management capabilities for industrial operations, including equipment status monitoring, work order lifecycle management, maintenance history tracking, and spare parts inventory control.

The application serves multiple user roles (Admin, Manager, Technician, Operator) with role-based access control and authentication.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework & Build System**
- React 18 with TypeScript for type safety and modern component patterns
- Vite as the build tool and development server for fast refresh and optimized builds
- Wouter for lightweight client-side routing instead of React Router

**UI Framework & Design System**
- Shadcn/ui component library built on Radix UI primitives
- TailwindCSS for utility-first styling with custom design tokens
- Material Design principles with Linear-inspired productivity enhancements (per design_guidelines.md)
- Custom CSS variables for theming with light/dark mode support
- Typography: Inter font for UI, JetBrains Mono for technical identifiers

**State Management**
- TanStack Query (React Query) for server state management, caching, and data fetching
- React Hook Form with Zod for form state and validation
- Context API for authentication state (AuthContext)
- Local state with useState/useEffect for component-level concerns

**Component Architecture**
- Atomic design pattern: UI primitives in `/components/ui`, composed components in `/components`, page-level components in `/pages`
- Consistent page structure with PageHeader, EmptyState, and loading skeleton components
- Status badges for visual indicators (equipment status, work order priority, etc.)
- Reusable dialog/modal patterns for CRUD operations

### Backend Architecture

**Server Framework**
- Express.js on Node.js for the REST API
- TypeScript for type safety across the stack
- Custom middleware for logging, authentication, and error handling
- HTTP server with development-time Vite integration via middleware mode

**Authentication & Security**
- JWT-based authentication with custom token generation/verification
- SHA-256 password hashing (crypto module)
- Bearer token authentication on protected routes
- Session secret management via environment variables
- Authorization based on user roles

**API Design**
- RESTful endpoints organized by resource (/api/equipment, /api/workorders, etc.)
- Consistent error handling with HTTP status codes
- Request/response JSON format
- CRUD operations for all major entities
- Query parameters for filtering and searching

**Business Logic Layer**
- Storage abstraction layer (`storage.ts`) implementing IStorage interface
- Separation of concerns: routes handle HTTP, storage handles data access
- Type-safe data models shared between client and server via `/shared` directory
- Seed data script for initial database population

### Data Storage

**Database**
- PostgreSQL as the primary relational database
- Neon serverless PostgreSQL for cloud deployment
- WebSocket connection support via `ws` library for Neon

**ORM & Migrations**
- Drizzle ORM for type-safe database queries and schema management
- Schema definition in TypeScript (`shared/schema.ts`)
- Drizzle Kit for migrations and database push operations
- Database connection pooling with `@neondatabase/serverless`

**Schema Design**
- **roles**: User role definitions (Admin, Manager, Technician, Operator)
- **users**: User accounts with role assignments and authentication
- **locations**: Physical locations where equipment is housed
- **equipment**: Industrial equipment with asset tags, status tracking, and location assignment
- **work_orders**: Maintenance work orders with priority, status, equipment assignment, and user assignment
- **maintenance_records**: Historical records of maintenance performed with cost tracking
- **spare_parts**: Catalog of spare parts with SKU and specifications
- **inventory**: Stock levels of spare parts at locations with quantity and reorder thresholds
- **work_order_parts**: Junction table linking work orders to consumed spare parts

**Data Relationships**
- Users belong to roles (many-to-one)
- Equipment belongs to locations (many-to-one)
- Work orders reference equipment, creator, and assignee (many-to-one each)
- Maintenance records reference equipment and performer (many-to-one each)
- Inventory tracks parts at locations (composite key)
- Work order parts create many-to-many relationship between work orders and spare parts

**Query Patterns**
- Drizzle relations for efficient joins (e.g., WorkOrderWithRelations includes equipment, creator, assignee)
- Filtering and searching via Drizzle query builders (eq, and, lte, desc, sql)
- Aggregations for dashboard statistics

### External Dependencies

**Third-Party Services**
- Neon Database: Serverless PostgreSQL hosting with WebSocket support
- Google Fonts: Typography (Inter, DM Sans, Fira Code, Geist Mono)

**Key NPM Packages**
- **UI Components**: @radix-ui/* for accessible component primitives (40+ Radix packages)
- **Forms**: react-hook-form, @hookform/resolvers for form management
- **Validation**: zod for runtime type validation, drizzle-zod for schema validation
- **State Management**: @tanstack/react-query for server state
- **Styling**: tailwindcss, class-variance-authority, clsx for utility management
- **Date Handling**: date-fns for date formatting and manipulation
- **Icons**: lucide-react for consistent iconography
- **Development**: tsx for TypeScript execution, vite for bundling, esbuild for server builds

**Build & Deployment**
- Custom build script (`script/build.ts`) using esbuild for server bundling
- Vite for client bundling with optimized production builds
- Allowlist of dependencies bundled with server for optimized cold starts
- Static file serving in production mode

**Development Tools**
- Replit-specific plugins: runtime error overlay, cartographer, dev banner
- Hot module replacement (HMR) via Vite middleware
- TypeScript compiler for type checking (noEmit mode)
- Path aliases for clean imports (@/, @shared/, @assets/)