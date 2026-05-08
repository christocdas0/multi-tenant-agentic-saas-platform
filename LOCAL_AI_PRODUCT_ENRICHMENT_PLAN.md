# Local AI Product Enrichment Plan

## Objective

Build the first practical AI workflow for the platform using a local model first, with future support for OpenAI or another hosted provider without reworking the architecture.

The first workflow will be:

1. Product enrichment

Initial constraints:

1. Local model only for now
2. `llama3.2:latest` via Ollama
3. Access restricted to `platform_admin`
4. Local development and Docker-based app runtime
5. Synchronous request/response first
6. Background jobs and multi-provider support designed in, but not implemented all at once

## Confirmed Decisions

1. Model runtime: Ollama
2. Local model: `llama3.2:latest`
3. First AI feature: product enrichment
4. Allowed role for phase 1: `platform_admin`
5. Deployment mode for now: local only
6. Future direction: optional OpenAI support later

## Why This First Workflow

This project is closer to the target product if the first AI feature is tied to a real retail/catalog workflow rather than a generic chatbot.

Product enrichment is a better first slice because it:

1. Aligns with sourcing, buying, and catalogue workflows
2. Uses existing product entities already present in the platform
3. Can be demonstrated clearly from the UI
4. Can later be extended into background jobs, embeddings, and richer AI flows
5. Keeps the first implementation bounded and testable

## High-Level Architecture

### Runtime

1. Frontend: React application
2. Backend: FastAPI application
3. Local LLM runtime: Ollama on host machine
4. Data store: MongoDB for core app data and AI run history
5. Redis/Celery: available for later async AI tasks
6. PostgreSQL: left as structured-data scaffolding for later stages

### Local Request Flow

```text
Frontend
-> FastAPI backend
-> Ollama local endpoint
-> normalized structured enrichment response
-> frontend preview
-> user accepts/edits
-> normal product save flow
```

### Windows Local Setup Assumption

If backend runs inside Docker and Ollama runs on the host:

```text
OLLAMA_BASE_URL=http://host.docker.internal:11434
```

If backend runs directly on host:

```text
OLLAMA_BASE_URL=http://localhost:11434
```

## Provider Strategy

The implementation should not call Ollama directly from route handlers.

Instead, create a provider abstraction so we can swap to OpenAI later.

### Target Design

```text
backend/app/
  services/
    llm_factory.py
    ai/
      product_enrichment_service.py
  providers/
    llm/
      base.py
      ollama_provider.py
      openai_provider.py   # later
```

### Expected Responsibility Split

1. Route layer:
   validate request, enforce RBAC, pass request to service
2. AI service layer:
   build prompt, call provider, normalize output
3. Provider layer:
   talk to Ollama now, OpenAI later
4. Workflow layer:
   LangGraph orchestration for enrichment steps

## RBAC For Phase 1

### Current Decision

Allow only:

1. `platform_admin`

Do not allow yet:

1. `tenant_admin`
2. `buyer`
3. `planner`
4. `viewer`

### Why

1. Keeps initial AI rollout controlled
2. Avoids wide access before tracking and audit are implemented
3. Makes debugging easier during the first local-only phase

## First Feature Scope: Product Enrichment

### Input

1. Product name
2. Category
3. Description
4. Currency
5. Optional image URL
6. Optional existing tags/metadata later

### Output

The workflow should return structured suggestions such as:

1. Improved product name
2. Refined description
3. Suggested category
4. Suggested tags
5. Suggested metadata block
6. Optional confidence or notes field later

### UI Goal

Inside the product create modal:

1. User enters partial product information
2. User clicks an AI action such as `Generate with AI`
3. Backend returns enrichment suggestions
4. UI fills or previews the suggested fields
5. User edits if needed
6. User saves product normally

## LangGraph Workflow Plan

The first graph should stay intentionally small.

### Proposed Graph

```text
validate_input
-> load_context
-> build_prompt
-> invoke_model
-> normalize_output
-> return_result
```

### Notes

1. No autonomous looping in phase 1
2. No external web search in phase 1
3. No supplier tools in phase 1
4. No embeddings in phase 1
5. No background execution in phase 1

## Environment Variables

Add these to backend configuration for the first implementation:

