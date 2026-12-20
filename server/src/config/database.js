import mongoose from 'mongoose';
import { env, isTestEnv } from './environment.js';

mongoose.set('strictQuery', true);

let listenersAttached = false;

function attachConnectionListeners() {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('connected', () => {
    if (!isTestEnv) {
      console.log(`[database] Connected to MongoDB (${mongoose.connection.name})`);
    }
  });

  mongoose.connection.on('error', (error) => {
    console.error('[database] MongoDB connection error:', error.message);
  });

  mongoose.connection.on('disconnected', () => {
    if (!isTestEnv) {
      console.warn('[database] MongoDB disconnected');
    }
  });
}

export async function connectDatabase(uri = env.MONGODB_URI) {
  attachConnectionListeners();

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10_000,
    socketTimeoutMS: 45_000,
  });

  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
}

export function getDatabaseStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return states[mongoose.connection.readyState] || 'unknown';
}
