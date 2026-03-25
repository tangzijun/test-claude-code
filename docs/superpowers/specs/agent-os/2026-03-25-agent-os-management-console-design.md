# Agent OS Management Console Design

## Goal

Define the product-facing management console for `agent-os` from the perspective of an Agent administrator.

This design covers:

- the management entry experience
- the information architecture for a single Agent workspace
- the responsibility of each top-level management page
- the layout model for the primary pages
- the visual and implementation constraints for the UI system

This design does not cover:

- runtime chat UI
- public-facing contact experiences
- platform-wide admin surfaces outside Agent OS
- implementation tasks or delivery sequencing

## Product Position

The Agent OS management console is not a global analytics dashboard.

It is a management workspace where an Agent administrator:

- chooses an Agent to manage
- enters that Agent's workspace
- manages service objects, ongoing work, execution traces, integrations, and access

The product model is intentionally simple:

1. the top-level management home shows an Agent list
2. entering an Agent opens a dedicated Agent workspace
3. all deeper management actions happen inside that single-Agent workspace

## Primary User

The primary user is the Agent administrator.

This user is responsible for:

- creating and maintaining Agents
- managing contacts served by the Agent
- reviewing tasks and execution outcomes
- configuring integrations and API keys
- updating the Agent's own configuration

This design is not optimized for a platform super-admin or a read-only observer.

## Design Constraints

### UI System Constraint

The console must be built entirely with `shadcn/ui` components and standard composition patterns.

The design must not depend on custom visual styling systems, bespoke component styling, or special-purpose decorative CSS. The product should look like a clear, stable, well-structured control surface built from existing `shadcn` primitives.

This means the UI should rely on:

- `Card`
- `Tabs`
- `Table`
- `Badge`
- `Button`
- `Input`
- `Select`
- `Sheet` or `Drawer`
- form primitives
- standard layout composition

### Visual Position

Because custom styling is out of scope, the desired visual result is:

- clean
- stable
- product-oriented
- not overloaded

The target is a high-quality standard control console, not a heavily branded marketing-style interface.

## Information Architecture

## Top-Level Entry

The management home page contains only one primary object group:

- `Agents`

This page is a lightweight entry surface. It is not a dashboard and it should not attempt to expose deep operational state.

### Agent Index Responsibilities

The Agent index page should help the user do only two things:

1. identify the correct Agent
2. enter that Agent's workspace

## Agent Workspace

When the user enters an Agent, the console switches into a single-Agent workspace with six top-level sections:

- `Contacts`
- `Tasks`
- `Runs`
- `Integrations`
- `API Keys`
- `Settings`

These sections are chosen because they correspond to real Agent OS management objects or management surfaces.

### Why These Are Top-Level

- `Contacts` is a first-class runtime service object
- `Tasks` is a first-class long-lived work object
- `Runs` is the execution fact center
- `Integrations` is an independent governance surface
- `API Keys` is an independent runtime access surface
- `Settings` owns the Agent's own identity and behavioral configuration

### What Is Not Top-Level

The following concepts matter, but should not be top-level navigation items in the first version:

- `Memory`
- `Conversation`
- `Message`
- `Truth`
- `Audit`
- `ToolCapability`
- `Draft`

They should instead appear as contextual views inside the primary top-level pages.

## Page Responsibilities

## 1. Agents

The `Agents` page is the management home.

It uses a simple card grid. Each card should contain enough information to identify an Agent and decide whether to enter it.

### Card Content

Each Agent card should show:

- Agent name
- short identity or responsibility summary
- status
- contacts count
- tasks count
- last activity time
- primary action: `Enter Workspace`

### Page Structure

- page header
- lightweight toolbar with search and status filter
- responsive card grid

The page should remain intentionally light. It should not absorb run diagnostics, integration warnings, or deep operational summaries.

## 2. Contacts

The `Contacts` page is the service-object management page.

This page is where the administrator understands who the Agent is serving and what the current relationship context looks like.

### Core Responsibilities

- list contacts
- search and filter contacts
- inspect a single contact
- review recent interaction context
- inspect contact-scoped memories
- see related tasks and recent runs

### Layout Model

The recommended layout is:

- toolbar on top
- contacts list on the left
- contact detail panel on the right

### Contact Detail Contents

The contact detail view should include:

- basic profile information
- recent conversation or message history
- contact-scoped memories
- related tasks
- recent runs

`Conversation` and `Message` belong here as contextual interaction views rather than top-level navigation.

## 3. Tasks

The `Tasks` page is the long-lived work management page.

It is not an execution log. It answers whether an ongoing piece of work is healthy, blocked, paused, or progressing.

