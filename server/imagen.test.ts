import { describe, it, expect } from 'vitest';
import { VertexAI } from "@google-cloud/vertexai";

describe('Vertex AI Imagen 3 Credentials Validation', () => {
  it('should have GOOGLE_CLOUD_PROJECT_ID environment variable set', () => {
    expect(process.env.GOOGLE_CLOUD_PROJECT_ID).toBeDefined();
    expect(process.env.GOOGLE_CLOUD_PROJECT_ID).not.toBe('');
    expect(process.env.GOOGLE_CLOUD_PROJECT_ID).toBe('gen-lang-client-0067032703');
  });

  it('should have GOOGLE_SERVICE_ACCOUNT_JSON environment variable set', () => {
    expect(process.env.GOOGLE_SERVICE_ACCOUNT_JSON).toBeDefined();
    expect(process.env.GOOGLE_SERVICE_ACCOUNT_JSON).not.toBe('');
  });

  it('should successfully parse service account JSON', () => {
    expect(() => {
      const serviceAccountJson = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON!);
      expect(serviceAccountJson).toBeDefined();
      expect(serviceAccountJson.type).toBe('service_account');
      expect(serviceAccountJson.project_id).toBe('gen-lang-client-0067032703');
      expect(serviceAccountJson.client_email).toContain('@gen-lang-client-0067032703.iam.gserviceaccount.com');
    }).not.toThrow();
  });

  it('should successfully initialize Vertex AI client', () => {
    const projectId = process.env.GOOGLE_CLOUD_PROJECT_ID!;
    const serviceAccountJson = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON!);
    
    expect(() => {
      const vertexAI = new VertexAI({
        project: projectId,
        location: "us-central1",
        googleAuthOptions: {
          credentials: serviceAccountJson,
        },
      });
      expect(vertexAI).toBeDefined();
    }).not.toThrow();
  });

  it('should be able to get the Imagen 3 model', () => {
    const projectId = process.env.GOOGLE_CLOUD_PROJECT_ID!;
    const serviceAccountJson = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON!);
    
    const vertexAI = new VertexAI({
      project: projectId,
      location: "us-central1",
      googleAuthOptions: {
        credentials: serviceAccountJson,
      },
    });
    
    expect(() => {
      const model = vertexAI.preview.getGenerativeModel({
        model: "imagen-3.0-generate-001",
      });
      expect(model).toBeDefined();
    }).not.toThrow();
  });
});
