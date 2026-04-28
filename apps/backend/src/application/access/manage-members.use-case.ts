import type { TeamMemberRepository } from '../../domain/access/ports/team.repository.js';

export class ManageMembersUseCase {
  constructor(private readonly members: TeamMemberRepository) {}
  addMember(teamId: string, userId: string): Promise<void> {
    return this.members.addMember(teamId, userId);
  }
  removeMember(teamId: string, userId: string): Promise<void> {
    return this.members.removeMember(teamId, userId);
  }
}
