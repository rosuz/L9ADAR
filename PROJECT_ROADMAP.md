# L9aDar Project Completion Roadmap

This roadmap tracks the features that are complete, mostly complete, incomplete, or
still missing. It is intended to keep all developers aligned before evaluation.

## Status legend

- **Complete**: implemented and connected to the application.
- **Mostly complete**: the main implementation exists, but integration or testing remains.
- **Incomplete**: code or UI exists, but an important part is missing.
- **Missing**: not implemented yet.

## Points and completion calculations

The official rubric gives **2 points for a Major module** and **1 point for a
Minor module**. A point is only claimable after the feature is implemented,
connected, tested, and demonstrated during evaluation.

### Points currently available

| Rubric module | Type | Points | Current evidence/status |
| --- | --- | ---: | --- |
| Frontend and backend frameworks (React + Express) | Major | 2 | Implemented |
| Real-time features (Socket.IO chat, presence, typing) | Major | 2 | Implemented |
| User interaction (profiles, friends, direct chat) | Major | 2 | Implemented |
| ORM (Prisma) | Minor | 1 | Implemented |
| Standard user management | Major | 2 | Implemented |
| Google OAuth 2.0 | Minor | 1 | Backend implemented; browser flow needs final verification |
| Advanced permissions (admin/user roles and CRUD protection) | Major | 2 | Implemented; frontend role-gated views need verification |
| Monitoring with Prometheus and Grafana | Major | 2 | Implemented |
| Health/status page, backups, and recovery tooling | Minor | 1 | Tooling exists; restore procedure still needs testing/documentation |
| **Current conservative total** |  | **15** | Subject to successful demonstration |
| Custom design system | Minor | +1 possible | Reusable components and styling exist; design-system requirements need proof |
| **Current possible total** |  | **15–16** | Before new modules are completed |

### Points that can be added

| Completion target | Type | Points | Required before claiming |
| --- | --- | ---: | --- |
| Secured public API | Major | +2 | API key, rate limiting, documentation, and at least five endpoints |
| Complete notification system | Minor | +1 | Persistent notifications for creation, update, and deletion actions |
| Advanced search | Minor | +1 | Filters, sorting, pagination, and real backend data |
| File upload and management | Minor | +1 | Multiple file types, validation, secure storage, preview, progress, and deletion |
| WCAG 2.1 AA accessibility | Major | +2 | Keyboard, screen-reader, assistive-technology, and contrast testing |
| Three-language internationalization | Minor | +1 | Three complete translations and a language switcher |
| RTL support | Minor | +1 | Complete mirrored layout for Arabic or Hebrew |
| Additional browser support | Minor | +1 | Fully tested Firefox, Safari, or Edge support |
| AI recommendation system | Major | +2 | Connect the recommender to real user behavior and display tested results |
| AI content moderation | Minor | +1 | Moderate user content before persistence and document blocked/flagged cases |
| Advanced analytics dashboard | Major | +2 | User-facing interactive charts, filters, real-time updates, and export |
| Data export/import | Minor | +1 | Validated bulk export/import in multiple formats |
| GDPR compliance | Minor | +1 | Data request, readable export, deletion, and confirmation emails |
| ELK log management | Major | +2 | Elasticsearch, Logstash, Kibana, retention, and secure access |

### Total scenarios

| Scenario | Calculation | Raw points |
| --- | --- | ---: |
| Current conservative estimate | Implemented modules above | **15** |
| Current estimate including design system | `15 + 1` | **15–16** |
| Complete all non-gaming additions in this roadmap | `15–16 + 19` | **34–35** |
| Maximum score normally credited as bonus | Minimum 14 mandatory points + maximum 5 bonus points | **19** |

The `34–35` figure is only the raw sum of every possible module listed here.
It is not the expected final grade: the subject permits a maximum of **5 bonus
points beyond the required 14**, and evaluators only count fully functional
modules. The team should target at least **14 validated points**, then select
the most realistic extra modules for up to **5 bonus points**.

Gaming modules are not included in these totals. They require a complete game
first and should only be added if the team intentionally changes the project
scope.

### Product calculations to preserve during completion

| Calculation | Formula | Completion check |
| --- | --- | --- |
| Rent per person | `total rent / number of occupants` | Show the estimate with the housing capacity and confirmed member count |
| Remaining spots | `maximum capacity - confirmed members` | Never display a negative value; update after invitations are accepted or members leave |
| Roommate compatibility | `matching preferences / 3 × 100` | The current frontend compares cleanliness, sociability, and atmosphere; verify the result is based on real API data |
| Match filter | `match score >= 50%` | Keep the threshold explicit or make it configurable; do not describe it as backend ranking because ranking is currently frontend-owned |

## Priority roadmap