```env
LLM_PROVIDER=ollama
OLLAMA_BASE_URL=http://host.docker.internal:11434
OLLAMA_MODEL=llama3.2:latest
AI_FEATURE_ENABLED=true
AI_ALLOWED_ROLES=platform_admin
```

If backend runs directly on host instead of Docker:

```env
OLLAMA_BASE_URL=http://localhost:11434
```

## Local Verification Commands

Confirm Ollama is installed:

```powershell
ollama list
```

Confirm Ollama API responds:

```powershell
Invoke-RestMethod -Uri "http://localhost:11434/api/tags"
```

Run the model manually:

```powershell
ollama run llama3.2
```

## Implementation Phases

## Phase 1: Foundation

Goal:
Set up local AI configuration and provider abstraction.

Tasks:

1. Add backend config for Ollama
2. Add provider interface
3. Add Ollama provider implementation
4. Add LLM factory
5. Add basic connectivity check/logging

Deliverable:

1. Backend can call local Ollama through a provider abstraction

## Phase 2: RBAC and AI Endpoint

Goal:
Expose a safe backend endpoint for enrichment.

Tasks:

1. Restrict AI route to `platform_admin`
2. Add product enrichment request/response schemas
3. Add service layer for enrichment prompt construction
4. Add first synchronous API endpoint

Deliverable:

1. `platform_admin` can call a product enrichment endpoint locally

## Phase 3: LangGraph Workflow

Goal:
Replace ad hoc enrichment logic with a simple graph-based workflow.

Tasks:

1. Build minimal LangGraph flow
2. Add structured output normalization
3. Handle invalid or partial model output safely

Deliverable:

1. Product enrichment is orchestrated through LangGraph, not only direct LLM calls

## Phase 4: Frontend Integration

Goal:
Expose product enrichment in the existing product create modal.

Tasks:

1. Add `Generate with AI` button
2. Call backend enrichment endpoint
3. Show loading state and error state
4. Apply or preview suggestions in form fields

Deliverable:

1. End-to-end enrichment flow visible from the UI

## Phase 5: Run Tracking

Goal:
Persist useful audit and debugging information.

Suggested fields:

1. tenant_id
2. user_id
3. feature_name
4. provider
5. model_name
6. prompt_summary
7. response_status
8. latency_ms
9. created_at

Deliverable:

1. Basic observability for local AI usage

## Phase 6: Later Enhancements

Not part of first implementation:

1. OpenAI provider
2. Tenant admin access
3. Buyer/planner AI access
4. Web search tools
5. Supplier comparison workflow
6. Background enrichment jobs via Celery
7. Embeddings/vector search
8. Cost tracking
9. Production object storage integration

## File-Level Implementation Map

### Backend likely changes

1. `backend/app/core/config.py`
   add Ollama and AI settings
2. `backend/app/api/v1/routes/ai.py`
   restrict role and add product enrichment endpoint
3. `backend/app/schemas/ai.py`
   add enrichment request/response schemas
4. `backend/app/services/`
   add AI service/factory/workflow logic
5. `backend/app/providers/`
   add provider abstraction and Ollama provider
6. `backend/app/models/`
   add optional AI run tracking model later

### Frontend likely changes

1. `frontend/src/store/apiSlice.ts`
   add enrichment endpoint
2. `frontend/src/features/products/ProductsPage.tsx`
   add `Generate with AI` action in the product create modal
3. `frontend/src/types/index.ts`
   add enrichment request/response types
4. optional later:
   dedicated AI history or audit view

## Success Criteria For First Working Slice

The first AI slice is successful when all of the following are true:

1. Ollama is used locally through the backend
2. No OpenAI dependency is required
3. Only `platform_admin` can use the enrichment endpoint
4. Product enrichment works from the product modal
5. Returned output is structured and usable
6. The normal product save flow still works

## Current Tracker

1. Finalize local AI architecture - completed
2. Document env and dependencies - completed in this document
3. Add provider abstraction - pending
4. Restrict AI route by role - pending
5. Build enrichment workflow - pending
6. Add UI integration - pending
7. Track runs and results - pending
8. Update README status - pending

## Recommended Immediate Next Step

Start implementation with backend foundation in this order:

1. Add Ollama config to backend settings
2. Add provider abstraction and Ollama provider
3. Restrict AI route to `platform_admin`
4. Build product enrichment request/response flow
