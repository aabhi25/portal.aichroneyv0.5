# Hi Chroney - AI Business Chatbot Platform

## Overview
Hi Chroney is a multi-tenant AI chatbot platform designed to empower businesses with efficient, intelligent customer engagement and lead generation. It enables SuperAdmins to manage accounts and Business Users to handle products, FAQs, and leads through an AI-powered conversational interface. Key capabilities include dynamic product showcasing, knowledge base Q&A, and automated lead capture, all within a secure, role-based access control system.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### UI/UX Decisions
The frontend is built with React 18, TypeScript, Vite, Shadcn UI (Radix UI), and Tailwind CSS, supporting light/dark modes. The design focuses on conversational clarity with a fixed gradient header, role-based sidebar, and a responsive, centered layout optimized for 768px content width. AI responses are card-based, while user input uses gradient bubbles. The sidebar navigation prioritizes key features: Home, Insights, Conversations, Leads, Cart Recovery, Admin sections, Train Chroney, Products, FAQs, Website Scan, and Widget.

### Technical Implementations
The backend uses Express.js with Node.js, implementing session-based authentication with httpOnly cookies, bcrypt hashing, and role-based access control. APIs support authentication, SuperAdmin business account management, and CRUD operations for conversations, messages, products, FAQs, and leads, with multi-tenancy enforced by `businessAccountId` filtering.

### Feature Specifications
-   **Multi-Tenant Authentication & Admin Dashboards**: SuperAdmins manage business accounts and users via dedicated dashboards; Business Users manage their products, FAQs, leads, company descriptions, and chatbot training.
-   **Business Account Suspension**: SuperAdmins can mark business accounts as active or suspended via a toggle switch. Suspended accounts have two effects: (1) business users cannot login and receive a "subscription expired" error message, and (2) the external chatbot widget becomes unavailable and returns a 403 error. The status is displayed on both the Business Accounts page and the Insights Dashboard.
-   **SuperAdmin Insights Dashboard**: SuperAdmins can view comprehensive analytics for all business accounts including user count, last login times, lead generation metrics, conversation counts, product counts, and FAQ counts. The dashboard displays both aggregated platform-wide statistics and detailed per-business metrics with individual user activity tracking, along with active/suspended status badges.
-   **Chroney AI Chat**: AI-powered by OpenAI GPT-4.1 nano, featuring rotating intro messages, context-aware typing indicators, tool-based function calling (products, FAQs, lead capture), 15-minute conversation memory, word-by-word streaming animation, and configurable OpenAI API keys per business account. Performance optimizations include business context caching, parallel context loading, and smart tool selection for token and cost savings.
-   **Train Chroney Page**: Business Users train Chroney using natural language instructions, stored per business account.
-   **Settings Page**: Business Users configure currency, OpenAI API keys, email provider settings (SMTP or Resend), WhatsApp provider settings (Twilio, Wati, AISensy, MSG91), Shopify integration, feature visibility, and change passwords with security measures. Email and WhatsApp configurations support multi-provider setup with encrypted credential storage (AES-256-GCM) and test/verification functionality. All communication provider credentials are centrally managed here for consistency.
-   **SuperAdmin Settings Page**: SuperAdmins can change their password and download complete database backups. The database backup feature generates a full SQL dump including schema and all data, accessible via `/api/database/backup` endpoint protected by super admin authentication.
-   **Forgot Password System**: Email-based password reset using Resend, with secure, single-use tokens.
-   **Widget Settings Page**: Business Users customize chatbot appearance and behavior with live preview and embed code generation.
-   **Product Management**: Supports product image uploads, optional pricing, and intelligent product cataloging with categories, tags, and relationships for AI-driven recommendations. Product add/edit forms use modal dialogs with gradient headers, status badges (NEW/EDIT MODE), scrollable content (h-[60vh]), and built-in close icons for improved UX and visual distinction.
-   **Conversational AI Architecture**: Orchestrated by `LlamaService`, `ChatService`, `ToolExecutionService`, and `ConversationMemoryService`, incorporating preloaded FAQs and company info with anti-hallucination guardrails. Products are displayed as `ProductCard` components with smart pagination and price filtering.
-   **Proactive Lead Capture**: Chroney detects buying intent and uses the `capture_lead` tool to collect contact information, automatically updating conversation names.
-   **FAQ Drafts Workflow**: AI-generated FAQ suggestions from website URLs can be reviewed, edited, and published. Features bulk selection with checkboxes for multi-select publishing and deletion, improving workflow efficiency when managing multiple draft FAQs. The Suggest FAQs dialog auto-populates the configured website URL from business account settings.
-   **Insights Dashboard**: Business Users track key metrics, recent activity, and leads. AI-powered conversation analysis provides insights on user interests, sentiment, and engagement, respecting date filters.
-   **Conversations Tab**: Provides a two-panel interface for viewing conversation lists (searchable, filterable) and full message histories, with optimized message aggregation.
-   **Website Analysis**: Replaced "About" page, this feature allows Business Users to scrape and analyze their website content using OpenAI GPT-4o-mini to extract structured business information (name, description, products, services, contact, hours, etc.). Additional pages can be analyzed and intelligently merged. Analyzed content is stored and integrated into Chroney's context. Supports real-time status, error handling, URL validation, and inline editing of extracted data.
-   **Intelligent Product Catalog**: Enhanced product management with categories, tags, and relationship support (cross_sell, similar, complement, bundle) for smarter AI-driven product discovery and recommendations. Features dedicated managers for categories and tags, and updated product forms.
-   **Shopify Integration**: Enables one-click product import from Shopify stores by configuring credentials. Imported products are marked read-only with source tracking to prevent conflicts and ensure Shopify remains the source of truth.
-   **Database Backup & Restore**: SuperAdmins can download complete database backups with schema and data via the Settings page. Uses pg_dump for reliable PostgreSQL exports. Backup files are automatically named with timestamps for easy organization.
-   **Cart Recovery System**: Complete cart abandonment tracking and recovery for D2C brands, accessible via dedicated `/cart-recovery` page with tabbed interface. Features include: (1) automatic cart tracking via Shopify webhooks (cart/create, checkouts/create, orders/create) with phone capture from checkout.phone or billing_address.phone, (2) custom JavaScript SDK (cart-tracker.js) for non-Shopify e-commerce sites with session management, delta tracking, and customerPhone field support, (3) consolidated Cart Recovery page with three tabs: Overview (metrics dashboard), Abandoned Carts (list with filtering and recovery actions), and Settings (multi-stage recovery configuration with up to 5 customizable steps, each with independent delay timing, channel selection, discount incentives, and cart exclusion rules management), (4) **Dynamic Discounting** with two strategies: Fixed (same discount for all recovery attempts) or Progressive (increasing discounts with each follow-up, e.g., 5% → 10% → 15%), configured via discount strategy selector with conditional UI showing relevant fields per strategy, (5) **Cart Exclusion Rules** allowing businesses to exclude specific products, categories, or tags from recovery campaigns (e.g., out-of-stock items) - excluded items are filtered during cart tracking and recovery message sending; if all items are excluded, the cart is not tracked and recovery is skipped, (6) multi-provider WhatsApp integration supporting Twilio, Wati, AISensy, and MSG91 with encrypted credential storage per tenant (AES-256-GCM), provider-specific verification, automatic failover, and customer phone capture - all configured centrally in the Settings page, (7) automated email notifications powered by Resend with customizable triggers and discount incentives, (8) AI-powered cart recovery through Chroney's `handle_cart_recovery` tool for proactive assistance, and (9) cart recovery metrics in Insights Dashboard (total abandoned, recovered, revenue impact). Automated scheduler runs every 5 minutes to send recovery notifications based on configured delays and preferences, respecting the selected discount strategy and exclusion rules. All cart data is isolated by `businessAccountId` with database tables for abandoned_carts (including customer_phone field), cart_items, cart_recovery_attempts, recovery_steps, cart_exclusion_rules, and business_integrations. Currency displays use Indian Rupee (₹). Legacy route `/admin/abandoned-carts` redirects to `/cart-recovery` for backward compatibility.
-   **Data Isolation**: All business data is isolated by `businessAccountId` at the database level.

