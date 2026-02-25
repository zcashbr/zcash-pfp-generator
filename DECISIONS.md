# Architectural Decision Records (ADR)

## ADR-001: Image Generation Model Selection

**Date:** February 22, 2026  
**Status:** Accepted  
**Decision Makers:** Development Team

### Context

The Zcash PFP Generator requires an AI image generation service for creating and editing avatar images. We evaluated multiple options:

1. **Gemini 2.5 Flash via Manus API** (current)
2. **Grok Standard** (xAI)
3. **Grok Pro** (xAI)
4. **Imagen 4.0 Fast** (Google Cloud)
5. **Gemini 3 Pro Image Preview** (Google Cloud)

### Decision

**We will continue using Gemini 2.5 Flash via Manus API.**

### Rationale

**Performance Comparison:**
| Model | Speed | Cost | Editing Support | Setup Complexity |
|-------|-------|------|----------------|------------------|
| Gemini 2.5 Flash | 8-10s | $0.04 | ✅ Yes | ✅ Simple |
| Grok Standard | 3.45s | $0.02 | ❌ No | ✅ Simple |
| Grok Pro | 12.7s | Unknown | ❌ No | ✅ Simple |
| Imagen 4.0 Fast | 2.37s | $0.02 | ❌ No | ❌ Complex (OAuth2) |
| Gemini 3 Pro | N/A | N/A | ❌ Unavailable | ❌ Complex (OAuth2) |

**Key Factors:**

1. **Image-to-Image Editing is Critical**
   - The UNDO feature relies on image editing to restore previous versions
   - Editing saves 100% of generation costs (no new generation needed)
   - Alternative models don't support editing, breaking this essential feature

2. **Proven Reliability**
   - 1,650+ successful generations in production
   - Consistent quality and behavior
   - No regional availability issues

3. **Simple Integration**
   - API key authentication (no OAuth2 complexity)
   - No deployment complications
   - Easy to maintain and debug

4. **Cost-Benefit Analysis**
   - While Grok/Imagen are 50% cheaper per generation ($0.02 vs $0.04)
   - UNDO feature saves users from regenerating edited avatars (100% savings)
   - Net benefit: keeping editing support is more valuable than 50% generation cost reduction

### Consequences

**Positive:**
- Maintains all existing functionality (generation + editing + UNDO)
- No migration risk or deployment complexity
- Proven stability and reliability
- Simple API integration

**Negative:**
- Slightly slower than Grok Standard (8-10s vs 3.45s)
- Higher per-generation cost ($0.04 vs $0.02)

**Mitigation:**
- Monitor for new models that support both generation AND editing
- Re-evaluate quarterly as AI landscape evolves
- Optimize prompt engineering to reduce generation time

### Alternatives Considered

**Option A: Hybrid Approach (Grok for generation, Gemini for editing)**
- Rejected: Adds complexity, dual API management, inconsistent quality between services

**Option B: Remove UNDO feature to use cheaper models**
- Rejected: UNDO is a core UX feature that saves users significant credits

**Option C: Implement custom editing via image manipulation**
- Rejected: Would require complex computer vision, unreliable results

---

## ADR-002: Background System Design

**Date:** February 22, 2026  
**Status:** Accepted  
**Decision Makers:** Development Team

### Context

Users wanted the ability to change avatar backgrounds from the fixed yellow circle to archetype-specific themes (cyberpunk neon, street art, etc.).

### Decision

**Archetype-specific backgrounds are generated automatically based on selected archetype. Users can request background changes via natural language in the edit text field.**

### Rationale

**Evolution:**

1. **Initial Approach:** Added UI selector with 5 background buttons in edit mode
   - Problem: Extra clicks, UI clutter, redundant with text input

2. **Simplified Approach:** Made buttons horizontal and minimal
   - Problem: Still added unnecessary UI for something AI understands naturally

3. **Final Approach:** Removed selector entirely
   - Users describe background changes in edit text (e.g., "change to cyberpunk style")
   - AI understands natural language perfectly
   - Cleaner UI, fewer clicks, more intuitive

**Key Insight:** Don't add UI controls for things users can express naturally in text when using AI.

### Consequences

**Positive:**
- Cleaner, simpler UI
- More flexible (users can describe any background, not limited to presets)
- Reduces code complexity
- Better UX (fewer clicks)

**Negative:**
- Users must know they can request background changes via text
- No visual preview of background options

**Mitigation:**
- Add placeholder text examples showing background change requests
- Document background options in help text

---

## ADR-003: Logo Position Controls

**Date:** February 22, 2026  
**Status:** Accepted  
**Decision Makers:** Development Team

### Context

Users needed precise control over logo positioning on avatars, with visual feedback for centering.

### Decision

**Add X/Y position sliders with center guide lines (50% markers) for visual alignment reference.**

### Rationale

**Design Principles:**
1. Visual feedback improves precision tasks
2. Guide lines help users align without trial-and-error
3. Minimal code, maximum UX improvement

**Implementation:**
- Semi-transparent yellow vertical lines at 50% position
- Non-interactive (pointer-events-none)
- Always visible as reference

### Consequences

**Positive:**
- Users can easily center logos visually
- Reduces trial-and-error positioning
- Professional, polished UX

**Negative:**
- None identified

---

## ADR-004: Authentication Strategy

**Date:** February 22, 2026  
**Status:** Accepted  
**Decision Makers:** Development Team

### Context

Evaluated OAuth2 Service Account vs simple API key authentication for Google Cloud services.

### Decision

**Prefer simple API key authentication for all external services unless OAuth2 is absolutely required.**

### Rationale

**OAuth2 Complexity:**
- Requires JSON credential files
- Environment variable management
- IAM permission configuration
- Regional availability issues
- Deployment complications

**API Key Simplicity:**
- Single environment variable
- Easy to rotate/update
- No regional restrictions
- Simpler debugging

**Trade-offs:**
- OAuth2 provides more granular permissions
- API keys are simpler but less secure for multi-user scenarios
- For single-project use cases, API keys are sufficient

### Consequences

**Positive:**
- Faster development and deployment
- Easier maintenance
- Fewer failure points

**Negative:**
- Less granular access control
- Must protect API keys carefully

**Mitigation:**
- Use environment variables (never commit keys)
- Rotate keys regularly
- Monitor usage for anomalies

---

## ADR-005: Task Management Workflow

**Date:** February 22, 2026  
**Status:** Accepted  
**Decision Makers:** Development Team

### Context

Following workflow-orchestration skill best practices for complex projects.

### Decision

**Maintain structured task management with:**
1. `todo.md` - All tasks with checkboxes, mark complete as you go
2. `lessons.md` - Capture learnings after corrections/iterations
3. `DECISIONS.md` - Document architectural decisions (this file)

### Rationale

**Benefits:**
- Clear progress tracking
- Knowledge preservation
- Decision rationale documented
- Easy onboarding for future developers

**Workflow:**
1. Plan tasks in todo.md before implementation
2. Mark items complete as you go
3. After corrections, update lessons.md
4. Document major decisions in DECISIONS.md

### Consequences

**Positive:**
- Organized development process
- Reduced repeated mistakes
- Clear project history

**Negative:**
- Requires discipline to maintain
- Extra documentation time

**Mitigation:**
- Make documentation part of checkpoint process
- Keep entries concise and actionable

---

## Next Review Date

**Quarterly Review:** May 22, 2026

**Review Checklist:**
- [ ] Re-evaluate AI model landscape (new models, pricing changes)
- [ ] Check if Grok/Imagen added editing support
- [ ] Review actual API costs vs projections
- [ ] Assess user feedback on background system
- [ ] Update decisions if context changes
