export interface Team {
  id: string;
  name: string;
  description: string | null;
  createdAt: Date;
  memberCount?: number;
}

export interface TeamRepository {
  findById(id: string): Promise<Team | null>;
  findAll(opts: { cursor?: string; limit: number }): Promise<{ items: Team[]; nextCursor: string | null }>;
  create(data: { name: string; description?: string }): Promise<Team>;
}

export interface TeamMemberRepository {
  getTeamIdsForUser(userId: string): Promise<string[]>;
  addMember(teamId: string, userId: string): Promise<void>;
  removeMember(teamId: string, userId: string): Promise<void>;
  findByTeam(teamId: string): Promise<Array<{ userId: string; teamId: string; joinedAt: Date }>>;
}
