import type { PrismaClient } from '@ai-content/db';
import { NodeCryptoService } from './crypto/node-crypto.service.js';
import { PrismaUserAdminRepository } from './repositories/prisma-user.repository.js';
import { PrismaTeamRepository, PrismaTeamMemberRepository } from './repositories/prisma-team.repository.js';
import { PrismaContentGrantRepository } from './repositories/prisma-grant.repository.js';
import { PrismaShareableLinkRepository } from './repositories/prisma-link.repository.js';
import { UserAdminService } from '../../domain/access/services/user-admin.service.js';
import { ShareableLinkService } from '../../domain/access/services/shareable-link.service.js';
import { AccessChecker, type IAccessChecker } from '../../domain/access/services/access-checker.js';
import { CreateUserUseCase } from '../../application/access/create-user.use-case.js';
import { DeactivateUserUseCase } from '../../application/access/deactivate-user.use-case.js';
import { CreateTeamUseCase } from '../../application/access/create-team.use-case.js';
import { ManageMembersUseCase } from '../../application/access/manage-members.use-case.js';
import { GrantAccessUseCase } from '../../application/access/grant-access.use-case.js';
import { RevokeAccessUseCase } from '../../application/access/revoke-access.use-case.js';
import { GenerateLinkUseCase } from '../../application/access/generate-link.use-case.js';
import { RevokeLinkUseCase } from '../../application/access/revoke-link.use-case.js';
import { BcryptPasswordHasher } from '../auth/bcrypt-password-hasher.js';
import { systemClock } from '../auth/system-clock.js';
import type { AdminRoutesDeps } from '../../api/access/admin.routes.js';
import type { GrantRoutesDeps } from '../../api/access/grant.routes.js';
import type { LinkRoutesDeps } from '../../api/access/link.routes.js';
import type { TeamMemberRepository } from '../../domain/access/ports/team.repository.js';

export interface AccessDeps {
  admin: AdminRoutesDeps;
  grants: GrantRoutesDeps;
  links: LinkRoutesDeps;
  checker: IAccessChecker;
  members: TeamMemberRepository;
}

export function composeAccess(prisma: PrismaClient, _baseUrl: string, frontendBase: string): AccessDeps {
  const crypto = new NodeCryptoService();
  const hasher = new BcryptPasswordHasher();

  const users = new PrismaUserAdminRepository(prisma);
  const teams = new PrismaTeamRepository(prisma);
  const members = new PrismaTeamMemberRepository(prisma);
  const grantsRepo = new PrismaContentGrantRepository(prisma);
  const linksRepo = new PrismaShareableLinkRepository(prisma);

  const userAdminSvc = new UserAdminService(users, hasher);
  const linkSvc = new ShareableLinkService(linksRepo, crypto, systemClock);
  const checker = new AccessChecker(prisma, crypto);

  const createUser = new CreateUserUseCase(userAdminSvc);
  const deactivateUser = new DeactivateUserUseCase(userAdminSvc);
  const createTeam = new CreateTeamUseCase(teams);
  const manageMembers = new ManageMembersUseCase(members);
  const grantAccess = new GrantAccessUseCase(grantsRepo, systemClock);
  const revokeAccess = new RevokeAccessUseCase(grantsRepo);
  const generateLink = new GenerateLinkUseCase(linkSvc);
  const revokeLink = new RevokeLinkUseCase(linksRepo);

  return {
    checker,
    members,
    admin: { createUser, deactivateUser, createTeam, manageMembers, users, teams, members },
    grants: { grantAccess, revokeAccess, generateLink, revokeLink, grants: grantsRepo, links: linksRepo, users, teams, baseUrl: frontendBase },
    links: { links: linksRepo, crypto, frontendBase },
  };
}
