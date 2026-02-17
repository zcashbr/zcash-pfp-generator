import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// Mock the image generation module
vi.mock("./_core/imageGeneration", () => ({
  generateImage: vi.fn().mockResolvedValue({
    url: "https://storage.example.com/generated/test-avatar.png",
  }),
}));

// Mock the db module
vi.mock("./db", () => {
  let avatarStore: any[] = [];
  let idCounter = 0;

  return {
    saveAvatar: vi.fn().mockImplementation(async (avatar: any) => {
      idCounter++;
      const saved = {
        id: idCounter,
        ...avatar,
        createdAt: new Date(),
      };
      avatarStore.push(saved);
      return saved;
    }),
    getSessionGenerationCount: vi.fn().mockImplementation(async (sessionId: string) => {
      return avatarStore.filter((a: any) => a.sessionId === sessionId).length;
    }),
    avatarHashExists: vi.fn().mockResolvedValue(false),
    getGalleryAvatars: vi.fn().mockImplementation(async (limit: number, offset: number) => {
      return avatarStore.slice(offset, offset + limit);
    }),
    getSessionAvatars: vi.fn().mockImplementation(async (sessionId: string) => {
      return avatarStore.filter((a: any) => a.sessionId === sessionId);
    }),
    getTotalAvatarCount: vi.fn().mockImplementation(async () => {
      return avatarStore.length;
    }),
    upsertUser: vi.fn(),
    getUserByOpenId: vi.fn(),
    getDb: vi.fn(),
    // Reset function for tests
    _reset: () => {
      avatarStore = [];
      idCounter = 0;
    },
    _getStore: () => avatarStore,
  };
});