| Priority | Feature | Status | Work required | Definition of done |
| --- | --- | --- | --- | --- |
| P0 | Privacy Policy | Incomplete | Create a real `/privacy` page and link it from the footer. | The page is accessible and contains project-specific privacy information. |
| P0 | Terms of Service | Incomplete | Create a real `/terms` page and link it from the footer. | The page is accessible and contains complete terms. |
| P0 | README | Incomplete | Rewrite it in English with team roles, stack, schema, modules, points, contributions, setup, and AI usage. | README satisfies all subject requirements. |
| P0 | Frontend/backend integration | Incomplete | Replace mock data and local-only session handling with real API calls. | Main user flows work with PostgreSQL data after reload. |
| P0 | Authentication | Mostly complete | Test signup, login, logout, expiration, and Google OAuth in the browser. | All authentication flows work end-to-end. |
| P1 | Messaging | Mostly complete | Test two accounts, unread messages, reconnection, and error handling. | Two users can chat reliably in real time. |
| P1 | Friends and online status | Mostly complete | Connect the frontend to friend APIs and display live statuses. | Users can add, accept, remove, and see friends online. |
| P1 | Profile management | Mostly complete | Connect profile setup, editing, and avatar pages to the backend. | Profile data persists after logout and reload. |
| P1 | Housing listings | Mostly complete | Connect listing creation, editing, deletion, and display to the UI. | Users can manage and view real listings. |
| P1 | Search | Incomplete | Implement filtering by city, budget, and date, plus sorting and pagination. | Search results are real, filtered, sorted, and paginated. |
| P1 | Notifications | Incomplete | Add a persistent notification model, API, Socket.IO events, and read/unread UI. | CRUD actions generate persistent notifications. |
| P1 | AI recommendations | Incomplete | Add a recommendation endpoint and call the AI service from the backend. | Recommendations use real user data and appear in the UI. |
| P1 | AI moderation | Incomplete | Call moderation before saving chat messages or other user text. | Unsafe content is blocked or flagged and documented. |
| P2 | File management | Incomplete | Add secure uploads, validation, previews, progress, and deletion. | Users can safely upload and manage supported files. |
| P2 | Accessibility | Incomplete | Test keyboard navigation, focus states, labels, contrast, errors, and screen readers. | Main flows meet WCAG 2.1 AA requirements. |
| P2 | Browser compatibility | Missing | Test Chrome, Firefox, and Edge and fix browser-specific problems. | Core features work in all required browsers. |
| P2 | GDPR features | Missing | Add data export, account deletion, confirmation, and readable exports. | Users can request, download, and delete their data. |
| P2 | Application analytics | Incomplete | Add user-facing charts, filters, date ranges, and export. | Dashboard shows useful application data. |
| P2 | Backup recovery | Mostly complete | Document and test restoring PostgreSQL and media backups. | A tested disaster-recovery procedure exists. |
| P3 | Public API | Missing | Add API keys, rate limiting, documentation, and at least five public endpoints. | External clients can securely use the documented API. |
| P3 | Internationalization | Missing | Add three translations and a language selector. | All user-facing text switches between three languages. |
| P3 | RTL support | Missing | Add Arabic or Hebrew and mirror the layout. | RTL works throughout the application. |
| P3 | ELK logging | Missing | Add Elasticsearch, Logstash, Kibana, retention, and access control. | Logs are collected, searchable, visualized, and retained securely. |
| P3 | Game modules | Missing | Only implement if the team chooses gaming modules. | A complete multiplayer game exists before claiming game points. |

## Already implemented

These features are present in the current `dev` branch and should be regression-tested:

- React/Vite frontend
- Express backend
- PostgreSQL with Prisma
- Docker Compose deployment
- HTTPS Nginx gateway
- Password authentication with bcrypt and JWT
- Google OAuth backend flow
- User profiles and avatar upload
- Friends and friendship requests
- Direct messaging with Socket.IO
- Online status and typing indicators
- Housing listing CRUD
- Saved roommates
- Admin/user roles and protected routes
- Prometheus metrics and Grafana dashboards
- Alertmanager configuration
- Health checks and Gatus status page
- PostgreSQL and media backup scripts

## Recommended team order

1. Finish the Privacy Policy, Terms of Service, and README.
2. Replace mock frontend data with real API integration.
3. Test authentication, profiles, listings, friends, and chat with multiple accounts.
4. Finish search and notifications.
5. Wire the AI recommendation and moderation services.
6. Complete accessibility and backup-recovery testing.
7. Add optional modules only after the core application is stable.

## Contribution rule

Before claiming a feature as complete, add a short note to the relevant commit or
pull request describing:

- what was implemented;
- how it was tested;
- which subject module it supports;
- any remaining limitation.

