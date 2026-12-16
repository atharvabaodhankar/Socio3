/**
 * The Graph Subgraph Client Helper
 */

import { ENV } from '@/constants/env';

export async function querySubgraph<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const response = await fetch(ENV.GRAPH_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query, variables }),
  });

  const json = await response.json();
  if (json.errors && json.errors.length > 0) {
    throw new Error(`The Graph query error: ${json.errors[0].message}`);
  }

  return json.data as T;
}

