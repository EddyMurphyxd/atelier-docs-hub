import type { IAccessServiceClient } from '../../../domain/content/ports/access-service.client.js';
import type { GrantAccessUseCase } from '../../../application/access/grant-access.use-case.js';
import type { TeamMemberRepository } from '../../../domain/access/ports/team.repository.js';

export class InternalAccessServiceClient implements IAccessServiceClient {
  constructor(
    private readonly grantAccess: GrantAccessUseCase,
    private readonly members: TeamMemberRepository,
  ) {}

  async grantDefaultTeamAccess(contentId: string, creatorId: string): Promise<void> {
    const teamIds = await this.members.getTeamIdsForUser(creatorId);
    await Promise.all(
      teamIds.map((teamId) =>
        this.grantAccess.execute({
          contentId,
          granteeType: 'TEAM',
          granteeId: teamId,
          grantedBy: creatorId,
          expiresAt: null,
        }),
      ),
    );
  }
}
