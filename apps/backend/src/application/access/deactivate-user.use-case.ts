import type { UserAdminService } from '../../domain/access/services/user-admin.service.js';

export class DeactivateUserUseCase {
  constructor(private readonly service: UserAdminService) {}
  execute(targetId: string, requesterId: string): Promise<void> {
    return this.service.deactivateUser(targetId, requesterId);
  }
}
