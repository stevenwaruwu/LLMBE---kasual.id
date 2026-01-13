interface UserSession {
  lastMaterial?: string;
  lastQuantity?: number;
  lastUnit?: string;
}

const sessions: Record<string, UserSession> = {};

/**
 * Ambil session user
 */
export function getSession(sessionId: string): UserSession {
  if (!sessions[sessionId]) sessions[sessionId] = {};
  return sessions[sessionId];
}

/**
 * Update session user
 */
export function updateSession(sessionId: string, data: Partial<UserSession>) {
  if (!sessions[sessionId]) sessions[sessionId] = {};
  Object.assign(sessions[sessionId], data);
}
