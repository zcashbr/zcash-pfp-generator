import { describe, it, expect } from 'vitest';
import { GoogleGenerativeAI } from "@google/generative-ai";

describe('Gemini API Key Validation', () => {
  it('should have GEMINI_API_KEY environment variable set', () => {
    expect(process.env.GEMINI_API_KEY).toBeDefined();
    expect(process.env.GEMINI_API_KEY).not.toBe('');
  });

  it('should successfully initialize GoogleGenerativeAI client', () => {
    expect(() => {
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
      expect(genAI).toBeDefined();
    }).not.toThrow();
  });

  it('should be able to get the gemini-3-pro-image-preview model', () => {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
    
    expect(() => {
      const model = genAI.getGenerativeModel({ 
        model: "gemini-3-pro-image-preview" 
      });
      expect(model).toBeDefined();
    }).not.toThrow();
  });
});
