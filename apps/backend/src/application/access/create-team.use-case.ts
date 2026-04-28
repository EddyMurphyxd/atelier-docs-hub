import type { TeamRepository, Team } from '../../domain/access/ports/team.repository.js';

export class CreateTeamUseCase {
  constructor(private readonly teams: TeamRepository) {}
  execute(name: string, description?: string): Promise<Team> {
    return this.teams.create({ name, description });
  }
}
