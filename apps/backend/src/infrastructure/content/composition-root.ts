import type { PrismaClient } from '@ai-content/db';
import { PrismaContentRepository } from './repositories/prisma-content.repository.js';
import { AwsS3Client } from './s3/aws-s3-client.js';
import { InternalAccessServiceClient } from './access/internal-access-service.client.js';
import { UploadContentUseCase } from '../../application/content/upload-content.use-case.js';
import { PublishContentUseCase } from '../../application/content/publish-content.use-case.js';
import { GetPreviewUrlUseCase } from '../../application/content/get-preview-url.use-case.js';
import { UpdateMetadataUseCase } from '../../application/content/update-metadata.use-case.js';
import { GetContentUseCase } from '../../application/content/get-content.use-case.js';
import { GetUploadUrlUseCase } from '../../application/content/get-upload-url.use-case.js';
import { RegisterUploadUseCase } from '../../application/content/register-upload.use-case.js';
import type { IAccessChecker } from '../../domain/access/services/access-checker.js';
import type { GrantAccessUseCase } from '../../application/access/grant-access.use-case.js';
import type { TeamMemberRepository } from '../../domain/access/ports/team.repository.js';
import type { ContentRoutesDeps } from '../../api/content/content.routes.js';
import type { EnqueueAnalysisUseCase } from '../../application/analysis/enqueue-analysis.use-case.js';

export interface ContentDeps {
  routes: ContentRoutesDeps;
}

export function buildS3Client(): AwsS3Client {
  const bucket = process.env.S3_BUCKET ?? process.env.AWS_S3_BUCKET ?? '';
  return new AwsS3Client(bucket);
}

export function composeContent(
  prisma: PrismaClient,
  checker: IAccessChecker,
  grantAccess: GrantAccessUseCase,
  members: TeamMemberRepository,
  enqueueAnalysis?: EnqueueAnalysisUseCase,
): ContentDeps {
  const bucket = process.env.S3_BUCKET ?? process.env.AWS_S3_BUCKET ?? '';
  const sseAlgorithm = process.env.S3_SSE_ALGORITHM ?? 'AES256';

  const repo = new PrismaContentRepository(prisma);
  const s3 = new AwsS3Client(bucket);
  const accessClient = new InternalAccessServiceClient(grantAccess, members);

  const upload = new UploadContentUseCase(repo, s3, bucket, sseAlgorithm, enqueueAnalysis);
  const publish = new PublishContentUseCase(repo, accessClient);
  const getPreviewUrl = new GetPreviewUrlUseCase(repo, s3, checker);
  const updateMetadata = new UpdateMetadataUseCase(repo);
  const getContent = new GetContentUseCase(repo, checker);
  const getUploadUrl = new GetUploadUrlUseCase(s3, bucket);
  const registerUpload = new RegisterUploadUseCase(repo, s3, enqueueAnalysis);

  return {
    routes: { upload, publish, getPreviewUrl, updateMetadata, getContent, getUploadUrl, registerUpload },
  };
}
