/**
 * Shaped API configuration constants
 */

// Model name used in all Shaped API calls
export const SHAPED_MODEL_NAME = 'movielens_demo_v2';

export const SHAPED_EVENTS_DATASET_NAME = 'ratings_2018';

// Base URL for Shaped API
export const SHAPED_API_BASE_URL = 'https://api.shaped.ai';

// API endpoints
export const SHAPED_API_ENDPOINTS = {
  QUERY_V2: `${SHAPED_API_BASE_URL}/v2/engines/${SHAPED_MODEL_NAME}/query`,
  EVENTS: `${SHAPED_API_BASE_URL}/v1/datasets/${SHAPED_EVENTS_DATASET_NAME}/events/track`,
} as const;