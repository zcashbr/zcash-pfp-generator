# Development Lessons Learned

## Session: Model Comparison & Background System Implementation
Date: February 21-22, 2026

### 1. AI Model Selection for Image Generation

**Context:** Tested 4 alternative AI models (Grok Standard, Grok Pro, Imagen 4.0 Fast, Gemini 3 Pro Image Preview) to potentially replace Gemini 2.5 Flash via Manus API.

**Findings:**
- **Grok Standard**: 3.45s generation, $0.02/image, 70% faster than Gemini, but NO image-to-image editing support
- **Grok Pro**: 12.7s generation, unknown cost, slower than Gemini
- **Imagen 4.0 Fast**: 2.37s generation, $0.02/image, 76% faster, but requires OAuth2 Service Account (complex setup) and NO editing support
- **Gemini 3 Pro Image Preview**: NOT available in any tested region (us-central1, us-east4, us-west1, europe-west1) despite appearing in model list

**Decision:** Kept Gemini 2.5 Flash via Manus API because:
1. Only model that supports both generation AND image-to-image editing
2. Image editing is CRITICAL for the UNDO feature (saves 100% of edit costs)
3. Proven reliability with 1,650+ successful generations
4. Simple API integration (no OAuth2 complexity)
5. Cost transparency ($0.04/generation is acceptable for the features provided)

**Lesson:** Speed and cost are important, but **feature completeness** (especially editing) is more valuable than raw performance metrics. Don't migrate unless the new solution supports ALL existing functionality.

---

### 2. Background System Design Evolution

**Context:** Implemented archetype-specific backgrounds to replace fixed yellow circle background.

**Iteration 1: Background Selector in Edit Mode**
- Added UI selector with 5 background archetype options
- Backend parameter `backgroundArchetype` to change backgrounds during edit
- **Problem:** Overcomplicated the UX, users had to click buttons instead of just describing what they want

**Iteration 2: Simplified Horizontal Layout**
- Removed large bordered container
- Made simple pill buttons side-by-side
- **Problem:** Still added UI clutter for something users can describe naturally in text

**Final Solution: Remove Selector Completely**
- Users describe background changes in the edit text field (e.g., "change background to cyberpunk neon style")
- AI understands natural language requests perfectly
- Cleaner UI, fewer clicks, more intuitive

**Lesson:** **Don't add UI controls for things users can express naturally in text.** The edit text field already handles background changes perfectly. Less UI = better UX when AI can understand natural language.

---

### 3. Logo Position Guide Lines

**Context:** Users needed visual reference for centering logos on avatars.

**Solution:** Added subtle yellow vertical lines at 50% position on both X and Y sliders.

**Implementation Details:**
- Semi-transparent (30% opacity) yellow lines
- Positioned with `absolute` + `pointer-events-none` to avoid interfering with slider
- Minimal code, maximum UX improvement

**Lesson:** Small visual aids (guide lines, markers) dramatically improve user experience for precision tasks. Always add visual feedback for alignment/positioning controls.

---

### 4. OAuth2 vs API Key Authentication

**Context:** Attempted to use Google Cloud Service Account for Imagen 4.0 Fast and Gemini 3 Pro.

**Findings:**
- OAuth2 Service Account requires complex setup (JSON credentials, project configuration, IAM permissions)
- Not all models are available in all regions even with proper auth
- "Preview" models may require special access or allowlisting
- Simple API keys are MUCH easier to integrate and maintain

**Lesson:** For production services, **prefer simple API key authentication** over OAuth2 unless absolutely necessary. OAuth2 adds significant complexity and deployment challenges (environment variables, credential management, regional availability).

---

### 5. Rollback and Version Control

**Context:** After failed migration attempts, needed to restore stable version.

**What Worked:**
- `webdev_rollback_checkpoint` successfully restored project to last stable state
- Git history preserved all checkpoints for easy recovery

**What Didn't Work:**
- Rollback didn't fully revert code changes in `routers.ts` (imports remained)
- Had to manually remove migration code after rollback

**Lesson:** Always verify rollback completeness by checking key files. Don't assume `rollback` is perfect - manually inspect critical files (routers, schemas, configs) to ensure clean state.

---

### 6. Model Testing Methodology

**Best Practice Established:**
1. Create isolated test scripts in `/home/ubuntu/test-{model}.py`
2. Test with SAME prompt across all models for fair comparison
3. Measure: speed, cost, quality, and **feature support** (editing, reference images, etc.)
4. Document findings in markdown report before making decisions
5. Clean up test files after decision is made

**Lesson:** Systematic testing with consistent prompts and metrics is essential for informed decisions. Don't rely on marketing claims - test everything yourself.

---

### 7. User Feedback Integration

**Pattern Observed:** User provided direct feedback on UI ("ficou feio") which led to immediate iteration.

**Response:** Quickly redesigned and simplified based on feedback, multiple iterations until user was satisfied.

**Lesson:** Be responsive to subjective UX feedback. "It looks bad" is valid feedback even if code works correctly. Iterate quickly on design until user approves.

---

## Action Items for Future Development

1. **Monitor Gemini API costs** - Track actual usage and costs monthly to identify optimization opportunities
2. **Re-evaluate models quarterly** - Check if Grok/Imagen add editing support or if new models emerge
3. **Document all API integrations** - Keep clear records of why each service was chosen and what alternatives were tested
4. **Maintain test scripts** - Keep model comparison scripts updated for future evaluations
5. **Simplify before adding** - Always ask "can users do this with existing features?" before adding new UI controls

---

## Technical Debt

None identified. Project is clean and well-structured after rollback to stable state.

---

## Credits Optimization Opportunities

1. **Implement retry with backoff** for 503 SERVICE_UNAVAILABLE errors (prevents wasted generations)
2. **Add generation preview** before committing (let users cancel if they don't like the preview)
3. **Batch operations** for multi-select delete (already implemented)
4. **Cache static assets** (logos, brandmarks) - already implemented with infinite staleTime

---

## Conclusion

This session demonstrated the importance of **thorough evaluation before migration**. While alternative models showed impressive speed and cost improvements, the lack of image editing support was a dealbreaker. The UNDO feature (which relies on image-to-image editing) saves users 100% of edit costs, making it far more valuable than 50% savings on generation costs.

**Key Takeaway:** Don't optimize for speed/cost at the expense of critical features. User experience and feature completeness trump raw performance metrics.