### System Design Choices
-   **Database**: PostgreSQL with Drizzle ORM and Neon serverless driver, enforcing multi-tenancy and UUID primary keys.
-   **Data Validation**: Zod schemas for end-to-end type safety.
-   **State Management**: TanStack Query for server state; local React state for UI.
-   **Security**: bcrypt for password hashing; `httpOnly`, `secure`, `sameSite=strict` session cookies; role-based middleware and database-level filtering. AES-256-GCM encryption for communication provider credentials (WhatsApp, email).
-   **Multi-Tenant Isolation**: Complete database-level isolation enforced across all storage methods and API routes using `businessAccountId`. All public endpoints (cart tracking, Shopify webhooks) validate businessAccountId existence and suspended status before processing requests to prevent data pollution and cross-tenant attacks.
-   **Cart Recovery Security**: Public endpoints (/api/cart/track, /api/webhooks/shopify/*) validate businessAccountId exists and is active before accepting data. Suspended accounts cannot track carts or receive recovery messages. Scheduler skips suspended accounts to prevent unauthorized communications.
-   **Chat Performance Optimizations**: Implemented through rotating intro messages, context-aware typing indicators, automatic memory reset, word-by-word animation, business context caching, parallel context loading, and smart tool selection for faster responses and cost reduction.

## External Dependencies

-   **AI Services**: OpenAI API (GPT-4.1 nano, GPT-4o-mini).
-   **E-commerce Integration**: Shopify GraphQL Admin API (`@shopify/shopify-api`).
-   **Database Services**: Neon Serverless PostgreSQL.
-   **Email Services**: Two-tier email architecture:
    -   **Customer-Facing Emails** (cart recovery, marketing): Multi-provider support via per-tenant EmailService - SMTP (Gmail, Outlook, etc.) or Resend API. Configured per tenant via Settings page with encrypted credential storage (AES-256-GCM).
    -   **System/Security Emails** (password resets, account notifications): Global Resend integration for reliability, independent of business email configurations to ensure password resets always work even if business email is misconfigured.
-   **SMS/WhatsApp Services**: Multi-provider support - Twilio, Wati, AISensy, MSG91 (cart recovery messages).
-   **Web Scraping**: cheerio.
-   **File Upload**: multer.
-   **Security Libraries**: `bcrypt`, `cookie-parser`.
-   **Email Libraries**: `nodemailer` (SMTP support), `resend` (Resend API).
-   **UI Component Libraries**: Radix UI.
-   **Styling & Fonts**: Google Fonts, Tailwind CSS, PostCSS.