function createPublicContext(): TrpcContext {
  return {
    user: null,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

describe("avatar.generate", () => {
  beforeEach(async () => {
    const db = await import("./db");
    (db as any)._reset();
  });

  it("generates an avatar with valid filters and returns the result", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.avatar.generate({
      sessionId: "test-session-1",
      username: "testuser",
      gender: "male",
      style: "cyberpunk",
      hair: "short",
      beard: "none",
      skinTone: "medium",
      glasses: false,
      logo: "Core",
    });

    expect(result).toBeDefined();
    expect(result.avatar).toBeDefined();
    expect(result.avatar.imageUrl).toBe(
      "https://storage.example.com/generated/test-avatar.png"
    );
    expect(result.avatar.sessionId).toBe("test-session-1");
    expect(result.avatar.username).toBe("testuser");
    expect(result.avatar.style).toBe("cyberpunk");
    expect(result.avatar.hair).toBe("short");
    expect(result.avatar.beard).toBe("none");
    expect(result.avatar.skinTone).toBe("medium");
    expect(result.avatar.glasses).toBe(0);
    expect(result.avatar.logo).toBe("Core");
    expect(result.avatar.avatarHash).toBeTruthy();
    expect(result.generationCount).toBe(1);
    expect(result.canUseCustomPrompt).toBe(true);
  });

  it("tracks generation count per session and unlocks edit after first avatar", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    // Generate first avatar - should unlock edit mode immediately
    const result1 = await caller.avatar.generate({
      sessionId: "test-session-count",
      style: "cyberpunk",
      hair: "short",
      beard: "none",
      skinTone: "medium",
      glasses: false,
      logo: "Core",
    });
    expect(result1.generationCount).toBe(1);
    expect(result1.canUseCustomPrompt).toBe(true);

    const result2 = await caller.avatar.generate({
      sessionId: "test-session-count",
      style: "dev",
      hair: "long",
      beard: "stubble",
      skinTone: "dark",
      glasses: true,
      logo: "Foundation",
    });
    expect(result2.generationCount).toBe(2);
    expect(result2.canUseCustomPrompt).toBe(true);

    const result3 = await caller.avatar.generate({
      sessionId: "test-session-count",
      style: "activist",
      hair: "mohawk",
      beard: "beard",
      skinTone: "light",
      glasses: false,
      logo: "ZecHub",
    });
    expect(result3.generationCount).toBe(3);
    expect(result3.canUseCustomPrompt).toBe(true);
  });

  it("generates unique hashes for each avatar", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result1 = await caller.avatar.generate({
      sessionId: "test-session-hash",
      style: "cyberpunk",
      hair: "short",
      beard: "none",
      skinTone: "medium",
      glasses: false,
      logo: "Core",
    });

    const result2 = await caller.avatar.generate({
      sessionId: "test-session-hash",
      style: "cyberpunk",
      hair: "short",
      beard: "none",
      skinTone: "medium",
      glasses: false,
      logo: "Core",
    });

    // Even with identical filters, hashes should be different (due to timestamp + random)
    expect(result1.avatar.avatarHash).not.toBe(result2.avatar.avatarHash);
  });

  it("accepts custom prompt after first generation (edit unlocked at 1)", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    // Generate 1 avatar first - edit should be unlocked
    await caller.avatar.generate({
      sessionId: "test-session-custom",
      style: "cyberpunk",
      hair: "short",
      beard: "none",
      skinTone: "medium",
      glasses: false,
      logo: "Core",
    });

    // 2nd generation with custom prompt - should work immediately
    const result = await caller.avatar.generate({
      sessionId: "test-session-custom",
      style: "cyberpunk",
      hair: "short",
      beard: "none",
      skinTone: "medium",
      glasses: false,
      logo: "Core",
      customPrompt: "add a cybernetic eye implant",
    });

    expect(result.avatar.customPrompt).toBe("add a cybernetic eye implant");
    expect(result.canUseCustomPrompt).toBe(true);
  });

  it("validates input - rejects invalid style", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.avatar.generate({
        sessionId: "test-session",
        style: "invalid" as any,
        hair: "short",
        beard: "none",
        skinTone: "medium",
        glasses: false,
        logo: "Core",
      })
    ).rejects.toThrow();
  });

  it("validates input - rejects empty sessionId", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.avatar.generate({
        sessionId: "",
        style: "cyberpunk",
        hair: "short",
        beard: "none",
        skinTone: "medium",
        glasses: false,
        logo: "Core",
      })
    ).rejects.toThrow();
  });

  it("accepts gender field for male and female avatars", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const maleResult = await caller.avatar.generate({
      sessionId: "test-gender",
      gender: "male",
      style: "cyberpunk",
      hair: "short",
      beard: "stubble",
      skinTone: "medium",
      glasses: false,
      logo: "Core",
    });
    expect(maleResult.avatar).toBeDefined();
    expect(maleResult.avatar.imageUrl).toBeTruthy();

    const femaleResult = await caller.avatar.generate({
      sessionId: "test-gender",
      gender: "female",
      style: "activist",
      hair: "bob",
      beard: "none",
      skinTone: "dark",
      glasses: true,
      logo: "Foundation",
    });
    expect(femaleResult.avatar).toBeDefined();
    expect(femaleResult.avatar.imageUrl).toBeTruthy();
    expect(femaleResult.generationCount).toBe(2);
  });

  it("accepts female-specific filters: makeup and accessory", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.avatar.generate({
      sessionId: "test-female-filters",
      gender: "female",
      style: "cyberpunk",
      hair: "braids",
      beard: "none",
      skinTone: "dark",
      glasses: false,
      logo: "Core",
      makeup: "bold",
      accessory: "earrings",
    });
    expect(result.avatar).toBeDefined();
    expect(result.avatar.imageUrl).toBeTruthy();
    expect(result.generationCount).toBe(1);
  });

  it("accepts female-specific hair styles", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.avatar.generate({
      sessionId: "test-female-hair",
      gender: "female",
      style: "dev",
      hair: "pixie",
      beard: "none",
      skinTone: "light",
      glasses: true,
      logo: "Core",
      makeup: "cyber",
      accessory: "choker",
    });
    expect(result.avatar).toBeDefined();
    expect(result.avatar.imageUrl).toBeTruthy();
  });
});

describe("avatar.getSessionInfo", () => {
  beforeEach(async () => {
    const db = await import("./db");
    (db as any)._reset();
  });

  it("returns zero count for new session", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.avatar.getSessionInfo({
      sessionId: "new-session",
    });

    expect(result.generationCount).toBe(0);
    expect(result.canUseCustomPrompt).toBe(false);
    expect(result.avatars).toEqual([]);
  });

  it("returns correct count after generations", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    // Generate 2 avatars
    await caller.avatar.generate({
      sessionId: "info-session",
      style: "cyberpunk",
      hair: "short",
      beard: "none",
      skinTone: "medium",
      glasses: false,
      logo: "Core",
    });
    await caller.avatar.generate({
      sessionId: "info-session",
      style: "dev",
      hair: "long",
      beard: "beard",
      skinTone: "dark",
      glasses: true,
      logo: "Foundation",
    });

    const result = await caller.avatar.getSessionInfo({
      sessionId: "info-session",
    });

    expect(result.generationCount).toBe(2);
    expect(result.canUseCustomPrompt).toBe(true);
    expect(result.avatars).toHaveLength(2);
  });
});

