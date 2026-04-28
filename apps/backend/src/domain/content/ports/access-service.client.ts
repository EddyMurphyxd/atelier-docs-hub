export interface IAccessServiceClient {
  grantDefaultTeamAccess(contentId: string, creatorId: string): Promise<void>;
}
