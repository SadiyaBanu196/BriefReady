import type { GeminiOutput } from "@/lib/schema";

export interface SampleBrief {
  id: string;
  label: string;
  summary: string;
  text: string;
  demoOutput: GeminiOutput;
}

export const SAMPLE_BRIEFS: SampleBrief[] = [
  {
    id: "booking-app",
    label: "Tutor Booking App",
    summary: "Marketplace idea with vague timeline, AI mention, and no payment rules",
    text: "Hey! We want to build something like Airbnb but for booking local music tutors. Students should be able to browse tutors, pick a time slot, and pay online easily. Tutors need a simple way to manage their availability and see their bookings. It should look modern, super fast, and work great on phones. Maybe we can add AI tutor matching later? We'd love to launch ASAP, ideally before next semester, and keep the budget lean. Let us know what you think!",
    demoOutput: {
      requirements: [
        {
          id: "req-1",
          title: "Tutor discovery & browsing",
          description: "Allow students to search and browse local music tutors.",
          status: "Confirmed",
          category: "Core Flow",
          sourcePhrase: "Students should be able to browse tutors",
          rationale: "Core student-facing action is explicitly requested.",
        },
        {
          id: "req-2",
          title: "Time-slot booking",
          description: "Let students select an available slot to book a lesson.",
          status: "Confirmed",
          category: "Core Flow",
          sourcePhrase: "pick a time slot",
          rationale: "Explicit booking step is described.",
        },
        {
          id: "req-3",
          title: "Online payment processing",
          description: "Support online checkout when students book lessons.",
          status: "Unclear",
          category: "Payments",
          sourcePhrase: "pay online easily",
          rationale:
            "Payment gateway, commission split, payouts to tutors, and refund rules are unspecified.",
        },
        {
          id: "req-4",
          title: "Tutor availability & booking dashboard",
          description: "Provide tutors with controls to set availability and review bookings.",
          status: "Confirmed",
          category: "Provider Tools",
          sourcePhrase: "manage their availability and see their bookings",
          rationale: "Clear functional need stated for tutors.",
        },
        {
          id: "req-5",
          title: "Mobile-responsive web experience",
          description: "Optimize layout and interactions for mobile devices.",
          status: "Unclear",
          category: "UX",
          sourcePhrase: "work great on phones",
          rationale:
            "Unclear whether a responsive web app suffices or native iOS/Android apps are expected.",
        },
        {
          id: "req-6",
          title: "AI tutor matching",
          description: "Optional intelligent matching between students and tutors.",
          status: "Unclear",
          category: "Future Scope",
          sourcePhrase: "Maybe we can add AI tutor matching later",
          rationale: "Deferred phrasing leaves MVP inclusion ambiguous.",
        },
        {
          id: "req-7",
          title: "Authentication & verification",
          description: "Sign-up/login flows, tutor onboarding checks, and role permissions.",
          status: "Missing",
          category: "Auth",
          sourcePhrase: null,
          rationale: "A two-sided marketplace requires accounts and tutor trust/verification rules.",
        },
        {
          id: "req-8",
          title: "Cancellations, refunds & rescheduling",
          description: "Policies and workflows when lessons are cancelled or missed.",
          status: "Missing",
          category: "Payments",
          sourcePhrase: null,
          rationale: "No cancellation window or dispute policy is defined.",
        },
        {
          id: "req-9",
          title: "Notifications & reminders",
          description: "Booking confirmations and upcoming lesson reminders via email or SMS.",
          status: "Missing",
          category: "Integrations",
          sourcePhrase: null,
          rationale: "Essential for preventing no-shows, yet not mentioned.",
        },
      ],
      vaguePhrases: [
        {
          id: "vp-1",
          phrase: "something like Airbnb",
          issue: "References a massive multi-year platform without naming which core features matter.",
          suggestedClarification:
            "Include searchable tutor profiles, availability calendar, and instant slot booking; exclude messaging, reviews, and map search unless confirmed.",
        },
        {
          id: "vp-2",
          phrase: "super fast",
          issue: "Subjective performance goal with no testable metric.",
          suggestedClarification:
            "Target <2.5s Largest Contentful Paint on 4G mobile and <400ms API response times for search.",
        },
        {
          id: "vp-3",
          phrase: "launch ASAP, ideally before next semester",
          issue: "No calendar date or hard launch cutoff provided.",
          suggestedClarification:
            "Set a concrete beta launch date and lock MVP feature freeze 2 weeks prior.",
        },
        {
          id: "vp-4",
          phrase: "keep the budget lean",
          issue: "Budget range is undefined, risking major architecture mismatch.",
          suggestedClarification:
            "Confirm a target budget band and monthly third-party tool ceiling.",
        },
      ],
      unansweredDecisions: [
        {
          id: "dec-1",
          topic: "Web app vs. native mobile apps",
          whyItMatters: "Native apps significantly increase timeline, maintenance, and app-store review overhead.",
          impact: "High",
        },
        {
          id: "dec-2",
          topic: "Payment processor, commission fee & tutor payouts",
          whyItMatters: "Determines whether Stripe Connect or manual payouts are needed and drives compliance work.",
          impact: "High",
        },
        {
          id: "dec-3",
          topic: "Exact launch date & MVP budget range",
          whyItMatters: "Directly controls whether reviews, chat, and AI matching are deferred.",
          impact: "High",
        },
        {
          id: "dec-4",
          topic: "In-person vs. online lessons (or both)",
          whyItMatters: "Affects location filtering, map privacy, and video-link generation.",
          impact: "Medium",
        },
        {
          id: "dec-5",
          topic: "Admin approval & background verification for tutors",
          whyItMatters: "Impacts marketplace safety, especially if minors are booking lessons.",
          impact: "Medium",
        },
      ],
      projectBrief: {
        title: "Local Music Tutor Booking MVP",
        summary:
          "A two-sided booking platform enabling students to discover local music tutors, choose open lesson slots, and pay online while tutors manage schedules and bookings.",
        goals: [
          "Enable frictionless student discovery and lesson booking.",
          "Give tutors a simple dashboard to manage availability and bookings.",
          "Launch a lean MVP before the upcoming semester.",
        ],
        targetUsers: [
          "Students (or parents) looking for local music lessons",
          "Independent music tutors managing lesson schedules",
        ],
        scopeIn: [
          "Tutor directory and profile browsing",
          "Slot selection and booking flow",
          "Tutor availability and booking view",
          "Mobile-friendly responsive layout",
        ],
        scopeOut: [
          "AI tutor matching (deferred candidate for Phase 2)",
          "Native iOS/Android apps unless explicitly requested",
          "Reviews, live chat, and automated payouts until confirmed",
        ],
        constraints: [
          "Lean budget expectation (exact range TBD)",
          "Fast mobile experience required",
          "Target launch before next semester (exact date TBD)",
        ],
        timelineAndBudget:
          "Client requested ASAP launch before next semester on a lean budget; exact date and dollar range are not yet confirmed.",
      },
      deliverables: [
        {
          id: "del-1",
          item: "Discovery & MVP scope sign-off",
          description: "Confirmed feature list, platform choice, payment model, and milestone dates.",
          linkedRequirementIds: ["req-3", "req-5", "req-6"],
        },
        {
          id: "del-2",
          item: "Tutor directory & profile pages",
          description: "Responsive listing and detail views with instrument/location filters.",
          linkedRequirementIds: ["req-1", "req-5"],
        },
        {
          id: "del-3",
          item: "Student booking & slot selection flow",
          description: "Calendar picker with double-booking prevention.",
          linkedRequirementIds: ["req-2"],
        },
        {
          id: "del-4",
          item: "Tutor availability & booking dashboard",
          description: "Self-serve schedule management and upcoming booking list.",
          linkedRequirementIds: ["req-4"],
        },
        {
          id: "del-5",
          item: "Payment & cancellation integration",
          description: "Checkout integration plus agreed refund/reschedule handling.",
          linkedRequirementIds: ["req-3", "req-8"],
        },
      ],
      clientQuestions: [
        {
          id: "q-1",
          question:
            "What is your exact target launch date (when does 'next semester' start) and your realistic MVP budget range?",
          priority: "P0",
          reason: "Locks scope immediately so the team knows what fits before launch.",
          linkedItem: "Timeline & Budget",
        },
        {
          id: "q-2",
          question:
            "Do you need automated split payouts to tutors and a platform commission at launch, or a simpler checkout with manual payouts?",
          priority: "P0",
          reason: "Marketplace payout compliance heavily impacts engineering effort.",
          linkedItem: "req-3",
        },
        {
          id: "q-3",
          question:
            "Is a fast mobile-responsive web app sufficient for launch, or do you require native App Store / Play Store apps?",
          priority: "P0",
          reason: "Determines architecture and doubles/triples effort if native.",
          linkedItem: "req-5",
        },
        {
          id: "q-4",
          question:
            "Are lessons in-person, virtual, or both — and do tutors need manual approval or verification before going live?",
          priority: "P1",
          reason: "Changes search filters, address privacy, and onboarding workflows.",
          linkedItem: "req-7",
        },
        {
          id: "q-5",
          question:
            "What cancellation, rescheduling, and refund window do you want enforced between students and tutors?",
          priority: "P1",
          reason: "Prevents edge-case disputes once real payments flow.",
          linkedItem: "req-8",
        },
        {
          id: "q-6",
          question:
            "Can AI tutor matching stay strictly in Phase 2 after you validate core bookings?",
          priority: "P2",
          reason: "Prevents scope creep during MVP delivery.",
          linkedItem: "req-6",
        },
      ],
    },
  },
  {
    id: "bakery-site",
    label: "Local Bakery Ordering",
    summary: "Small business site wanting pre-orders without clear fulfillment rules",
    text: "Our neighborhood bakery needs a fresh website to replace our outdated page. Customers should see our daily menu and be able to pre-order cakes for weekend pickup. We also want to collect catering inquiries somehow. Make it feel warm and artisanal like our shop, and easy for our staff to update menu items when things sell out. We're hoping to spend as little as possible and launch before the holiday rush.",
    demoOutput: {
      requirements: [
        {
          id: "req-1",
          title: "Daily menu showcase",
          description: "Display current bakery items clearly to visiting customers.",
          status: "Confirmed",
          category: "Core Flow",
          sourcePhrase: "see our daily menu",
          rationale: "Core content page explicitly requested.",
        },
        {
          id: "req-2",
          title: "Weekend cake pre-orders",
          description: "Accept advance cake orders scheduled for weekend pickup.",
          status: "Unclear",
          category: "Orders",
          sourcePhrase: "pre-order cakes for weekend pickup",
          rationale: "Cut-off times, flavor customization, deposits, and payment method are unclear.",
        },
        {
          id: "req-3",
          title: "Catering inquiry intake",
          description: "Provide a way for event customers to request catering.",
          status: "Unclear",
          category: "Leads",
          sourcePhrase: "collect catering inquiries somehow",
          rationale: "Unclear if a simple contact form suffices or quote automation is expected.",
        },
        {
          id: "req-4",
          title: "Staff menu editing & sold-out status",
          description: "Non-technical staff can update offerings and mark items sold out.",
          status: "Confirmed",
          category: "Admin",
          sourcePhrase: "easy for our staff to update menu items when things sell out",
          rationale: "Clear operational workflow need stated.",
        },
        {
          id: "req-5",
          title: "Allergen & dietary labeling",
          description: "Indicate nuts, gluten, dairy, and vegan options on menu items.",
          status: "Missing",
          category: "Compliance",
          sourcePhrase: null,
          rationale: "Crucial for food businesses and cake pre-orders.",
        },
        {
          id: "req-6",
          title: "Order notifications & pickup capacity limits",
          description: "Alert staff on new orders and cap cakes per weekend slot.",
          status: "Missing",
          category: "Operations",
          sourcePhrase: null,
          rationale: "Avoids overbooking kitchen capacity during holiday peaks.",
        },
      ],
      vaguePhrases: [
        {
          id: "vp-1",
          phrase: "collect catering inquiries somehow",
          issue: "Leaves workflow open — email form, CRM, or PDF menu?",
          suggestedClarification:
            "Provide a catering request form (date, guest count, dietary notes, budget) that emails the bakery inbox.",
        },
        {
          id: "vp-2",
          phrase: "feel warm and artisanal",
          issue: "Brand mood needs visual references and photo availability.",
          suggestedClarification:
            "Share 2–3 reference sites, brand colors, and confirm whether professional photos exist.",
        },
        {
          id: "vp-3",
          phrase: "spend as little as possible",
          issue: "No fixed budget ceiling or monthly hosting limit stated.",
          suggestedClarification:
            "Confirm one-time build budget and acceptable monthly SaaS/payment fees.",
        },
      ],
      unansweredDecisions: [
        {
          id: "dec-1",
          topic: "Pay online at pre-order vs. pay at pickup",
          whyItMatters: "Decides whether full e-commerce checkout and tax handling are required.",
          impact: "High",
        },
        {
          id: "dec-2",
          topic: "Cake customization options & order cutoff window",
          whyItMatters: "Prevents impossible last-minute custom cake orders.",
          impact: "High",
        },
        {
          id: "dec-3",
          topic: "Menu photography & existing brand assets",
          whyItMatters: "Determines if photography or stock imagery needs to be sourced.",
          impact: "Medium",
        },
      ],
      projectBrief: {
        title: "Neighborhood Bakery Website & Pre-Order MVP",
        summary:
          "A warm, mobile-friendly bakery site featuring a staff-editable daily menu, weekend cake pre-orders, and a catering inquiry flow launched ahead of the holiday rush.",
        goals: [
          "Modernize the bakery's online presence.",
          "Streamline weekend cake pre-orders without phone tag.",
          "Let staff quickly mark sold-out items.",
        ],
        targetUsers: [
          "Local walk-in customers checking the daily menu",
          "Weekend cake buyers and local event planners",
          "Bakery staff updating daily inventory",
        ],
        scopeIn: [
          "Responsive daily menu page",
          "Staff-editable item & sold-out toggle",
          "Weekend cake pre-order flow",
          "Catering inquiry form",
        ],
        scopeOut: [
          "Delivery routing or nationwide shipping",
          "Customer loyalty points program",
        ],
        constraints: [
          "Minimal ongoing budget",
          "Launch before the holiday rush (exact date TBD)",
        ],
        timelineAndBudget:
          "Launch requested before the holiday rush at minimal cost; specific cutoff date and budget range pending.",
      },
      deliverables: [
        {
          id: "del-1",
          item: "Menu structure & brand direction",
          description: "Typography, warm color palette, allergen badges, and photo checklist.",
          linkedRequirementIds: ["req-1", "req-5"],
        },
        {
          id: "del-2",
          item: "Staff menu management panel",
          description: "Simple editor to add items and toggle sold-out status.",
          linkedRequirementIds: ["req-4"],
        },
        {
          id: "del-3",
          item: "Weekend cake pre-order form/checkout",
          description: "Pickup slot selector, order cutoff rule, and confirmation message.",
          linkedRequirementIds: ["req-2", "req-6"],
        },
        {
          id: "del-4",
          item: "Catering inquiry form",
          description: "Event date, headcount, and message delivery to bakery email.",
          linkedRequirementIds: ["req-3"],
        },
      ],
      clientQuestions: [
        {
          id: "q-1",
          question: "Should customers pay online when pre-ordering cakes, leave a deposit, or pay in-store at pickup?",
          priority: "P0",
          reason: "Determines payment setup, fees, and refund complexity.",
          linkedItem: "req-2",
        },
        {
          id: "q-2",
          question: "What is the exact holiday launch deadline and your maximum budget for build + monthly tools?",
          priority: "P0",
          reason: "Shapes whether we use free-tier CMS tools vs. custom checkout.",
          linkedItem: "Timeline & Budget",
        },
        {
          id: "q-3",
          question: "What is the weekly cutoff time and maximum cake capacity per weekend?",
          priority: "P1",
          reason: "Prevents overbooking the kitchen.",
          linkedItem: "req-6",
        },
        {
          id: "q-4",
          question: "Do you already have high-resolution photos of your cakes and daily menu items?",
          priority: "P2",
          reason: "Visual polish depends heavily on authentic photography.",
          linkedItem: "Brand Direction",
        },
      ],
    },
  },
  {
    id: "ops-dashboard",
    label: "Internal Ops Dashboard",
    summary: "B2B internal tool with spreadsheets, alerts, and undefined permissions",
    text: "Our operations team is drowning in spreadsheets and needs one clean internal dashboard. Managers want real-time visibility into open tickets, delivery delays, and vendor status. It needs to connect to our existing tools and send alerts when something goes wrong. Everyone on the team should have the right access level. Needs to be secure, reliable, and easy to maintain.",
    demoOutput: {
      requirements: [
        {
          id: "req-1",
          title: "Unified operational dashboard",
          description: "Replace manual spreadsheets with a centralized view for managers.",
          status: "Confirmed",
          category: "Core Flow",
          sourcePhrase: "one clean internal dashboard",
          rationale: "Primary objective clearly stated.",
        },
        {
          id: "req-2",
          title: "Real-time tickets, delays & vendor status",
          description: "Surface open tickets, delivery delays, and vendor health metrics.",
          status: "Unclear",
          category: "Data",
          sourcePhrase: "real-time visibility into open tickets, delivery delays, and vendor status",
          rationale: "True real-time streaming vs. 5–15 min polling is undefined; data definitions missing.",
        },
        {
          id: "req-3",
          title: "Integrations with existing tools",
          description: "Pull data from current operational systems.",
          status: "Unclear",
          category: "Integrations",
          sourcePhrase: "connect to our existing tools",
          rationale: "None of the actual tools (Jira, Zendesk, Sheets, ERP, etc.) are named.",
        },
        {
          id: "req-4",
          title: "Incident alerting",
          description: "Trigger notifications when thresholds or failures occur.",
          status: "Unclear",
          category: "Notifications",
          sourcePhrase: "send alerts when something goes wrong",
          rationale: "Alert rules, channels (Slack/email/SMS), and escalation owners are missing.",
        },
        {
          id: "req-5",
          title: "Role-based access control",
          description: "Enforce distinct permissions across team roles.",
          status: "Unclear",
          category: "Auth",
          sourcePhrase: "right access level",
          rationale: "Roles and read/write boundaries are not enumerated.",
        },
        {
          id: "req-6",
          title: "Audit logging & data retention",
          description: "Track edits, alert acknowledgments, and historical metrics.",
          status: "Missing",
          category: "Security",
          sourcePhrase: null,
          rationale: "Important for compliance and debugging operational incidents.",
        },
      ],
      vaguePhrases: [
        {
          id: "vp-1",
          phrase: "connect to our existing tools",
          issue: "Cannot estimate integration complexity without exact vendor names and API access.",
          suggestedClarification:
            "List the exact source tools (e.g., Google Sheets, Zendesk, Airtable) and confirm API availability.",
        },
        {
          id: "vp-2",
          phrase: "when something goes wrong",
          issue: "Alert conditions are completely subjective.",
          suggestedClarification:
            "Define concrete alert triggers (e.g., delivery delayed > 4 hours or vendor status = down).",
        },
        {
          id: "vp-3",
          phrase: "secure, reliable, and easy to maintain",
          issue: "Non-functional buzzwords without measurable acceptance criteria.",
          suggestedClarification:
            "Specify SSO requirement, target uptime, automated tests, and team-preferred tech stack.",
        },
      ],
      unansweredDecisions: [
        {
          id: "dec-1",
          topic: "Exact source systems & API availability",
          whyItMatters: "Each integration carries distinct auth, rate limits, and data cleanup work.",
          impact: "High",
        },
        {
          id: "dec-2",
          topic: "Refresh cadence (live WebSockets vs. scheduled sync)",
          whyItMatters: "Avoids over-engineering infrastructure if 5-minute refresh meets business needs.",
          impact: "High",
        },
        {
          id: "dec-3",
          topic: "Role matrix & authentication provider",
          whyItMatters: "Controls access rules and whether company SSO is required.",
          impact: "Medium",
        },
      ],
      projectBrief: {
        title: "Internal Operations Visibility Dashboard",
        summary:
          "A role-based internal dashboard consolidating open tickets, delivery delays, and vendor status from existing tools with configurable alerting.",
        goals: [
          "Eliminate manual spreadsheet consolidation.",
          "Give managers timely visibility into tickets, delays, and vendor status.",
          "Alert the right owners proactively on operational issues.",
        ],
        targetUsers: [
          "Operations managers monitoring daily health",
          "Ops coordinators updating or escalating issues",
        ],
        scopeIn: [
          "Central status dashboard for tickets, delays, and vendors",
          "Read-only or defined role access",
          "Threshold-based alert notifications",
        ],
        scopeOut: [
          "Replacing underlying ticketing or ERP systems",
          "External customer portal access",
        ],
        constraints: [
          "Must integrate with existing unnamed tools",
          "Internal security & maintainability expectations",
        ],
        timelineAndBudget: "Neither target launch date nor budget range was provided.",
      },
      deliverables: [
        {
          id: "del-1",
          item: "Integration & data mapping inventory",
          description: "List of connected tools, API auth methods, and KPI definitions.",
          linkedRequirementIds: ["req-2", "req-3"],
        },
        {
          id: "del-2",
          item: "Role matrix & auth setup",
          description: "Documented Viewer/Editor/Admin permissions.",
          linkedRequirementIds: ["req-5"],
        },
        {
          id: "del-3",
          item: "Operations overview dashboard",
          description: "Filters for tickets, delivery delays, and vendor status.",
          linkedRequirementIds: ["req-1", "req-2"],
        },
        {
          id: "del-4",
          item: "Alert rules & notification hooks",
          description: "Configurable rules routed to Slack or email.",
          linkedRequirementIds: ["req-4"],
        },
      ],
      clientQuestions: [
        {
          id: "q-1",
          question: "Which exact tools hold your tickets, delivery tracking, and vendor statuses today — and do they expose APIs?",
          priority: "P0",
          reason: "Integration feasibility and effort depend entirely on these systems.",
          linkedItem: "req-3",
        },
        {
          id: "q-2",
          question: "What specific events should trigger alerts, and which channel (Slack, email, SMS) should receive them?",
          priority: "P0",
          reason: "Turns 'when something goes wrong' into testable rules.",
          linkedItem: "req-4",
        },
        {
          id: "q-3",
          question: "Does 'real-time' mean sub-second updates, or is refreshing every 5–15 minutes acceptable?",
          priority: "P1",
          reason: "Keeps hosting costs and architecture drastically simpler.",
          linkedItem: "req-2",
        },
        {
          id: "q-4",
          question: "Please list each team role (e.g., Admin, Manager, Viewer) and what actions each can take.",
          priority: "P1",
          reason: "Required to implement safe permissions.",
          linkedItem: "req-5",
        },
        {
          id: "q-5",
          question: "What is your target rollout date and which tech stack is easiest for your internal team to maintain?",
          priority: "P2",
          reason: "Aligns handoff and MVP scope.",
          linkedItem: "Timeline & Budget",
        },
      ],
    },
  },
];