### Core Responsibilities

- list tasks
- filter tasks by status and target contact
- create or edit tasks
- review next execution or schedule state
- inspect recent execution results
- pause, resume, or terminate tasks

### Layout Model

The recommended layout is:

- top toolbar
- task list
- task detail panel or secondary detail view

### Task List Fields

- task goal or title
- status
- target contact
- last execution time
- recent result summary
- next execution or scheduling state

### Task Detail Contents

- task goal and description
- status
- target contact
- recent runs
- blocking or failure reasons
- task actions

## 4. Runs

The `Runs` page is the execution trace and diagnosis page.

This is the most operationally technical page in the console.

### Core Responsibilities

- list runs
- filter runs by time, status, contact, and task
- inspect a single run in detail
- understand truth state and reason codes
- inspect memory suggestions and audit records
- diagnose failure or policy blocks

### Layout Model

The recommended layout is:

- filter toolbar on top
- run list on the left
- run detail view on the right

### Run List Fields

- timestamp
- status
- contact
- related task
- truth state
- summary or reason code

### Run Detail Sections

The run detail should be split into:

- `Outcome`
- `Execution`
- `Memory`
- `Audit`

`Truth`, `Audit`, and memory suggestion data belong here rather than as separate top-level pages.

## 5. Integrations

The `Integrations` page is the external capability governance page.

It should reflect the agent-scoped integration model already defined in Agent OS.

### Core Responsibilities

- list installed integrations
- inspect installation or authorization state
- recheck integration state
- inspect discovered tools
- manage tool bindings

### Structural Principle

The page should preserve the three-layer model:

1. integration installation
2. integration tool inventory
3. tool binding policy

These should not be flattened into one undifferentiated table.

### Layout Model

The page should be divided into:

- installed integrations section
- tools and bindings section

### Integration Item Fields

- integration name
- status
- authorization or configuration completion state
- last recheck time
- primary actions such as open, recheck, disable

### Detailed View

The detailed integration view should show:

- installation state
- configuration or auth state
- discovered tools
- binding state

## 6. API Keys

The `API Keys` page is the runtime access management page.

This page should be intentionally narrow and security-focused.

### Core Responsibilities

- list keys
- create keys
- disable keys
- revoke keys
- inspect last-used time and purpose notes

### Layout Model

- page header
- primary action: `Create Key`
- key list

### Key List Fields

- name
- status
- created time
- last used time
- short usage note

The key creation experience should be a lightweight modal or dialog. Full key material should only be shown once at creation time.

## 7. Settings

The `Settings` page is the Agent self-configuration page.

It should not become a dumping ground for every field not placed elsewhere.

### Core Responsibilities

- edit Agent name and summary
- manage persona-level identity and responsibility fields
- configure runtime rules or boundaries
- enable or disable the Agent
- perform dangerous operations

### Recommended Sections

- `Basic`
- `Persona`
- `Runtime Rules`
- `Danger Zone`

Any configuration that clearly belongs to contacts, tasks, runs, integrations, or keys should stay out of this page.

## Navigation Model

## Agent Workspace Shell

The single-Agent workspace should use a stable shell:

- back link to the Agent list
- Agent header block
- top-level tabs for the six sections
- persistent content area below

### Agent Header Contents

- Agent name
- status badge
- short summary
- limited global actions such as enable, disable, or edit

The shell should remain stable across sections so the workspace feels like one product surface rather than six unrelated admin pages.

## Wireframe-Level Layout Guidance

## Agents Page

- header with page title and create action
- search and status filter bar
- responsive grid of Agent cards

## Contacts Page

- search and filter toolbar
- left-side contact list
- right-side contact detail

## Tasks Page

- task filters on top
- list view with detail panel

## Runs Page

- dense filter toolbar
- run list
- detail view split into outcome, execution, memory, and audit

## Integrations Page

- installed integrations at the top
- tools and bindings below

## API Keys Page

- simple list plus create action

## Settings Page

- sectioned forms inside stacked cards

## Interaction Principles

The management console should follow these interaction rules:

1. the Agent list is only for selecting an Agent
2. complexity begins only after entering a single-Agent workspace
3. contextual supporting data stays inside the relevant top-level page
4. long-lived work and execution traces remain separate
5. security-sensitive actions stay constrained and explicit

## Design Summary

The Agent OS management console should be a clear Agent-first control surface with:

- a lightweight Agent list home
- a stable single-Agent workspace
- six top-level management sections
- no standalone top-level memory page in the first version
- pure `shadcn/ui` component composition without custom visual styling

This keeps the initial product shape focused, understandable, and aligned with the current Agent OS domain model.
