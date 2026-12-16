// backend/services/firebaseAdmin.js
// Centralized Firebase Admin SDK Initialization for Privileged Backend Operations

import { initializeApp, getApps, getApp, cert, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const projectId = process.env.FIREBASE_PROJECT_ID || 'socio3-3c5a3';

let app;

try {
  const existingApps = getApps();
  if (existingApps.length === 0) {
    let credential = null;

    if (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64) {
      const decoded = Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64, 'base64').toString('utf8');
      const serviceAccount = JSON.parse(decoded);
      credential = cert(serviceAccount);
    } else if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
      const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
      credential = cert(serviceAccount);
    } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      credential = applicationDefault();
    }

    if (credential) {
      app = initializeApp({
        credential,
        projectId
      });
      console.log(`[FirebaseAdmin] Initialized Firebase Admin for project: ${projectId}`);
    } else {
      // In local testing or emulator mode, initialize with project ID
      app = initializeApp({
        projectId
      });
      console.warn(`[FirebaseAdmin] Initialized Firebase Admin without explicit service account key (project: ${projectId})`);
    }
  } else {
    app = getApp();
  }
} catch (error) {
  console.error('[FirebaseAdmin] Failed to initialize Firebase Admin SDK:', error.message);
  throw error;
}

export const db = getFirestore(app);
export { FieldValue, app };
