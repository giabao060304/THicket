export interface AccessTokenPrincipal {
  userId: string;
  sessionId: string;
}

export interface AuthenticatedRequest {
  headers: { authorization?: string };
  actorId: string;
  user: AccessTokenPrincipal;
}