describe("avatar.edit", () => {
  beforeEach(async () => {
    const db = await import("./db");
    (db as any)._reset();
  });

  it("edits an existing avatar using it as reference image", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    // First generate an avatar
    const generated = await caller.avatar.generate({
      sessionId: "edit-session",
      username: "edituser",
      style: "cyberpunk",
      hair: "short",
      beard: "none",
      skinTone: "medium",
      glasses: false,
      logo: "Core",
    });

    // Now edit it
    const edited = await caller.avatar.edit({
      sessionId: "edit-session",
      sourceAvatarUrl: generated.avatar.imageUrl,
      editDescription: "add earrings",
      username: "edituser",
      style: "cyberpunk",
      logo: "Core",
    });

    expect(edited).toBeDefined();
    expect(edited.avatar).toBeDefined();
    expect(edited.avatar.imageUrl).toBe(
      "https://storage.example.com/generated/test-avatar.png"
    );
    expect(edited.avatar.sessionId).toBe("edit-session");
    expect(edited.avatar.customPrompt).toBe("[EDIT] add earrings");
    expect(edited.avatar.referenceUrl).toBe(generated.avatar.imageUrl);
    // Generation count should increase (edit counts as a generation)
    expect(edited.generationCount).toBe(2);
  });

  it("rejects edit with empty description", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.avatar.edit({
        sessionId: "edit-session",
        sourceAvatarUrl: "https://example.com/avatar.png",
        editDescription: "",
        username: "edituser",
      })
    ).rejects.toThrow();
  });

  it("rejects edit with invalid source URL", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.avatar.edit({
        sessionId: "edit-session",
        sourceAvatarUrl: "not-a-url",
        editDescription: "add earrings",
        username: "edituser",
      })
    ).rejects.toThrow();
  });
});

describe("avatar.gallery", () => {
  beforeEach(async () => {
    const db = await import("./db");
    (db as any)._reset();
  });

  it("returns empty gallery initially", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.avatar.gallery({ limit: 50, offset: 0 });

    expect(result.avatars).toEqual([]);
    expect(result.total).toBe(0);
    expect(result.hasMore).toBe(false);
  });

  it("returns generated avatars in gallery", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    // Generate an avatar
    await caller.avatar.generate({
      sessionId: "gallery-session",
      username: "galleryuser",
      style: "maxi",
      hair: "bob",
      beard: "mustache",
      skinTone: "pale",
      glasses: true,
      logo: "Zashi",
    });

    const result = await caller.avatar.gallery({ limit: 50, offset: 0 });

    expect(result.avatars).toHaveLength(1);
    expect(result.total).toBe(1);
    expect(result.hasMore).toBe(false);
  });
});

  it("generates a zebra archetype avatar", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.avatar.generate({
      sessionId: "test-session-zebra",
      username: "zebra_user",
      gender: "male",
      style: "zebra",
      hair: "short",
      beard: "none",
      skinTone: "medium",
      glasses: false,
      logo: "Core",
    });

    expect(result).toBeDefined();
    expect(result.avatar).toBeDefined();
    expect(result.avatar.style).toBe("zebra");
    expect(result.avatar.imageUrl).toBe(
      "https://storage.example.com/generated/test-avatar.png"
    );
    expect(result.generationCount).toBe(1);
  });

  it("generates a ZEPE archetype avatar with reference image", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.avatar.generate({
      sessionId: "test-session-zepe",
      username: "zepe_fan",
      gender: "male",
      style: "zepe",
      hair: "short",
      beard: "none",
      skinTone: "medium",
      glasses: false,
      logo: "Core",
    });

    expect(result).toBeDefined();
    expect(result.avatar).toBeDefined();
    expect(result.avatar.style).toBe("zepe");
    expect(result.avatar.imageUrl).toBe(
      "https://storage.example.com/generated/test-avatar.png"
    );
    // ZEPE should use the specific reference image
    expect(result.avatar.referenceUrl).toContain("QVCAIQaXNbzTbtLp.jpg");
    expect(result.generationCount).toBe(1);
  });
